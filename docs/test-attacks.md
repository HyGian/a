# test-attacks.py — Tài liệu mô tả

## Mục đích
Script mô phỏng 3 giai đoạn tấn công giống thực tế để kiểm tra toàn bộ pipeline phát hiện của Firewall Monitor: **syslog/docker → Promtail → Loki → API Sync → MySQL → Dashboard**.

## Cách chạy
```bash
sudo python3 scripts/test-attacks.py
```
Cần `sudo` để thao tác với iptables. Tài khoản test mặc định: `test` / `test123`.

## Cấu trúc

### 1. Kiểm tra hệ thống (`main`)
- Kiểm tra 4 container: `firewall-backend`, `firewall-mysql`, `firewall-loki`, `firewall-promtail` đang chạy
- Kiểm tra iptables LOG rule `IPTABLES-DROPPED` — nếu thiếu sẽ tự thêm
- Login vào API với user `test/test123`
- Ghi nhận `alert hash` trước khi tấn công để so sánh sau

### 2. Giai đoạn 1: Trinh sát — Quét cổng (`simulate_reconnaissance`)
**Mô phỏng kẻ tấn công quét mạng để tìm dịch vụ đang chạy.**

| Kỹ thuật | Công cụ | Chi tiết |
|---|---|---|
| TCP SYN scan | `nc -z` | 12 cổng phổ biến (22, 80, 443, 3306, 5432, 6379, 8080, 8443, 9090, 3000, 5000, 27017), mỗi cổng 1-3 lần, delay ngẫu nhiên 0.02-0.15s |
| UDP scan | `nc -z -u` | 4 cổng UDP (53, 161, 500, 4500), mỗi cổng 2-4 lần |
| ICMP probe | `ping` | 5 gói ICMP với kích thước ngẫu nhiên 32-1500 bytes, delay 0.3-0.8s |
| Honeypot | `iptables DROP` | 5 DROP rules cho cổng giả (7777, 8888, 9999, 4444, 5555) để tạo log IPTABLES-DROPPED |

**Pipeline:** nc/ping → iptables LOG → syslog/kern.log → Promtail → Loki → API Sync → MySQL `attack_logs` (loại: `port-scan:<port>/<proto>`)

### 3. Giai đoạn 2: Brute-force SSH (`simulate_bruteforce`)
**Mô phỏng botnet dò mật khẩu SSH.**

- Yêu cầu: `sshpass` và SSH server port 22
- 8 usernames × 8 passwords (root, admin, ubuntu, user, oracle...), chọn ngẫu nhiên
- Mỗi lần SSH với `ConnectTimeout=2`, delay ngẫu nhiên 0.1-0.4s

**Pipeline:** sshpass → auth.log "Failed password" → Promtail → Loki → API Sync → MySQL `attack_logs` (loại: `ssh-brute-force`)

### 4. Giai đoạn 3: Khai thác — Gây lỗi dịch vụ (`simulate_exploitation`)
**Mô phỏng attacker khai thác lỗ hổng gây crash dịch vụ.**

- 5 container Alpine với Docker `-d` (detached mode), mỗi container `sleep 30` để Promtail kịp scrape
- 5 loại lỗi: DB timeout, OutOfMemoryError, null pointer, auth fail 401, disk I/O corruption
- Triển khai tuần tự với delay ngẫu nhiên 0.5-1.5s giữa các container

**Pipeline:** container stdout → Docker JSON log → Promtail → Loki → API Sync → MySQL `attack_logs` (loại: `docker-error`)

### 5. Báo cáo tổng hợp (`battle_report`)
- Đếm số lượng từng loại attack từ `/api/logs/stats`
- Tổng hợp dashboard từ `/api/dashboard/summary`
- Top IP tấn công từ `/api/logs/top-ips`
- Alert system status từ `/api/alert/hash` và `/api/alert/latest`

### 6. So sánh alert hash
- So sánh `alert hash` trước và sau tấn công
- Nếu hash thay đổi → backend alert polling đã phát hiện → frontend sẽ kích hoạt chuông + desktop popup
- Nếu hash không đổi → cần đợi alert poll 30s

## API endpoints được sử dụng
| Endpoint | Method | Mục đích |
|---|---|---|
| `/api/auth/login` | POST | Xác thực user test |
| `/api/logs/sync` | POST | Đồng bộ Loki → MySQL |
| `/api/logs/stats` | GET | Thống kê tấn công theo loại |
| `/api/logs/logs` | GET | Danh sách attack logs |
| `/api/logs/top-ips` | GET | Top IP tấn công |
| `/api/dashboard/summary` | GET | Tổng hợp dashboard |
| `/api/alert/hash` | GET | Hash của alert file |
| `/api/alert/latest` | GET | Alert mới nhất 24h |

## Yêu cầu hệ thống
- Docker & Docker Compose
- Python 3 + `requests`
- `netcat-openbsd` (`nc`)
- `iptables` (sudo)
- `sshpass` (tùy chọn, cho SSH brute-force)
- Firewall Monitor backend chạy trên port 5000
- Loki chạy trên port 3100
