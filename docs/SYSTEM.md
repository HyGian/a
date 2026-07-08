# Firewall Monitor — Tài liệu hệ thống

Firewall Monitor là hệ thống giám sát và quản lý tường lửa toàn diện cho Linux. Nó cho phép bạn thêm, sửa, xóa luật iptables qua giao diện web, tự động phát hiện các cuộc tấn công từ log hệ thống, gửi cảnh báo realtime, và trực quan hóa dữ liệu qua biểu đồ Grafana. Toàn bộ hệ thống đóng gói trong Docker, cài đặt bằng một lệnh duy nhất.

Stack công nghệ: Docker + Node.js + React + MySQL + Loki + Promtail + Grafana + Nginx.

---

## 1. KIẾN TRÚC TỔNG QUAN

Hệ thống gồm 7 Docker container phối hợp với nhau. Luồng request từ trình duyệt đi qua Nginx (cổng 80) đóng vai trò reverse proxy. Nginx phân luồng: request `/api/*` chuyển đến backend Node.js, request `/grafana/*` chuyển đến Grafana, còn lại phục vụ frontend React SPA.

Backend chạy ở chế độ `network_mode: host` nghĩa là nó dùng trực tiếp network của máy chủ, không bị cô lập trong mạng Docker. Kết hợp với `privileged: true`, backend có thể chạy lệnh `iptables` để thêm/xóa luật tường lửa trực tiếp trên host, giống như bạn gõ lệnh từ terminal.

Phần log thì Promtail đọc log từ `/var/log/syslog` và `/var/lib/docker/containers`, đẩy vào Loki. Loki là database chuyên cho log, hỗ trợ ngôn ngữ truy vấn LogQL giống như PromQL. Backend định kỳ gọi Loki API để quét log, phân tích regex tìm dấu hiệu tấn công, rồi lưu kết quả vào MySQL.

Frontend là React SPA build bằng Vite, styled bằng TailwindCSS. Nó chạy bên trong container nginx riêng và được Nginx chính reverse proxy tới.

Toàn bộ cấu hình container khai báo trong một file duy nhất: `docker-compose.yml`.

## 1.1 LUỒNG HOẠT ĐỘNG TỔNG QUAN

Dưới đây là luồng hoạt động end-to-end của toàn bộ hệ thống:

### Khởi động hệ thống

1. `docker-compose up -d` khởi động 7 container theo thứ tự phụ thuộc: MySQL → backend → frontend → nginx → loki → promtail → grafana.
2. MySQL chạy healthcheck, backend đợi MySQL sẵn sàng rồi mới connect.
3. Backend khởi động Express server trên port 5000, đăng ký polling alert mỗi 30s.
4. Promtail bắt đầu scrape log từ `/var/log/syslog` và `/var/lib/docker/containers/*/*.log`, đẩy vào Loki.
5. Nginx reverse proxy route request: `/api/*` → backend:5000, `/grafana/*` → grafana:3000, còn lại → frontend:3000.
6. Frontend React SPA load từ nginx, user đăng nhập nhận JWT token.

### Luồng quản lý luật iptables

1. User mở trang Rules, frontend gọi `GET /api/rules` để load danh sách luật.
2. User điền form thêm rule, frontend gọi `POST /api/rules`.
3. Backend validate dữ liệu, lưu vào MySQL, chạy `iptables -A` để apply.
4. Mọi thay đổi đều ghi vào `history_changes` để audit.
5. Trang "Live iptables" gọi `GET /api/rules/iptables` parse output của `iptables -L -n -v --line-numbers`.

### Luồng phát hiện tấn công

1. Kernel/sshd/Docker container sinh log → Promtail scrape → Loki lưu trữ.
2. Backend gọi `POST /api/logs/sync` → query Loki 3 nguồn:
   - `{job="syslog"} |= "IPTABLES-DROPPED"` → port-scan
   - `{job="syslog"} |= "Failed password"` → ssh-brute-force
   - `{job="docker"} |= "error"` → docker-error
