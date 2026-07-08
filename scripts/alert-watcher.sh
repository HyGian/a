#!/bin/bash
# ==============================================================================
# alert-watcher.sh – Trình theo dõi cảnh báo tường lửa real-time
# ==============================================================================
# Mục đích:
#   Giám sát file alert JSON (/tmp/firewall-alerts/latest.json) do backend tạo ra.
#   Khi phát hiện cảnh báo mới (thay đổi hash), hiển thị desktop notification
#   qua `notify-send` để cảnh báo người dùng ngay lập tức.
#
# Cách hoạt động:
#   - Vòng lặp vô hạn, kiểm tra file alert mỗi 3 giây.
#   - So sánh md5 hash để phát hiện thay đổi.
#   - Trích xuất số lượng tấn công từ JSON và gửi thông báo desktop.
#   - Ghi log debug vào /tmp/watcher-debug.log.
#
# Yêu cầu: python3, notify-send (libnotify), md5sum.
# ==============================================================================

# ─── Biến cấu hình ────────────────────────────────────────────────────────────
ALERT_FILE="/tmp/firewall-alerts/latest.json"
LAST_HASH=""
LOG="/tmp/watcher-debug.log"

# ─── Khởi động ────────────────────────────────────────────────────────────────
echo "[$(date)] Watcher started" >> "$LOG"

# ─── Vòng lặp giám sát chính ──────────────────────────────────────────────────
while true; do
  if [ -f "$ALERT_FILE" ]; then
    CURRENT_HASH=$(md5sum "$ALERT_FILE" 2>/dev/null | awk '{print $1}')
    if [ "$CURRENT_HASH" != "$LAST_HASH" ] && [ -n "$CURRENT_HASH" ]; then
      LAST_HASH="$CURRENT_HASH"
      COUNT=$(python3 -c "import json; print(json.load(open('$ALERT_FILE'))['count'])" 2>/dev/null || echo "?")

      echo "[$(date '+%H:%M:%S')] Alert: ${COUNT} attacks, hash=$CURRENT_HASH" >> "$LOG"

      # Gửi desktop notification
      notify-send -u critical -i security-medium \
        "🔥 Firewall Alert (${COUNT} mới)" \
        "Mở dashboard để xem chi tiết" \
        -t 10000 >> "$LOG" 2>&1 &
    fi
  fi
  sleep 3
done
