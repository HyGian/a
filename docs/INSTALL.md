# Hướng dẫn cài đặt Firewall Monitor

## Giới thiệu

Firewall Monitor là hệ thống giám sát tường lửa toàn diện cho Linux, cho phép quản lý
iptables rules qua giao diện web, phát hiện và ghi nhận tấn công, gửi cảnh báo real-time,
và trực quan hóa dữ liệu qua Grafana.

Hệ thống bao gồm:
- **Backend**: Node.js + Express API server (quản lý rules, xác thực, đồng bộ log)
- **Frontend**: React + Vite giao diện web (quản lý rules, xem thống kê)
- **Nginx**: Reverse proxy, route request đến backend/frontend/grafana
- **MySQL 8.0**: Cơ sở dữ liệu lưu users, rules, attack logs, lịch sử
- **Loki + Promtail**: Thu thập và lưu trữ log hệ thống
- **Grafana**: Dashboard trực quan hóa dữ liệu log và thống kê tấn công
- **fw-cli**: Công cụ dòng lệnh quản lý firewall và kiểm thử

## Yêu cầu hệ thống

- **Hệ điều hành**: Ubuntu 20.04 / 22.04 / 24.04 (64-bit)
- **RAM**: Tối thiểu 1GB (khuyến nghị 2GB+)
- **Disk**: ~5GB trống (cho Docker images, database, logs)
- **Quyền**: `sudo` (để cài Docker, cấu hình iptables, mở port)
- **Mạng**: Kết nối internet để tải Docker images và dependencies
- **Ports cần mở**:
  - `80` (Nginx reverse proxy - Web UI chính)
  - `3000` (Frontend dev server - truy cập trực tiếp)
  - `3001` (Grafana dashboard)
  - `3307` (MySQL - localhost only)
  - `3100` (Loki API - internal)

## Cài đặt nhanh (1 lệnh)

```bash
git clone https://github.com/HyGian/firewall-monitor.git
cd firewall-monitor
sudo ./install.sh
```

**Quá trình cài đặt tự động thực hiện các bước sau:**

1. Kiểm tra và cài đặt Docker + Docker Compose (nếu chưa có)
2. Tạo file `.env` với JWT_SECRET và MYSQL_PASSWORD ngẫu nhiên
3. Build và khởi động tất cả containers (MySQL, backend, frontend, nginx, loki, promtail, grafana)
4. Cấu hình iptables logging để ghi nhận gói tin bị DROP
5. Tạo systemd service `firewall-monitor` (tự động khởi động khi reboot)
6. Mở port 80 và 3000 trên tường lửa
7. Khởi động alert-watcher.sh (desktop notification khi có tấn công)
8. Tạo symlink `fw-cli` để dùng CLI từ mọi thư mục
9. Cài Python dependencies (click, requests, rich) cho fw-cli

## Cài đặt thủ công (từng bước)

Nếu bạn muốn kiểm soát từng bước cài đặt:

### 1. Cài Docker và Docker Compose

```bash
# Cài Docker
curl -fsSL https://get.docker.com | sudo bash
sudo systemctl enable docker
sudo usermod -aG docker $USER

# Cài Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### 2. Tạo file cấu hình .env

```bash
cp .env.example .env
# Chỉnh sửa .env: đặt JWT_SECRET, MYSQL_PASSWORD, DOCKER_USER (nếu push lên Docker Hub)
```

### 3. Khởi động hệ thống

```bash
docker-compose up -d
```

### 4. Cấu hình iptables logging

```bash
sudo iptables -A INPUT -j LOG --log-prefix "IPTABLES-DROPPED: "
```

### 5. Cài đặt fw-cli

```bash
sudo ln -sf "$(pwd)/scripts/fw-cli.py" /usr/local/bin/fw-cli
pip3 install click requests rich
```

## Truy cập hệ thống

| Dịch vụ  | URL                    | Ghi chú                          |
|----------|------------------------|----------------------------------|
| Web UI   | http://localhost       | Giao diện quản lý chính          |
| Grafana  | http://localhost:3001  | Dashboard thống kê (admin/admin) |
| MySQL    | localhost:3307         | Kết nối trực tiếp nếu cần debug  |
| Backend  | http://localhost:5000  | API server (qua nginx: /api/)   |

## Sử dụng cơ bản

### Đăng ký tài khoản

```bash
fw-cli register
# Nhập username, password, và mật khẩu máy Linux (để xác thực)
```

### Đăng nhập

```bash
fw-cli login
```

### Quản lý firewall rules

```bash
# Xem danh sách rules
fw-cli list