3. Backend parse regex, upsert vào MySQL (`attack_logs`): nếu cùng IP + attack_type trong 1h → tăng packet_count, else → insert mới.
4. Backend polling mỗi 30s query `attack_logs WHERE first_seen > lastCheckTime` → nếu có mới → ghi `/tmp/firewall-alerts/latest.json`.

### Luồng cảnh báo desktop

1. `alert-watcher.sh` chạy ngầm trên host, theo dõi `/tmp/firewall-alerts/latest.json` bằng md5 hash.
2. Khi hash thay đổi, gọi `GET /api/alert/hash` → backend trả về `{ currentHash, lastNotifiedHash, shouldNotify }`.
3. Nếu `shouldNotify=true` → phát âm thanh + `notify-send` desktop notification.
4. User click "Đánh dấu đã đọc" → watcher gọi `POST /api/alert/read` → backend cập nhật `lastNotifiedHash` → `shouldNotify=false`.
5. Reload watcher/backend không còn notify lại cho alert đó.

### Luồng cảnh báo frontend

1. Hook `useNotifications` chạy interval 30s, gọi `GET /api/logs/stats`.
2. So sánh `totalAttacks` với lần trước: nếu tăng → hiện toast + cập nhật badge.
3. Nếu user đã cấp quyền → gửi browser notification qua `Notification API`.
4. User click vào dropdown thông báo → gọi `markAsRead()` → reset alert count.

### Luồng giám sát trực tiếp

1. User mở trang Monitor → frontend gọi `GET /api/monitor/view`.
2. Backend query Loki lấy 30 dòng syslog + 30 dòng docker log mới nhất.
3. Backend render HTML dark theme với auto-refresh 10s, trả về.
4. Frontend nhúng HTML trong iframe, user thấy log realtime.

### Luồng đồng bộ agent

1. Agent gọi `POST /api/client/register` → server lưu vào bảng `agents`.
2. Agent định kỳ `GET /api/client/sync-rules` → nhận danh sách active rules.
3. Agent apply rules lên iptables cục bộ.
4. Khi phát hiện tấn công, agent gọi `POST /api/client/logs` → server lưu vào `attack_logs`.
5. Agent gọi `POST /api/client/heartbeat` định kỳ để server biết còn sống.

---

## 2. QUẢN LÝ TƯỜNG LỬA (IPTABLES)

Đây là tính năng cốt lõi. Bạn có thể thêm, sửa, xóa, bật/tắt luật iptables ngay trên giao diện web mà không cần gõ lệnh.

### Cách nó hoạt động

Khi bạn điền form trên giao diện và nhấn "Thêm Rule", trình duyệt gửi HTTP POST đến `/api/rules`. Backend nhận request, kiểm tra tính hợp lệ của dữ liệu (chain phải là INPUT/OUTPUT/FORWARD, protocol là tcp/udp/icmp/all, action là ACCEPT/DROP/REJECT, port từ 1-65535). Nếu hợp lệ, nó làm hai việc cùng lúc:

1. Lưu rule vào bảng `firewall_rules` trong MySQL để hiển thị trên giao diện.
2. Chạy lệnh `iptables -A <chain> -p <proto> --dport <port> -j <action>` để áp dụng ngay lên hệ thống.

Nếu protocol là `all`, lệnh iptables sẽ bỏ qua cờ `-p`. Nếu có IP nguồn/đích khác `0.0.0.0/0`, lệnh sẽ thêm cờ `-s` hoặc `-d`.

Mỗi thao tác (thêm, sửa, xóa, flush) đều được ghi vào bảng `history_changes` để audit — bạn luôn biết ai đã làm gì, lúc nào.

Khi xóa hoặc sửa rule, backend dùng lệnh `iptables -D` với đúng tham số của rule cũ để gỡ khỏi hệ thống, sau đó thêm rule mới nếu cần.

