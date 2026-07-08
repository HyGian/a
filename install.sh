#!/bin/bash
# ==============================================================================
# install.sh – Trình cài đặt tự động Firewall Monitor (1 lệnh duy nhất)
# ==============================================================================
# Mục đích:
#   Cài đặt toàn bộ hệ thống giám sát tường lửa bao gồm Docker, Docker Compose,
#   database MySQL, backend Node.js, frontend React, Nginx reverse proxy,
#   Grafana, Loki, Promtail, và các script hỗ trợ.
#
# Các bước thực hiện:
#   1. Xin quyền sudo và duy trì trong suốt quá trình cài đặt.
#   2. Kiểm tra và cài Docker + Docker Compose nếu chưa có.
#   3. Tự động tạo file .env với secret ngẫu nhiên.
#   4. Build và khởi động tất cả containers qua docker-compose.
#   5. Cấu hình iptables logging để ghi nhận gói tin bị chặn.
#   6. Tạo systemd service để tự động khởi động cùng hệ thống.
#   7. Mở port 3000 (frontend) và 80 (nginx) trên tường lửa.
#   8. Khởi động alert-watcher.sh để giám sát cảnh báo.
#   9. Tạo symlink fw-cli và cài Python dependencies.
#
# Yêu cầu: Ubuntu 20.04/22.04/24.04, quyền sudo, kết nối internet.
# ==============================================================================

GREEN='\033[0;32m' YELLOW='\033[1;33m' NC='\033[0m'

# ─── Bước 0: Thông báo và xin quyền sudo ────────────────────────────────────
echo "========================================"
echo "  Firewall Monitor - Cài đặt 1 lệnh"
echo "========================================"
echo ""

echo "Cần quyền sudo để cài Docker + mở port."
sudo -v || { echo "❌ Cần quyền sudo!"; exit 1; }

# Duy trì quyền sudo trong suốt quá trình cài đặt (tránh phải nhập lại mật khẩu)
while true; do sudo -n true; sleep 50; kill -0 "$$" || exit; done 2>/dev/null &

# ─── Bước 1: Kiểm tra và cài Docker ─────────────────────────────────────────
if ! command -v docker &> /dev/null; then
    echo "📦 Cài Docker..."
    curl -fsSL https://get.docker.com | sudo bash
    sudo systemctl enable docker
    sudo usermod -aG docker $USER
fi

# ─── Bước 2: Kiểm tra và cài Docker Compose ─────────────────────────────────
if ! docker-compose version &> /dev/null 2>&1; then
    echo "📦 Cài Docker Compose..."
    sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
fi

# ─── Bước 3: Tự động tạo file .env với secret ngẫu nhiên ────────────────────
if [ ! -f .env ]; then
    JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || cat /dev/urandom | tr -dc 'a-zA-Z0-9' | head -c 64)
    MYSQL_PASS=$(openssl rand -hex 8 2>/dev/null || cat /dev/urandom | tr -dc 'a-zA-Z0-9' | head -c 16)
    sed -e "s/JWT_SECRET_PLACEHOLDER/${JWT_SECRET}/" \
        -e "s/MYSQL_PASS_PLACEHOLDER/${MYSQL_PASS}/" \
        -e "s/DBUS_HOST_UID=1000/DBUS_HOST_UID=$(id -u)/" \
        .env.example > .env
    echo "✅ .env đã tạo với secret ngẫu nhiên"
fi

# ─── Bước 4: Build và khởi động tất cả containers ───────────────────────────
echo "🔨 Build containers..."
docker-compose up -d
sleep 5

# ─── Bước 5: Cấu hình iptables logging ──────────────────────────────────────
sudo iptables -A INPUT -j LOG --log-prefix "IPTABLES-DROPPED: " 2>/dev/null || true

# ─── Bước 6: Tạo systemd service để tự khởi động cùng hệ thống ──────────────
sudo tee /etc/systemd/system/firewall-monitor.service > /dev/null << SERVICE
[Unit]
Description=Firewall Monitor
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$(pwd)
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down
StandardOutput=journal

[Install]
WantedBy=multi-user.target
SERVICE

sudo systemctl daemon-reload
sudo systemctl enable firewall-monitor

# ─── Bước 7: Mở port trên tường lửa ─────────────────────────────────────────
sudo iptables -I INPUT 1 -p tcp --dport 3000 -j ACCEPT 2>/dev/null || true
sudo iptables -I INPUT 1 -p tcp --dport 80 -j ACCEPT 2>/dev/null || true

# ─── Bước 8: Hiển thị thông báo hoàn tất ────────────────────────────────────
IP=$(hostname -I | awk '{print $1}')
echo ""
echo "${GREEN}=========================================="
echo "  ✅ Cài đặt hoàn tất!"
echo "==========================================${NC}"
echo ""
echo "  🌐 Web:     http://localhost (hoặc http://${IP} nếu mở từ máy khác)"
echo "  👤 Login:   Tự đăng ký tài khoản mới"
echo "  🔧 CLI:     python3 scripts/fw-cli.py --help"
echo ""
echo "  📋 Quản lý:"
echo "     systemctl status firewall-monitor"
echo "     journalctl -u firewall-monitor -f"
echo ""
echo "  🔄 Hệ thống tự chạy lại khi reboot máy"

# ─── Bước 9: Khởi động Alert Watcher (theo dõi cảnh báo real-time) ──────────
mkdir -p /tmp/firewall-alerts
chmod 777 /tmp/firewall-alerts
pkill -f alert-watcher.sh 2>/dev/null || true
sudo -u $(logname 2>/dev/null || echo $SUDO_USER) setsid bash "$(pwd)/scripts/alert-watcher.sh" </dev/null >/dev/null 2>&1 &
echo "  🔔 Alert watcher: running"

# ─── Bước 10: Tạo symlink fw-cli để dùng từ mọi nơi ─────────────────────────
if [ ! -f /usr/local/bin/fw-cli ]; then
    sudo ln -sf "$(pwd)/scripts/fw-cli.py" /usr/local/bin/fw-cli 2>/dev/null || true
    echo "  🔗 Symlink: fw-cli → scripts/fw-cli.py"
fi

# ─── Bước 11: Cài Python dependencies cho fw-cli ────────────────────────────
if command -v pip3 &>/dev/null; then
    pip3 install -q click requests rich 2>/dev/null || true
fi