# Thêm rule mới (chặn port 22 từ IP 10.0.0.5)
fw-cli add --port 22 --source 10.0.0.5 --action DROP --desc "Block SSH from attacker"

# Xóa rule
fw-cli delete 1

# Bật/tắt rule
fw-cli toggle 1 --enable
fw-cli toggle 1 --disable

# Xóa tất cả rules
fw-cli flush
```

### Giám sát tấn công

```bash
# Xem attack logs gần đây
fw-cli logs

# Xem thống kê theo loại tấn công
fw-cli stats

# Top IP bị chặn nhiều nhất
fw-cli top-ips

# Đồng bộ attack logs từ Loki về MySQL
fw-cli sync

# Xem lịch sử thay đổi cấu hình
fw-cli history

# Xem trạng thái tổng quan
fw-cli status
```

### Kiểm thử

```bash
# Giả lập tấn công SYN flood tới port 22
fw-cli simulate-attack 192.168.1.1 --count 50 --port 22

# Giả lập brute-force SSH
fw-cli simulate-ssh-brute --count 5 --target localhost
```

## Quản lý hệ thống

```bash
# Kiểm tra trạng thái service
systemctl status firewall-monitor

# Xem log hệ thống
journalctl -u firewall-monitor -f

# Khởi động lại toàn bộ stack
docker-compose restart

# Dừng hệ thống
docker-compose down

# Xem log của từng container
docker logs firewall-backend -f
docker logs firewall-frontend -f
```

## Cấu trúc thư mục

```
firewall-monitor/
├── install.sh                  # Script cài đặt tự động
├── docker-compose.yml          # Định nghĩa toàn bộ stack
├── .env.example                # Mẫu file biến môi trường
├── backend/                    # Backend Node.js API
│   ├── Dockerfile
│   └── src/
├── frontend/                   # Frontend React + Vite
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/
├── nginx/                      # Reverse proxy config
│   ├── Dockerfile
│   └── nginx.conf
├── grafana/                    # Grafana config
│   ├── Dockerfile
│   ├── datasources/
│   └── dashboards/
├── loki/                       # Loki config
│   └── loki-config.yaml
├── promtail/                   # Promtail config
│   └── promtail-config.yaml
├── mysql/
│   └── init/                   # SQL init scripts
├── scripts/
│   ├── fw-cli.py               # CLI tool
│   ├── alert-watcher.sh        # Alert notification
│   ├── push-to-dockerhub.sh    # Docker Hub push
│   └── import-dashboard.sh     # Grafana import
└── docs/
    └── INSTALL.md              # Tài liệu này
```

## Xử lý sự cố

### Docker không khởi động được

```bash
sudo systemctl start docker
sudo systemctl enable docker
```

### Port 80 đã bị chiếm dụng

Sửa `NGINX_PORT` trong `.env` sang port khác (vd: `NGINX_PORT=8080`), sau đó chạy lại:

```bash
docker-compose down && docker-compose up -d
```

### Backend không kết nối được MySQL

Đảm bảo MySQL container đã sẵn sàng (healthcheck passing):

```bash
docker ps -a | grep mysql
docker logs firewall-mysql
```

### Không có attack logs

1. Kiểm tra iptables logging đã được bật:
   ```bash
   sudo iptables -L INPUT -v | grep LOG
   ```
2. Chạy `fw-cli simulate-attack 192.168.1.1` để tạo dữ liệu thử
3. Chạy `fw-cli sync` để đồng bộ log từ Loki về MySQL
4. Kiểm tra `fw-cli logs` để xem kết quả

### fw-cli không hoạt động

```bash
# Kiểm tra symlink
ls -la /usr/local/bin/fw-cli

# Cài lại dependencies
pip3 install click requests rich

# Kiểm tra API backend đang chạy
curl http://localhost:5000/api/health
```

## Gỡ cài đặt

```bash
# Dừng và xóa tất cả containers, networks, volumes
docker-compose down -v

# Xóa systemd service
sudo systemctl disable firewall-monitor
sudo rm /etc/systemd/system/firewall-monitor.service
sudo systemctl daemon-reload

# Xóa symlink
sudo rm /usr/local/bin/fw-cli

# Xóa thư mục dự án
cd .. && rm -rf firewall-monitor
```