Trang Rules còn có bảng "Live iptables" gọi lệnh `iptables -L -n -v --line-numbers` để hiển thị trạng thái thực tế của iptables, bao gồm số packet và byte đã đi qua mỗi rule.

### File code

Việc validate dữ liệu đầu vào nằm ở `backend/src/utils/validator.js`. Logic thêm/xóa/sửa rule và gọi iptables nằm ở `backend/src/services/iptablesService.js`. Các controller xử lý HTTP request nằm ở `backend/src/controllers/ruleController.js`, route định nghĩa ở `backend/src/routes/ruleRoutes.js`.

Phía frontend, `frontend/src/pages/RulesPage.jsx` là trang chính, chứa `RuleForm` (form nhập liệu) và `RuleList` (bảng danh sách). `frontend/src/hooks/useRules.js` quản lý state và gọi API qua `frontend/src/services/ruleService.jsx`.

---

## 3. PHÁT HIỆN TẤN CÔNG

Hệ thống tự động phát hiện 3 loại tấn công bằng cách phân tích log hệ thống. Không cần cấu hình gì thêm — cứ có log là có phát hiện.

### 3.1 Pipeline xử lý log

Toàn bộ pipeline hoạt động như một dây chuyền:

1. **Sinh log**: Khi có gói tin bị DROP bởi iptables, kernel ghi log với tiền tố `IPTABLES-DROPPED:`. Khi có SSH sai mật khẩu, sshd ghi `Failed password` vào auth.log. Khi Docker container ghi log lỗi, nó nằm trong file log của container.

2. **Promtail scrape**: Promtail được cấu hình đọc 2 nguồn: file log hệ thống trong `/var/log/` (syslog, auth.log, kern.log) và log Docker container trong `/var/lib/docker/containers/*/*.log`. Mỗi lần có dòng log mới, Promtail đẩy ngay vào Loki.

3. **Loki lưu trữ**: Loki nhận log từ Promtail, đánh index và lưu xuống filesystem. Dữ liệu được giữ trong 31 ngày. Loki hỗ trợ truy vấn bằng LogQL — một ngôn ngữ giống PromQL nhưng dành cho log.

4. **Backend sync**: Backend có API `POST /api/logs/sync`. Khi được gọi (thủ công hoặc tự động qua alert polling), nó query Loki 3 lần, mỗi lần với một LogQL query khác nhau, parse kết quả bằng regex, rồi upsert vào MySQL.

### 3.2 Ba loại tấn công

**Loại 1: Port Scan (`port-scan:<port>/<protocol>`)**

Query Loki: `{job="syslog"} |= "IPTABLES-DROPPED"`. Mỗi dòng log kernel có định dạng:
```
IPTABLES-DROPPED: IN=wlp3s0 ... SRC=3.173.21.63 DST=192.168.2.22 PROTO=TCP SPT=443 DPT=53788
```
Backend dùng regex trích xuất `SRC` (IP nguồn), `DPT` (cổng đích), `PROTO` (giao thức). Từ đó tạo `attack_type` = `port-scan:53788/tcp`. Mỗi tổ hợp cổng + giao thức khác nhau tạo ra một attack_type riêng, nên số lượng biến thể là vô hạn — bao nhiêu cổng bị quét thì có bấy nhiêu loại.

**Loại 2: SSH Brute-force (`ssh-brute-force`)**

Query Loki: `{job="syslog"} |= "Failed password"`. Mỗi dòng auth.log có định dạng:
```
Failed password for root from 192.168.1.100 port 22 ssh2
```
Backend dùng regex trích xuất IP nguồn (`from <IP>`) và cổng (`port <port>`). `attack_type` được đặt cố định là `ssh-brute-force`. Đây là loại đơn giản nhất — chỉ có một attack_type duy nhất, không phân biệt theo user hay port.

**Loại 3: Docker Error (`docker-error`)**

