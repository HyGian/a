#!/bin/bash

ALERT_FILE="/tmp/firewall-alerts/latest.json"
LOG="/tmp/watcher-debug.log"
SOUND_FILE="/usr/share/sounds/freedesktop/stereo/alarm-clock-elapsed.oga"
API_BASE="http://localhost:5000/api"
TOKEN_FILE="$HOME/.fw_token"

play_sound() {
  if command -v paplay >/dev/null 2>&1; then
    paplay "$SOUND_FILE" 2>/dev/null &
  elif command -v aplay >/dev/null 2>&1; then
    aplay "$SOUND_FILE" 2>/dev/null &
  elif command -v speaker-test >/dev/null 2>&1; then
    speaker-test -t sine -f 1000 -l 1 -p 1 2>/dev/null &
  fi
}

get_server_hash() {
  if [ -f "$TOKEN_FILE" ]; then
    local token=$(cat "$TOKEN_FILE")
    curl -s -X GET "$API_BASE/alert/hash" \
      -H "Authorization: Bearer $token" 2>/dev/null | \
      python3 -c "import sys, json; print(json.load(sys.stdin).get('hash', ''))" 2>/dev/null
  fi
}

mark_read_server() {
  local hash="$1"
  if [ -f "$TOKEN_FILE" ]; then
    local token=$(cat "$TOKEN_FILE")
    curl -s -X POST "$API_BASE/alert/read" \
      -H "Authorization: Bearer $token" \
      -H "Content-Type: application/json" \
      -d "{\"hash\":\"$hash\"}" > /dev/null 2>&1
  fi
}

should_notify() {
  if [ -f "$TOKEN_FILE" ]; then
    local token=$(cat "$TOKEN_FILE")
    local resp=$(curl -s -X GET "$API_BASE/alert/hash" \
      -H "Authorization: Bearer $token" 2>/dev/null)
    local should=$(echo "$resp" | python3 -c "import sys, json; print(json.load(sys.stdin).get('shouldNotify', False))" 2>/dev/null)
    if [ "$should" = "True" ]; then
      return 0
    fi
  fi
  return 1
}

echo "[$(date)] Watcher started" >> "$LOG"

LAST_HASH=""

while true; do
  if [ -f "$ALERT_FILE" ]; then
    CURRENT_HASH=$(md5sum "$ALERT_FILE" 2>/dev/null | awk '{print $1}')
    if [ "$CURRENT_HASH" != "$LAST_HASH" ] && [ -n "$CURRENT_HASH" ]; then
      LAST_HASH="$CURRENT_HASH"
      
      if should_notify; then
        COUNT=$(python3 -c "import json; print(json.load(open('$ALERT_FILE'))['count'])" 2>/dev/null || echo "?")
        
        echo "[$(date '+%H:%M:%S')] NOTIFYING: ${COUNT} attacks, hash=$CURRENT_HASH" >> "$LOG"
        
        play_sound
        
        ACTION=$(notify-send -u critical -i security-medium \
          "🔥 Firewall Alert (${COUNT} mới)" \
          "Mở dashboard để xem chi tiết" \
          -t 10000 \
          --action="mark_read=Đánh dấu đã đọc" 2>/dev/null)
        
        echo "[$(date '+%H:%M:%S')] notify-send returned: $ACTION" >> "$LOG"
        
        if [ "$ACTION" = "mark_read" ]; then
          mark_read_server "$CURRENT_HASH"
          echo "[$(date '+%H:%M:%S')] Alert marked as read: $CURRENT_HASH" >> "$LOG"
        fi
        
        sleep 10
      else
        echo "[$(date '+%H:%M:%S')] SKIPPING notification (already read)" >> "$LOG"
      fi
    fi
  fi
  sleep 3
done