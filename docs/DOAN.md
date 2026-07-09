# Firewall Monitor — Đồ án giám sát & quản lý tường lửa

## Mục tiêu đồ án

Xây dựng hệ thống giám sát và quản lý tường lửa cho Linux, cho phép người dùng:
1. **Quản lý luật iptables** qua giao diện web (thêm, sửa, xóa, bật/tắt, flush)
2. **Tự động phát hiện tấn công** từ log hệ thống (port scan, SSH brute-force, Docker error)
3. **Gửi cảnh báo realtime** qua web (toast + badge chuông) và desktop (popup notification)
4. **Trực quan hóa dữ liệu** qua biểu đồ trên web và dashboard Grafana
5. **Đồng bộ agent** — triển khai luật cho nhiều máy trong mạng

Stack: **Docker + Node.js (Express) + React (Vite + TailwindCSS) + MySQL + Loki + Promtail + Grafana + Nginx**

---

## Kiến trúc tổng quát

```
Người dùng → Nginx (:80) ──┬── /api/*    → Backend (Node.js :5000) → MySQL
                           ├── /grafana/* → Grafana (:3000)
                           └── /*         → Frontend (React SPA :3000)

Attacker → iptables (host) → syslog/kern.log → Promtail → Loki → Backend POST /sync → MySQL
                                                              └→ Grafana (iframe)
```

7 Docker container chạy song song trong 1 mạng bridge. Backend chạy `network_mode: host` để gọi `iptables` trực tiếp trên máy chủ. Promtail mount `/var/log` và `/var/lib/docker/containers` để đọc log.

---

## Các chức năng chính

### 1. Quản lý iptables (CRUD Rules)

| Tính năng | Mô tả |
|---|---|
| Thêm rule | Form web → API → lưu MySQL + `iptables -A` |
| Sửa rule | Gỡ rule cũ (`iptables -D`) → thêm rule mới |
| Xóa rule | `iptables -D` + xóa khỏi DB |
| Bật/tắt | Toggle `is_active`, re-sync toàn bộ |
| Flush all | `iptables -F` + đánh dấu inactive |
| Live view | `iptables -L -n -v --line-numbers` parse thành bảng |
| Lịch sử | Mọi thao tác ghi vào `history_changes` (JSON snapshot) |

### 2. Phát hiện tấn công (3 loại)

| Loại | Nguồn log | Cách phát hiện | attack_type |
|---|---|---|---|
| Port scan | `syslog` — iptables LOG rule | Parse regex `SRC`, `DPT`, `PROTO` từ IPTABLES-DROPPED | `port-scan:<port>/<proto>` |
| SSH brute | `syslog` — auth.log | Parse "Failed password" → extract IP, port | `ssh-brute-force` |
| Docker error | Docker container log | Filter log chứa `[ERROR]` hoặc HTTP 4xx/5xx | `docker-error` |

Pipeline: **log → Promtail → Loki → Backend sync (LogQL query + regex parse + upsert MySQL)**

### 3. Cảnh báo (Alert)

**Backend:** Poll `attack_logs` mỗi 30s → nếu có mới → ghi `/tmp/firewall-alerts/latest.json` (MD5 hash)

**Frontend:** Poll `/api/alert/hash` mỗi 30s → hash thay đổi → fetch `/api/alert/latest` → hiện toast + badge chuông + desktop popup (nếu đã grant permission)

### 4. Dashboard & biểu đồ

4 card thống kê (Rules, Tấn công, Cảnh báo 1h, Lịch sử) + 4 biểu đồ:
- **Line chart**: lưu lượng tấn công theo thời gian
- **Doughnut chart**: phân bố loại tấn công (port scan, SSH, docker)
- **Bar chart ngang**: top IP tấn công
- **Bar chart dọc**: top cổng bị quét

### 5. Grafana

2 dashboard provision tự động, embed qua iframe không cần login (anonymous Viewer). Loki datasource query trực tiếp.

### 6. Xác thực (Auth)

- Đăng ký yêu cầu `masterPassword` (mật khẩu Linux máy chủ) — verify qua `/etc/shadow`
- Mật khẩu hash bcrypt, JWT 8h
- Frontend: Axios interceptor bắt 401 → redirect login
- Hỗ trợ yescrypt (Ubuntu 24.04) bằng cách build `libxcrypt` từ source

---

## Cơ sở dữ liệu (5 bảng)

| Bảng | Mục đích |
|---|---|
| `users` | Tài khoản (username, bcrypt hash, role) |
| `firewall_rules` | Luật iptables (chain, protocol, port, action, IP...) |
| `history_changes` | Audit log — mọi thay đổi rule (JSON snapshot) |
| `attack_logs` | Nhật ký tấn công (IP, loại, port, packet count) |
| `agents` | Máy agent đã đăng ký (hostname, IP, heartbeat) |