Query Loki: `{job="docker"} |= "error"`. Backend lọc thêm bằng regex để chỉ lấy các dòng thực sự là lỗi: chứa `level=error`, hoặc chữ `ERROR` viết hoa, hoặc HTTP status 4xx/5xx. Để tránh nhiễu, backend bỏ qua log của chính các container giám sát (grafana, loki, promtail). `attack_type` được đặt cố định là `docker-error`. `source_ip` được gán bằng container ID (45 ký tự đầu), giúp truy vết chính xác container nào đang gặp lỗi.

### 3.3 Cơ chế upsert

Khi một cuộc tấn công được phát hiện, backend kiểm tra: trong 1 giờ qua, đã có bản ghi nào cùng `source_ip` và cùng `attack_type` chưa? Nếu có rồi, nó chỉ tăng `packet_count` lên 1 và cập nhật `last_seen`. Nếu chưa, nó tạo bản ghi mới. Cách này giúp gom nhóm các đợt tấn công liên tục từ cùng một IP vào một dòng duy nhất, thay vì tạo hàng ngàn dòng riêng lẻ.

### File code

Script scrape của Promtail nằm ở `promtail/promtail-config.yaml`. Cấu hình storage của Loki ở `loki/loki-config.yaml`.

Logic query Loki và parse regex tập trung trong `backend/src/models/attackLogModel.js` — đây là file quan trọng nhất của tính năng phát hiện tấn công. Controller `backend/src/controllers/logController.js` cung cấp các API: liệt kê logs (có filter theo thời gian, IP, loại tấn công), thống kê, top IP. Route khai báo ở `backend/src/routes/logRoutes.js`.

Frontend hiển thị logs ở `frontend/src/pages/LogsPage.jsx`, với component `LogViewer` (có pagination + export CSV), `LogFilter` (lọc theo level, thời gian, từ khóa), `LogTable` (bảng với badge màu theo loại tấn công).

CLI `scripts/fw-cli.py` có các lệnh `logs`, `stats`, `top-ips`, `sync`, `simulate-attack`, `simulate-ssh-brute`. Script `scripts/test-attacks.py` tự động mô phỏng cả 3 loại tấn công để kiểm thử.

---

## 4. CẢNH BÁO (ALERT)

Hệ thống có hai kênh cảnh báo song song: desktop notification (qua file JSON) và browser notification (qua Web Notification API).

### 4.1 Backend alert polling

Backend chạy một vòng lặp `setInterval` mỗi 30 giây (cấu hình qua biến `ALERT_INTERVAL`). Mỗi chu kỳ, nó query bảng `attack_logs` tìm các bản ghi có `first_seen` lớn hơn thời điểm kiểm tra lần trước — tức là các cuộc tấn công mới xuất hiện.

Nếu có tấn công mới, backend ghi file JSON vào `/tmp/firewall-alerts/latest.json`. File này chứa tối đa 10 mục gần nhất, mỗi mục có: loại tấn công, IP nguồn, IP đích, cổng, số packet, thời gian.

Một script bash `alert-watcher.sh` chạy ngầm trên host, liên tục theo dõi file JSON này. Khi file thay đổi, nó dùng lệnh `notify-send` để bắn popup desktop notification lên màn hình Ubuntu.

### 4.2 Frontend notification

Hook `useNotifications.jsx` trong React chạy `setInterval` mỗi 30 giây, gọi API `/api/logs/stats` để lấy tổng số cuộc tấn công. Nó so sánh với giá trị lần trước: nếu số lượng tăng lên, nghĩa là có tấn công mới.

Khi phát hiện tấn công mới, hook hiển thị toast notification ở góc phải dưới màn hình, đồng thời cập nhật badge số trên biểu tượng chuông ở header. Nếu người dùng đã cấp quyền, nó còn bắn browser notification qua `Notification API` — giống như cách Facebook hay Gmail hiện thông báo.

### File code

Backend: `backend/src/services/alertService.js` (polling loop + ghi file), `backend/src/controllers/alertController.js` (API trigger/test/latest), `backend/src/routes/alertRoutes.js`.

