#!/bin/bash
# ==============================================================================
# import-dashboard.sh – Tự động import Grafana dashboard sau khi container khởi động
# ==============================================================================
# Mục đích:
#   Đợi Grafana khởi động hoàn tất (sleep 8 giây), sau đó import dashboard
#   từ file JSON định nghĩa sẵn vào Grafana thông qua REST API.
#
# Cách hoạt động:
#   - Đọc nội dung file grafana/dashboards/firewall-dashboard.json.
#   - Gửi POST request đến Grafana API với thông tin dashboard.
#   - Ghi đè (overwrite) nếu dashboard đã tồn tại.
# ==============================================================================

# ─── Đợi Grafana khởi động ──────────────────────────────────────────────────
sleep 8

# ─── Import dashboard vào Grafana qua API ───────────────────────────────────
DASHBOARD=$(cat grafana/dashboards/firewall-dashboard.json)
curl -s -X POST http://admin:admin@localhost:3001/api/dashboards/db \
  -H "Content-Type: application/json" \
  -d "{\"dashboard\":$DASHBOARD,\"overwrite\":true}" > /dev/null
echo "Dashboard imported"