---

## Cấu trúc thư mục

```
firewall-monitor/
├── docker-compose.yml        # 7 services + 2 volumes + 1 network
├── .env                      # JWT secret, MySQL password
├── nginx/
│   ├── Dockerfile
│   └── nginx.conf            # Reverse proxy: /api, /grafana, /
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf            # SPA serve + /grafana fallback
│   └── src/
│       ├── App.jsx           # Router + PrivateRoute + Layout
│       ├── pages/            # Dashboard, Logs, Rules, Monitor, Grafana, Login, 404
│       ├── components/       # dashboard/, rules/, logs/, common/
│       ├── hooks/            # useAuth, useNotifications, useRules
│       ├── contexts/         # ToastContext, AuthContext
│       └── services/         # api (Axios), authService, logService, ruleService...
├── backend/
│   ├── Dockerfile            # Node 18 + libxcrypt (yescrypt)
│   └── src/
│       ├── app.js            # Express + routes
│       ├── index.js          # Server start + startAlertPolling()
│       ├── config/           # database pool, jwt
│       ├── models/           # attackLogModel (sync + upsert)
│       ├── services/         # iptablesService, alertService, mysqlService...
│       ├── controllers/      # auth, rule, log, alert, dashboard, client, monitor
│       ├── routes/           # Định nghĩa API endpoints
│       ├── middleware/       # requireAuth, errorHandler
│       └── utils/            # validator, yescrypt verify
├── loki/loki-config.yaml     # 31 ngày retention
├── promtail/promtail-config.yaml  # Scrape syslog + docker logs
├── grafana/
│   ├── Dockerfile
│   ├── datasources/          # Loki datasource provision
│   └── dashboards/           # 2 dashboard JSON
├── mysql/init/01-init.sql    # Schema tự động
├── scripts/
│   ├── install.sh            # Cài đặt 1 lệnh
│   ├── test-attacks.py       # Mô phỏng 3 loại tấn công
│   └── fw-cli.py             # CLI tool
└── docs/
    ├── SYSTEM.md             # Tài liệu kỹ thuật chi tiết
    ├── architecture.md       # Sơ đồ + biểu đồ kiến trúc
    └── test-attacks.md       # Tài liệu script test
```

---

## Các API endpoint chính

### Auth
- `POST /api/auth/register` — đăng ký (cần `masterPassword`)
- `POST /api/auth/login` — đăng nhập → JWT token
- `POST /api/auth/change-password` — đổi mật khẩu

### Rules
- `GET /api/rules` — danh sách rules
- `POST /api/rules` — thêm rule
- `PUT /api/rules/:id` — sửa rule
- `DELETE /api/rules/:id` — xóa rule
- `PATCH /api/rules/:id/status` — bật/tắt
- `POST /api/rules/flush` — flush all
- `GET /api/rules/iptables` — live iptables
- `GET /api/rules/history` — lịch sử thay đổi

### Logs
- `GET /api/logs/logs` — danh sách attack logs (filter: from, to, action, limit)
- `GET /api/logs/stats` — thống kê theo loại tấn công
- `GET /api/logs/top-ips` — top IP tấn công
- `POST /api/logs/sync` — đồng bộ từ Loki về MySQL

### Alert
- `GET /api/alert/hash` — hash của alert file
- `GET /api/alert/latest` — alert mới nhất 24h
- `POST /api/alert/read` — đánh dấu đã đọc

### Dashboard
- `GET /api/dashboard/summary` — tổng hợp (rules, attacks, alerts, IPs, history)

### Client (agent)
- `POST /api/client/register` — đăng ký agent
- `GET /api/client/sync-rules` — đồng bộ rules về agent
- `POST /api/client/logs` — agent gửi log tấn công
- `POST /api/client/heartbeat` — heartbeat

---

## Triển khai

```bash
git clone https://github.com/HyGian/firewall-monitor.git
cd firewall-monitor
sudo ./install.sh
```

Truy cập:
- Web UI: `http://localhost` (đăng ký user → login)
- Dashboard: `http://localhost/dashboard`
- Grafana: `http://localhost/grafana/`
- API: `http://localhost:5000/api/health`

---

## Kết quả demo

Sau khi chạy `sudo python3 scripts/test-attacks.py`:
- Phát hiện **178+ biến thể** port scan
- **Docker error** được ghi nhận với container ID cụ thể
- **SSH brute-force** nếu có SSH server
- Alert file cập nhật, chuông web đỏ, desktop popup hiện
- Dashboard hiển thị đầy đủ biểu đồ
- Logs có filter theo ngày + từ khóa
- Grafana hiển thị realtime log stream