Frontend: `frontend/src/hooks/useNotifications.jsx` (polling + notify), `frontend/src/contexts/ToastContext.jsx` (toast state), `frontend/src/components/common/ToastContainer.jsx` (toast UI), `frontend/src/components/common/Header.jsx` (alert bell badge).

Script: `scripts/alert-watcher.sh` (watch file → notify-send).

---

## 5. XÁC THỰC (AUTH)

Hệ thống yêu cầu đăng nhập để sử dụng. Có 3 chức năng: đăng ký, đăng nhập, đổi mật khẩu.

### 5.1 Đăng ký

Khi đăng ký tài khoản mới, bạn phải nhập mật khẩu Linux của máy chủ (gọi là `masterPassword`). Backend đọc file `/etc/shadow` của host (được mount vào container qua Docker volume), kiểm tra mật khẩu bạn nhập có khớp với bất kỳ user hệ thống nào không. Nếu khớp, bạn được phép tạo tài khoản. Cơ chế này đảm bảo chỉ người có quyền trên máy chủ mới đăng ký được.

Mật khẩu tài khoản được hash bằng bcrypt trước khi lưu vào MySQL.

### 5.2 Đăng nhập

Backend so sánh mật khẩu với bcrypt hash trong DB. Nếu khớp, nó tạo JWT token có thời hạn 8 giờ, trả về cho frontend. Frontend lưu token vào `localStorage`. Mọi request sau đó đều gắn token vào header `Authorization: Bearer <token>`.

Middleware `requireAuth` kiểm tra token trên mỗi request. Nếu token hết hạn hoặc không hợp lệ, trả về 401. Axios interceptor ở frontend bắt lỗi 401 và tự động chuyển hướng về trang login.

### 5.3 Hỗ trợ yescrypt

Ubuntu 24.04 dùng thuật toán yescrypt (`$y$`) để hash mật khẩu Linux. Nhưng container backend dùng Alpine Linux với musl libc — thư viện C của Alpine không hỗ trợ yescrypt. Điều này gây ra lỗi: khi bạn đổi mật khẩu Linux, hệ thống không verify được mật khẩu mới.

Giải pháp: Backend Dockerfile build `libxcrypt` từ source code (một thư viện crypt hiện đại có hỗ trợ yescrypt), cài vào container. Khi cần verify mật khẩu yescrypt, backend gọi Python3 script dùng `ctypes` để load `libcrypt.so` và gọi hàm `crypt()`. Với các thuật toán cũ hơn như SHA-512, SHA-256, MD5, backend vẫn dùng `mkpasswd` của busybox như trước.

### File code

Backend: `backend/src/controllers/authController.js` (verifyHostPassword, verifyYescrypt, register, login, changePassword), `backend/src/services/mysqlService.js` (bcrypt hash + JWT), `backend/src/middleware/authMiddleware.js` (JWT verify middleware), `backend/src/config/jwt.js` (sign/verify token), `backend/src/config/database.js` (MySQL pool), `backend/Dockerfile` (multi-stage build libxcrypt).

Frontend: `frontend/src/pages/LoginPage.jsx`, `frontend/src/contexts/AuthContext.jsx` (user state + localStorage), `frontend/src/services/authService.jsx`, `frontend/src/services/api.jsx` (Axios + JWT interceptor).

---

## 6. DASHBOARD

Trang Dashboard là màn hình chính sau khi đăng nhập. Nó hiển thị tổng quan hệ thống dưới dạng các card thống kê và biểu đồ.

Backend cung cấp API `GET /api/dashboard/summary` trả về dữ liệu tổng hợp từ nhiều bảng: tổng số cuộc tấn công (`attack_logs`), tổng số luật (`firewall_rules`), số cảnh báo trong 1 giờ qua, lịch sử thay đổi gần đây, top IP tấn công, loại tấn công phổ biến nhất.

Frontend nhận dữ liệu này và hiển thị qua 3 component:
- `StatsCard`: mỗi card hiển thị một con số lớn (ví dụ: 264 attacks), kèm icon và màu sắc.
- `ChartWidget`: biểu đồ đường (attack timeline), biểu đồ cột (top IPs), dùng thư viện Chart.js.
- `Dashboard`: component chính ghép các card và biểu đồ lại với nhau.

### File code

Backend: `backend/src/controllers/dashboardController.js`, `backend/src/routes/dashboardRoutes.js`.
Frontend: `frontend/src/pages/DashboardPage.jsx`, `frontend/src/components/dashboard/Dashboard.jsx`, `StatsCard.jsx`, `ChartWidget.jsx`, `frontend/src/services/dashboardService.jsx`.

---

## 7. GIÁM SÁT TRỰC TIẾP (MONITOR)

Trang Monitor hiển thị log hệ thống realtime. Backend query Loki mỗi 10 giây để lấy 50 dòng log syslog mới nhất và 50 dòng Docker log mới nhất, render thành HTML và trả về. Frontend nhúng HTML này trong iframe.

HTML có style tối (dark theme), tự động refresh mỗi 10 giây bằng thẻ `<meta http-equiv="refresh" content="10">`. Các dòng log chứa `DROP` được tô đỏ, `ACCEPT` tô xanh, `REJECT` tô vàng.

### File code

`backend/src/controllers/monitorViewController.js`, `frontend/src/pages/MonitorPage.jsx`.

---

## 8. GRAFANA

Hệ thống tích hợp sẵn Grafana với Loki datasource đã được provision tự động. Có 2 dashboard được import sẵn: một dashboard tổng quan về tấn công (attack timeline, top IPs, traffic) và một dashboard live log stream.

Grafana chạy ở chế độ anonymous (không cần đăng nhập), cho phép nhúng iframe. Trên giao diện web, có một trang riêng nhúng iframe Grafana ở chế độ kiosk (toàn màn hình, không menu).

### File code

`grafana/datasources/loki-datasource.yaml`, `grafana/dashboards/firewall-dashboard.json`, `grafana/dashboards/live.json`, `grafana/Dockerfile`, `frontend/src/pages/GrafanaPage.jsx`.

---

## 9. AGENT SYNC

Đây là tính năng cho phép các máy khác trong mạng đăng ký làm agent, nhận luật từ server, và gửi log tấn công về.

Luồng hoạt động:
1. Agent gọi `POST /api/client/register` với hostname và IP. Server lưu vào bảng `agents`.
2. Agent định kỳ gọi `GET /api/client/sync-rules` để lấy danh sách active rules từ server.
3. Khi agent phát hiện tấn công, nó gọi `POST /api/client/logs` gửi log về. Server lưu vào `attack_logs` với attack type do agent gửi lên hoặc tự detect.
4. Agent gọi `POST /api/client/heartbeat` định kỳ để server biết agent còn sống.

### File code

`backend/src/routes/clientRoutes.js`, `backend/src/controllers/clientController.js`, `backend/src/services/clientService.js`.

---

## 10. CLI TOOL

`fw-cli.py` là công cụ dòng lệnh viết bằng Python, dùng thư viện `click` (tạo CLI), `rich` (format màu, bảng đẹp), `requests` (gọi HTTP API).

Các lệnh chính:
- `fw-cli login` / `register` / `logout`: xác thực
- `fw-cli add` / `list` / `delete` / `toggle` / `flush`: quản lý rules
- `fw-cli logs` / `stats` / `top-ips` / `history` / `sync`: xem và đồng bộ attack logs
- `fw-cli status`: trạng thái hệ thống
- `fw-cli simulate-attack <IP> --port <port>`: mô phỏng port scan
- `fw-cli simulate-ssh-brute`: mô phỏng SSH brute-force

CLI lưu JWT token vào `~/.fw_token` để dùng lại, không cần login mỗi lần.

Script `test-attacks.py` mô phỏng tự động cả 3 loại tấn công và kiểm tra pipeline hoàn chỉnh.

---

## 11. CƠ SỞ DỮ LIỆU

MySQL 8.0. Schema khởi tạo tự động khi container MySQL chạy lần đầu, từ file `mysql/init/01-init.sql`.

Năm bảng chính:

- **users**: Tài khoản người dùng. `password_hash` lưu dưới dạng bcrypt. Có trường `role` (admin/monitor) để phân quyền.
- **firewall_rules**: Luật tường lửa. Mỗi rule có `chain`, `protocol`, `port`, `action`, `source_ip`, `dest_ip`, `position` (thứ tự), `is_active` (bật/tắt). Liên kết với `users` qua `user_id` để biết ai tạo.
- **history_changes**: Nhật ký thay đổi. Mỗi lần thêm/sửa/xóa/flush rule đều ghi lại: ai làm (`user_id`), làm gì (`action_type`), dữ liệu rule lúc đó (`rule_details` dạng JSON), thời gian (`changed_at`).
- **agents**: Các máy agent đã đăng ký. Lưu `hostname`, `ip_address`, `status`, `last_heartbeat`.
- **attack_logs**: Nhật ký tấn công. Mỗi dòng là một cuộc tấn công được phát hiện: IP nguồn (`source_ip`), IP đích (`dest_ip`), cổng (`port`), giao thức (`protocol`), loại tấn công (`attack_type`), số packet (`packet_count`), thời gian phát hiện đầu tiên (`first_seen`) và gần nhất (`last_seen`).

---

## 12. TRIỂN KHAI

### Cài đặt tự động

```bash
git clone https://github.com/HyGian/firewall-monitor.git
cd firewall-monitor
sudo ./install.sh
```

Script `install.sh` tự động làm mọi thứ:
1. Cài Docker và Docker Compose nếu chưa có
2. Tạo file `.env` với JWT secret và MySQL password ngẫu nhiên
3. Build và chạy tất cả container bằng `docker-compose up -d`
4. Thêm iptables LOG rule để bắt đầu ghi log các gói tin
5. Tạo systemd service để hệ thống tự chạy lại khi reboot
6. Mở port 80 và 3000 trên iptables
7. Khởi động alert-watcher daemon
8. Tạo symlink `fw-cli` vào `/usr/local/bin/`
9. Cài Python dependencies cho CLI

### Truy cập sau khi cài

| Dịch vụ | URL |
|---------|-----|
| Web UI | http://localhost |
| Backend API | http://localhost:5000/api |
| Grafana | http://localhost:3001 |
| MySQL | localhost:3307 |

### Development

```bash
# Backend (port 5000, auto-reload với nodemon)
cd backend && npm install && npm run dev

# Frontend (port 3000, proxy /api → localhost:5000)
cd frontend && npm install && npm run dev
```

---

## 13. CÔNG NGHỆ

| Lớp | Công nghệ | Ghi chú |
|-----|-----------|---------|
| Container | Docker + Docker Compose | 7 containers, network bridge + host |
| Backend | Node.js 18, Express 4 | ESM modules, host network |
| Database | MySQL 8.0 | mysql2 driver with connection pool |
| Auth | bcryptjs + jsonwebtoken | JWT 8h, bcrypt hash password |
| Password verify | libxcrypt + Python3 ctypes | Hỗ trợ yescrypt, sha512, sha256, md5 |
| Frontend | React 18, Vite 5, TailwindCSS 3 | SPA, JWT interceptor, Chart.js |
| Reverse Proxy | Nginx 1.25 (Alpine) | Route /api, /grafana, fallback SPA |
| Log aggregation | Loki 2.9.3 + Promtail | TSDB storage, 31 ngày retention |
| Visualization | Grafana 9.5.21 | Loki datasource, anonymous embed |
| CLI | Python 3, click, rich, requests | fw-cli với màu sắc, bảng biểu |
| Testing | Python subprocess + requests | test-attacks.py mô phỏng 3 loại tấn công |
