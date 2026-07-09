# Firewall Monitor — Tài liệu kỹ thuật

## 1. Tổng quan kiến trúc

### 1.1. Sơ đồ tổng thể hệ thống

```
                         ┌─────────────────────────────────────────────┐
                         │               INTERNET / LAN                │
                         │   ██ Attacker ██           ██ Botnet ██     │
                         │    port-scan  SSH-brute      docker-exploit  │
                         └──────────┬──────────────────────────────────┘
                                    │ packets / connections
                         ┌──────────▼──────────────────────────────────┐
                         │           FIREWALL (iptables)               │
                         │  ┌──────────────────────────────────────┐   │
                         │  │ LOG rule  │ DROP rules │ ACCEPT rules│   │
                         │  │ ───────── │ ────────── │ ─────────── │   │
                         │  │ Ghi tất cả│ Chặn port  │ Cho phép    │   │
                         │  │ packet    │ độc hại    │ dịch vụ     │   │
                         │  └─────┬─────┴──────┬─────┴──────┬──────┘   │
                         └────────┼────────────┼────────────┼──────────┘
                                  │syslog      │docker logs │auth.log
                         ┌────────▼────────────▼────────────▼──────────┐
                         │              LOG COLLECTION                  │
                         │  ┌──────────────────────────────────────┐   │
                         │  │             Promtail                 │   │
                         │  │  tail /var/log/syslog                │   │
                         │  │  tail /var/lib/docker/containers/*   │   │
                         │  │  tail /var/log/kern.log              │   │
                         │  └──────────────────┬───────────────────┘   │
                         └─────────────────────┼───────────────────────┘
                                               │ push (HTTP)
                         ┌─────────────────────▼───────────────────────┐
                         │              LOG STORAGE                     │
                         │  ┌──────────────────────────────────────┐   │
                         │  │               Loki                   │   │
                         │  │  Index: labels {job, filename}       │   │
                         │  │  Chunks: compressed log lines        │   │
                         │  │  Query: LogQL (|=, |~, !=)           │   │
                         │  └──────────┬───────────────┬───────────┘   │
                         └─────────────┼───────────────┼───────────────┘
                                       │query_range    │datasource
                         ┌─────────────▼───────┐  ┌────▼───────────────┐
                         │      BACKEND         │  │      GRAFANA       │
                         │  ┌────────────────┐  │  │  ┌──────────────┐  │
                         │  │ POST /sync     │  │  │  │Live Logs     │  │
                         │  │ Parse log lines│  │  │  │(fw-live)     │  │
                         │  │ Extract fields │  │  │  │Real-time log │  │
                         │  │ Upsert MySQL   │  │  │  │stream        │  │
                         │  └───────┬────────┘  │  │  └──────────────┘  │
                         │          │           │  │  ┌──────────────┐  │
                         │  ┌───────▼────────┐  │  │  │Live (a1b2c3d4│  │
                         │  │ Alert Polling  │  │  │  │All container │  │
                         │  │ 30s interval   │  │  │  │+ syslog      │  │
                         │  │ → latest.json  │  │  │  └──────────────┘  │
                         │  └───────┬────────┘  │  └────────────────────┘  │
                         └──────────┼───────────┘            │iframe
                                    │                        │
                         ┌──────────▼────────────────────────▼───────┐
                         │               MySQL                       │
                         │  ┌─────────────────────────────────────┐  │
                         │  │ attack_logs │ firewall_rules        │  │
                         │  │ users       │ history_changes       │  │
                         │  └─────────────────────────────────────┘  │
                         └────────────────────┬──────────────────────┘
                                              │ REST API
                         ┌────────────────────▼──────────────────────┐
                         │               NGINX :80                   │
                         │  /api/* → backend:5000                    │
                         │  /grafana/* → grafana:3000/grafana/       │
                         │  /* → frontend:3000                       │
                         └────────────────────┬──────────────────────┘
                                              │
                         ┌────────────────────▼──────────────────────┐
                         │           FRONTEND (React SPA)            │
                         │  ┌──────────┬──────────┬──────────────┐  │
                         │  │Dashboard │  Logs    │   Grafana    │  │
                         │  │──────────│──────────│──────────────│  │
                         │  │▀▀▀▀▀▀▀▀▀▀│▀▀▀▀▀▀▀▀▀▀│   (iframe)   │  │
                         │  │Biểu đồ   │Bảng log  │──────────────│  │
                         │  │tấn công  │tấn công  │ ░░░░░░░░░░░░ │  │
                         │  │+ top IPs │+ filter  │ ░ Grafana ░  │  │
                         │  │          │          │ ░  embed ░   │  │
                         │  └──────────┴──────────┴──────────────┘  │
                         │  ┌──────────────────────────────────────┐ │
                         │  │         Header Bell + Notify        │ │
                         │  │  🔔(N)  → Toast  → Desktop Popup    │ │
                         │  └──────────────────────────────────────┘ │
                         └───────────────────────────────────────────┘
```

### 1.2. Luồng dữ liệu giám sát thời gian thực

```
 Thời gian ─────────────────────────────────────────────────────►

  t=0s         t=5s        t=10s       t=15s       t=20s       t=25s       t=30s
    │            │           │           │           │           │           │
    │  ┌─────────────────────────────────────────────────────────────────┐  │
    │  │                     ATTACK TRAFFIC                              │  │
    │  │  SYN→:7777  SYN→:80  UDP→:53  ICMP→  SSH→  ERROR→  SYN→:3306  │  │
    │  └──────────────┬──────────────────────────────────────────────────┘  │
    │                 │                                                     │
    │  ┌──────────────▼──────────────────────────────────────────────────┐  │
    │  │                 iptables LOG + DROP                             │  │
    │  │  [LOG] DPT=7777  [LOG] DPT=80  [LOG] PROTO=UDP  [DROP] 9999    │  │
    │  └──────────────┬──────────────────────────────────────────────────┘  │
    │                 │                                                     │
    │  ┌──────────────▼─────┐                                              │
    │  │  Promtail scrape   │  tail file, push to Loki every ~100ms        │
    │  │  (tail -f *.log)   │                                              │
    │  └──────────────┬─────┘                                              │
    │                 │                                                     │
    │  ┌──────────────▼──────────────────┐                                 │
    │  │  Loki index + chunk             │  ingest → available after ~2s   │
    │  └──────────────┬──────────────────┘                                 │
    │                 │                                                     │
    │  ┌──────────────▼───────────────────────────────────────┐            │
    │  │  Backend POST /api/logs/sync                         │            │
    │  │  ┌─────────────────────────────────────────────────┐ │            │
    │  │  │ Query Loki 15-min window                        │ │            │
    │  │  │ Parse: SRC, DPT, PROTO                          │ │            │
    │  │  │ Classify: port-scan, ssh-brute, docker-error    │ │            │
    │  │  │ Upsert MySQL (existing → +1 packet, new → insert│ │            │
    │  │  └─────────────────────────────────────────────────┘ │            │
    │  └──────────────┬───────────────────────────────────────┘            │
    │                 │                                                     │
    │  ┌──────────────▼─────────┐  ┌──────────────────────────┐           │
    │  │  MySQL attack_logs     │  │  Alert Polling (30s)     │           │
    │  │  ┌──────────────────┐  │  │  ┌────────────────────┐  │           │
    │  │  │ port-scan:7777   │  │  │  │ checkNewAttacks()  │  │           │
    │  │  │ port-scan:80     │  │  │  │ WHERE last_seen >  │  │           │
    │  │  │ docker-error     │  │  │  │ lastCheckTime      │  │           │
    │  │  │ ssh-brute-force  │  │  │  │ → latest.json      │  │           │
    │  │  └──────────────────┘  │  │  │ → hash changed     │  │           │
    │  └──────────┬─────────────┘  │  └────────┬───────────┘  │           │
    │             │                │           │               │           │
    │  ┌──────────▼────────────────▼───────────▼───────────────▼──────┐   │
    │  │                     FRONTEND                                 │   │
    │  │  ┌─────────────────┐  ┌──────────────────────────────────┐  │   │
    │  │  │ Dashboard       │  │  Notification (useNotifications) │  │   │
    │  │  │ ┌─────────────┐ │  │  ┌────────────────────────────┐  │  │   │
    │  │  │ │ ████▌ 178   │ │  │  │ Poll /alert/hash mỗi 30s  │  │  │   │
    │  │  │ │ Tấn công    │ │  │  │ Hash changed?              │  │  │   │
    │  │  │ │ ██▌   Top IP│ │  │  │ ┌── YES ─────────────────┐ │  │  │   │
    │  │  │ └─────────────┘ │  │  │ │ Fetch /alert/latest    │ │  │  │   │
    │  │  └─────────────────┘  │  │ │ Toast + Bell(N) +      │ │  │  │   │
    │  │  ┌─────────────────┐  │  │ │ Desktop Notification   │ │  │  │   │
    │  │  │ Logs            │  │  │ └────────────────────────┘ │  │  │   │
    │  │  │ ┌────┬────┬────┐│  │  │ ┌── NO ──┐                │  │  │   │
    │  │  │ │Type│ IP │Pkts││  │  │ │  Skip  │                │  │  │   │
    │  │  │ └────┴────┴────┘│  │  │ └────────┘                │  │  │   │
    │  │  └─────────────────┘  │  └────────────────────────────┘  │  │   │
    │  └───────────────────────┘                                   │   │
    └──────────────────────────────────────────────────────────────┘   │
```

### 1.3. Các thành phần giám sát

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        GIÁM SÁT TOÀN DIỆN                              │
├───────────────┬───────────────────┬──────────────────┬─────────────────┤
│   REALTIME    │    HISTORICAL     │    ALERTING      │   COMPLIANCE   │
│   (Dashboard) │    (Logs/Grafana) │   (Bell/Popup)   │   (History)    │
├───────────────┼───────────────────┼──────────────────┼─────────────────┤
│               │                   │                  │                 │
│  Tấn công     │  Lịch sử tấn công │  Chuông đỏ       │  Lịch sử       │
│  đang diễn ra │  theo ngày/loại   │  trên Header     │  thay đổi rule │
│               │                   │                  │                 │
│  Biểu đồ      │  Grafana Dashboard│  Desktop popup   │  Ai thêm/xóa/  │
│  thống kê     │  Live Logs stream │  (nếu enable)    │  sửa rule nào  │
│               │                   │                  │  lúc mấy giờ   │
│  Top IP       │  Loki query       │  Toast thông báo │                │
│  tấn công     │  range 24h        │  trên web        │  Rule snapshot │
│               │                   │                  │  JSON          │
│  30s polling  │  Filter theo type │  Hash detection  │                │
│  realtime     │  + date range     │  so sánh hash    │  Bảng          │
│               │                   │  alert file      │  history_changes│
└───────────────┴───────────────────┴──────────────────┴─────────────────┘
```

### 1.4. Biểu đồ kiến trúc dữ liệu MySQL

```
┌──────────────────────────────────────────────────────────────────┐
│                         MySQL (firewall_monitor)                  │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────┐     ┌──────────────────┐                    │
│  │     users       │     │  firewall_rules  │                    │
│  ├─────────────────┤     ├──────────────────┤                    │
│  │ id        PK    │◄────│ user_id     FK   │                    │
│  │ username  UNIQUE│     │ id          PK   │     ┌──────────────────────────┐
│  │ password_hash   │     │ chain            │     │    history_changes       │
│  │ role            │     │ source_ip        │     ├──────────────────────────┤
│  │ email           │     │ dest_ip          │◄────│ user_id           FK    │
│  └─────────────────┘     │ protocol         │     │ id                PK    │
│                          │ port             │     │ action_type (ADD/DEL/...)│
│  ┌─────────────────────┐ │ action           │     │ rule_details       JSON │
│  │    attack_logs      │ │ position         │     │ changed_at               │
│  ├─────────────────────┤ │ is_active        │     └──────────────────────────┘
│  │ id           PK     │ │ description      │
│  │ source_ip           │ │ created_at       │
│  │ attack_type         │ │ updated_at       │
│  │ port                │ └──────────────────┘
│  │ protocol            │
│  │ dest_ip             │     ┌──────────────────┐
│  │ packet_count        │     │     agents       │
│  │ first_seen          │     ├──────────────────┤
│  │ last_seen           │◄────│ user_id     FK   │
│  └─────────────────────┘     │ id          PK   │
│         ▲                    │ hostname         │
│         │                    │ ip               │
│    SYNC from Loki            │ last_heartbeat   │
│    (upsert logic)            └──────────────────┘
└──────────────────────────────────────────────────────────────────┘
```

### 1.5. Sơ đồ luồng thông báo (Notification Flow)

```
                    BACKEND                              FRONTEND
                    ───────                              ────────

  ┌──────────┐                              ┌──────────────────────────┐
  │ MySQL    │                              │ localStorage            │
  │ attack_  │                              │ ┌────────────────────┐  │
  │ logs     │                              │ │ fw_alert_hash      │  │
  └────┬─────┘                              │ │ fw_notify_pending  │  │
       │ checkNewAttacks()                  │ │ fw_last_seen       │  │
       │ WHERE last_seen >                  │ └────────────────────┘  │
       │ lastCheckTime                      └───────────┬────────────┘
  ┌────▼──────────────────────┐                        │
  │ Alert Service             │     ┌──────────────────▼──────────┐
  │ ┌──────────────────────┐  │     │ useNotifications Hook       │
  │ │ sendDesktopAlert()   │  │     │ ┌────────────────────────┐  │
  │ │ → latest.json        │  │     │ │ useEffect              │  │
  │ │ {count, entries, ts} │  │     │ │ setInterval(30s)       │  │
  │ └──────────┬───────────┘  │     │ │ → checkAlertHash()     │  │
  │            │              │     │ └───────────┬────────────┘  │
  │ ┌──────────▼───────────┐  │     │             │               │
  │ │ getAlertHash()       │  │     │ ┌───────────▼────────────┐  │
  │ │ MD5 of latest.json   │  │     │ │ GET /alert/hash        │  │
  │ │ → currentHash        │  │     │ │ Compare with prevHash  │  │
  │ └──────────┬───────────┘  │     │ │ Changed?               │  │
  └────────────┼──────────────┘     │ └───┬───────────┬─────────┘  │
               │                      YES│           │NO            │
  ┌────────────▼──────────────┐     ┌────▼───┐  ┌────▼────┐        │
  │ API /api/alert/hash       │     │FETCH   │  │  SKIP   │        │
  │ {currentHash,             │     │/alert/ │  │ return  │        │
  │  lastNotifiedHash,        │     │latest  │  └─────────┘        │
  │  shouldNotify}            │     └────┬───┘                    │
  └───────────────────────────┘          │                        │
                                      ┌──▼──────────────────────┐ │
                                      │ ┌────────────────────┐  │ │
                                      │ │ setAlertInfo(count) │  │ │
                                      │ │ → Bell icon red    │  │ │
                                      │ └────────────────────┘  │ │
                                      │ ┌────────────────────┐  │ │
                                      │ │ addToast(message)  │  │ │
                                      │ │ → Web toast popup  │  │ │
                                      │ └────────────────────┘  │ │
                                      │ ┌────────────────────┐  │ │
                                      │ │ new Notification() │  │ │
                                      │ │ → Desktop popup    │  │ │
                                      │ │ (if permission OK) │  │ │
                                      │ └────────────────────┘  │ │
                                      │ ┌────────────────────┐  │ │
                                      │ │ startClearTimer()  │  │ │
                                      │ │ → 10 min auto off  │  │ │
                                      │ └────────────────────┘  │ │
                                      └─────────────────────────┘ │
                                      ┌─────────────────────────┐ │
                                      │ User clicks bell/       │ │
                                      │ visits Dashboard/Logs   │ │
                                      │ → markAsRead()          │ │
                                      │ → clearAlert()          │ │
                                      │ → localStorage cleared  │ │
                                      │ → Bell back to 0        │ │
                                      └─────────────────────────┘ │
                                      └──────────────────────────┘
```

### 1.6. Grafana Dashboard Structure

```
┌───────────────────────────────────────────────────────────────────┐
│                    GRAFANA (embedded via iframe)                  │
│  URL: /grafana/d/fw-live/live-logs?orgId=1&refresh=10s&kiosk    │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  Dashboard: Live Logs                          [10s refresh] │ │
│  ├─────────────────────────────────────────────────────────────┤ │
│  │                                                             │ │
│  │  ┌──────────────────────┐  ┌──────────────────────────────┐ │ │
│  │  │  Panel 1: Log Table  │  │  Panel 2: Log Volume         │ │ │
│  │  │  ┌────────────────┐  │  │  ┌────────────────────────┐  │ │ │
│  │  │  │ Time  │ Message│  │  │  │ ████                    │  │ │ │
│  │  │  │──────│────────│  │  │  │ ████  ████              │  │ │ │
│  │  │  │10:00 │ERROR...│  │  │  │ ████  ████  ██          │  │ │ │
│  │  │  │10:01 │DROP... │  │  │  │ ████  ████  ██  ████    │  │ │ │
│  │  │  └────────────────┘  │  │  │ 10:00 10:15 10:30 10:45│  │ │ │
│  │  └──────────────────────┘  │  └────────────────────────┘  │ │ │
│  │                            └──────────────────────────────┘ │ │
│  │  Datasource: Loki (type=loki, url=http://loki:3100)         │ │
│  │  Query: {job="syslog"} |= "IPTABLES-DROPPED"                │ │
│  │         {job="docker"} |~ "(?i)error"                        │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  Dashboard: Live (a1b2c3d4)                                 │ │
│  │  ┌────────────────────────────────────────────────────────┐ │ │
│  │  │  Syslog stream   │  Docker stream   │  Metrics         │ │ │
│  │  │  ─────────────── │  ─────────────── │  ────────         │ │ │
│  │  │  [KERN] DPT=7777 │  [ERROR] DB fail │  Packets: 96,400 │ │ │
│  │  │  [KERN] DPT=8888 │  [ERROR] OOM     │  Types:   178    │ │ │
│  │  │  [AUTH] Failed.. │  [ERROR] 503     │  Alerts:  98     │ │ │
│  │  └────────────────────────────────────────────────────────┘ │ │
│  └─────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────┘
```

## 2. Pipeline phát hiện tấn công

### 2.1. Log nguồn (Source)

| Nguồn | Đường dẫn | Job label | Mục đích |
|---|---|---|---|
| Kernel log | `/var/log/syslog` | `syslog` | Bắt IPTABLES-DROPPED → port scan |
| Auth log | `/var/log/syslog` | `syslog` | Bắt "Failed password" → SSH brute-force |
| Docker container | `/var/lib/docker/containers/*/*.log` | `docker` | Bắt `[ERROR]` → docker-error |

### 2.2. Promtail (Log Agent)

Promtail tail các file log và push lên Loki mỗi khi có dòng mới. Cấu hình tại `promtail/promtail-config.yaml`:

```yaml
scrape_configs:
  - job_name: docker
    static_configs:
      - targets: [localhost]
        labels:
          job: docker
          __path__: /var/lib/docker/containers/*/*.log

  - job_name: syslog
    static_configs:
      - targets: [localhost]
        labels:
          job: syslog
          __path__: /var/log/syslog
```

### 2.3. Loki (Log Storage)

Loki nhận log từ Promtail và lưu trữ dưới dạng index + chunks. Truy vấn qua LogQL:

```logql
# Port scan: tìm IPTABLES-DROPPED trong syslog
{job="syslog"} |= "IPTABLES-DROPPED"

# SSH brute: tìm Failed password trong syslog
{job="syslog"} |= "Failed password"

# Docker error: tìm error (case-insensitive) trong docker logs
{job="docker"} |~ "(?i)error"
```

### 2.4. Backend Sync (`POST /api/logs/sync`)

File `backend/src/models/attackLogModel.js` — hàm `syncLogsToMySQL()`.

**Luồng xử lý:**

1. Query Loki 15 phút gần nhất với LogQL `{job="syslog"} |= "IPTABLES-DROPPED"` (limit 1000)
2. Parse mỗi dòng log, trích xuất `SRC`, `DPT`, `PROTO`
3. Gọi `upsert(source_ip, "port-scan:<port>/<proto>", port, protocol, dest_ip)`
4. Tương tự cho `{job="syslog"} |= "Failed password"` và `{job="docker"} |~ "(?i)error"`
5. Mỗi lần upsert: nếu attack_type + source_ip đã tồn tại trong 1 giờ → tăng `packet_count` + update `last_seen`. Nếu không → insert mới

**Logic upsert:**

```sql
SELECT id, packet_count FROM attack_logs
WHERE source_ip = ? AND attack_type = ?
AND last_seen >= DATE_SUB(NOW(), INTERVAL 1 HOUR) LIMIT 1

-- Nếu tồn tại → UPDATE packet_count = packet_count + 1, last_seen = NOW()
-- Nếu không → INSERT mới
```

### 2.5. MySQL Schema

```sql
CREATE TABLE attack_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source_ip VARCHAR(45) NOT NULL,
  attack_type VARCHAR(100) NOT NULL,
  port INT NULL,
  protocol VARCHAR(10) NULL,
  dest_ip VARCHAR(45) NULL,
  packet_count INT DEFAULT 1,
  first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 2.6. iptables LOG rule

Để phát hiện port scan, cần có LOG rule trong iptables:

```bash
sudo iptables -A INPUT -j LOG --log-prefix "IPTABLES-DROPPED: "
```

Rule này log TẤT CẢ packet vào kernel log với prefix `IPTABLES-DROPPED: `. Packet bị DROP sẽ được log trước khi drop nếu DROP rule nằm SAU LOG rule.

Ví dụ output log:
```
IPTABLES-DROPPED: IN=lo OUT= MAC=... SRC=127.0.0.1 DST=127.0.0.1 LEN=60 PROTO=TCP SPT=12345 DPT=7777 WINDOW=65495 SYN
```

**Lưu ý về kernel rate limiting:** Kernel có cơ chế giới hạn số lượng log (printk ratelimit: 5 giây, burst 10). Nếu traffic quá lớn, log sẽ bị drop. Có thể disable:
```bash
sudo sysctl -w kernel.printk_ratelimit=0
sudo sysctl -w kernel.printk_ratelimit_burst=0
```

## 3. Hệ thống thông báo (Alert)

### 3.1. Backend Alert Polling

File `backend/src/services/alertService.js`.

Service chạy `setInterval` mỗi 30s trong `index.js`:

```
startAlertPolling() → setInterval(30s)
  → checkNewAttacks() — query attack_logs WHERE last_seen > lastCheckTime
  → sendDesktopAlert() — ghi JSON vào /tmp/firewall-alerts/latest.json
```

**Cấu trúc alert file:**
```json
{
  "timestamp": "2026-07-08T15:00:00.000Z",
  "count": 3,
  "entries": [
    {
      "attack_type": "docker-error",
      "source_ip": "abc123...",
      "dest_ip": "0.0.0.0",
      "port": "-",
      "packet_count": 1,
      "first_seen": "2026-07-08 14:59:00"
    }
  ]
}
```

**Hash tracking:** Mỗi lần ghi alert file, compute MD5 hash. Frontend so sánh hash để biết có cảnh báo mới không.

API:
- `GET /api/alert/hash` — trả về `{ currentHash, lastNotifiedHash, shouldNotify }`
- `GET /api/alert/latest` — trả về `{ recent: [...5 attacks], total24h: N }`
- `POST /api/alert/read` — đánh dấu đã đọc (lưu hash vào read.json)

### 3.2. Frontend Notification

File `frontend/src/hooks/useNotifications.jsx`.

**Cơ chế hoạt động:**

1. Component mount → khởi tạo `prevHash` từ localStorage `fw_alert_hash`
2. Poll `GET /api/alert/hash` mỗi 30s
3. Lần đầu: ghi nhận hash hiện tại vào `prevHash`, không notify
4. Các lần sau: so sánh hash với `prevHash`
5. Nếu hash thay đổi:
   - Fetch `GET /api/alert/latest` để lấy chi tiết
   - Gọi `setAlertInfo({ count })` → chuông đỏ trên Header
   - Gọi `addToast()` → popup thông báo trên web
   - Gọi `new Notification()` → desktop popup (nếu đã grant permission)
   - Bắt đầu timer 10 phút → tự clear chuông nếu không có mới
6. Khi user click chuông hoặc vào Dashboard/Logs → `markAsRead()` → clear localStorage + reset chuông

**Desktop Notification:** Chrome yêu cầu user gesture để request permission. Header có nút "Bật thông báo desktop" trong dropdown chuông.

## 4. Nginx Reverse Proxy

File `nginx/nginx.conf`.

```
                    ┌──────────────┐
                    │   Browser    │
                    └──────┬───────┘
                           │ :80
                    ┌──────▼───────┐
                    │  Nginx (:80) │
                    └──────┬───────┘
                           │
          ┌────────────────┼─────────────────┐
          │                │                 │
    ┌─────▼─────┐   ┌──────▼──────┐   ┌─────▼─────┐
    │ Frontend  │   │   Backend   │   │  Grafana  │
    │  :3000    │   │   :5000     │   │  :3000    │
    └───────────┘   └─────────────┘   └───────────┘
```

**Routing rules:**

| Location | Target | Mục đích |
|---|---|---|
| `/api/` | `backend:5000` | Backend REST API |
| `/grafana/` | `grafana:3000/grafana/` | Grafana UI (serve_from_sub_path=true) |
| `/` | `frontend:3000` | React SPA (SPA fallback) |

**Grafana sub-path:** Grafana cấu hình `GF_SERVER_ROOT_URL=/grafana` + `GF_SERVER_SERVE_FROM_SUB_PATH=true`. Nginx proxy `/grafana/xxx` → `grafana:3000/grafana/xxx`. Grafana tự strip `/grafana` prefix và serve content.

## 5. Grafana Integration

### 5.1. Cấu hình

```env
GF_SERVER_ROOT_URL=%(protocol)s://%(domain)s/grafana
GF_SERVER_SERVE_FROM_SUB_PATH=true
GF_AUTH_ANONYMOUS_ENABLED=true
GF_AUTH_ANONYMOUS_ORG_ROLE=Viewer
GF_SECURITY_ALLOW_EMBEDDING=true
```

### 5.2. Datasource (Loki)

File `grafana/datasources/loki-datasource.yaml`:
```yaml
datasources:
  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
```

### 5.3. Dashboards

Hai dashboard được provision tự động:
- **Live Logs** (uid: `fw-live`) — syslog + Docker container logs
- **Live** (uid: `a1b2c3d4`) — real-time log stream

### 5.4. Embed vào Frontend

GrafanaPage sử dụng iframe với `src="/grafana/d/<uid>/<slug>?orgId=1&refresh=10s&kiosk"`. Kiosk mode ẩn navigation Grafana. Refresh interval 10s. Page có thể truy cập không cần login (PublicLayout).

## 6. Firewall Rules (iptables sync)

### 6.1. Schema

```sql
CREATE TABLE firewall_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  chain ENUM('INPUT', 'OUTPUT', 'FORWARD') DEFAULT 'INPUT',
  source_ip VARCHAR(45),
  dest_ip VARCHAR(45),
  protocol ENUM('tcp', 'udp', 'icmp', 'all') DEFAULT 'tcp',
  port INT,
  action ENUM('ACCEPT', 'DROP', 'REJECT') DEFAULT 'DROP',
  position INT DEFAULT 1,
  is_active TINYINT(1) DEFAULT 1,
  description VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### 6.2. Lịch sử thay đổi

```sql
CREATE TABLE history_changes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  action_type ENUM('ADD', 'DELETE', 'UPDATE', 'FLUSH') NOT NULL,
  rule_details JSON NOT NULL,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### 6.3. Đồng bộ với iptables thực tế

Mỗi thao tác CRUD rule đều được đồng bộ xuống iptables của máy host:

| Thao tác | DB | iptables |
|---|---|---|
| Thêm rule | INSERT + ghi history | `iptables -A <chain> -p <proto> --dport <port> -j <action>` |
| Sửa rule | Remove cũ, insert mới | `iptables -D` rule cũ → `iptables -A` rule mới |
| Xóa rule | DELETE + ghi history | `iptables -D` rule |
| Toggle rule | UPDATE is_active | Gọi sync lại toàn bộ rules |
| Flush | UPDATE is_active=false | `iptables -F` |

## 7. API Endpoints

### Auth
| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{ username, password, email, masterPassword }` | `{ userId }` |
| POST | `/api/auth/login` | `{ username, password }` | `{ token, user }` |

### Logs
| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/api/logs/logs` | `from, to, action, limit` | `[{ attack_type, source_ip, packet_count, ... }]` |
| GET | `/api/logs/stats` | - | `[{ attack_type, count, total_packets }]` |
| GET | `/api/logs/top-ips` | `limit` | `[{ source_ip, total_packets, events }]` |
| POST | `/api/logs/sync` | - | `{ synced, count }` |

### Rules
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/rules` | - | `[{ id, chain, protocol, port, action, ... }]` |
| POST | `/api/rules` | `{ chain, protocol, port, action, ... }` | `{ id, ... }` |
| PUT | `/api/rules/:id` | `{ ...updates }` | rule object |
| DELETE | `/api/rules/:id` | - | 204 |
| PATCH | `/api/rules/:id/status` | `{ is_active }` | rule object |
| POST | `/api/rules/flush` | - | `{ message }` |
| GET | `/api/rules/iptables` | - | iptables chains/rules |
| GET | `/api/rules/history` | `limit` | `[{ action_type, rule_details, username, changed_at }]` |

### Alert
| Method | Path | Response |
|---|---|---|
| GET | `/api/alert/hash` | `{ currentHash, lastNotifiedHash, shouldNotify }` |
| GET | `/api/alert/latest` | `{ recent: [...], total24h }` |
| POST | `/api/alert/read` | - |

### Dashboard
| Method | Path | Response |
|---|---|---|
| GET | `/api/dashboard/summary` | `{ totalRules, topIPs, stats, logSummary }` |

## 8. Docker Compose Architecture

```
Services:
┌──────────────┬───────────────┬──────────────────────────────────┐
│ Service      │ Port          │ Mô tả                           │
├──────────────┼───────────────┼──────────────────────────────────┤
│ nginx        │ 80:80         │ Reverse proxy — route request   │
│ frontend     │ 3000:3000     │ React SPA + nginx serve         │
│ backend      │ host:5000     │ Node.js API (network_mode=host) │
│ mysql        │ 3307:3306     │ Database                        │
│ grafana      │ 3001:3000     │ Dashboard trực quan             │
│ loki         │ 3100:3100     │ Log storage                     │
│ promtail     │ -             │ Log agent (mount host volumes)  │
└──────────────┴───────────────┴──────────────────────────────────┘

Networks:
  firewall-net (bridge) — tất cả container chung 1 mạng nội bộ
```

## 9. Authentication Flow

1. User → Frontend Login Page → POST `/api/auth/register` với `masterPassword` (mật khẩu máy Linux)
2. Backend verify `masterPassword` bằng cách check `/etc/shadow` hoặc `sudo -l`
3. Nếu đúng → INSERT vào `users` table với bcrypt hash
4. Login → POST `/api/auth/login` → verify bcrypt → tạo JWT token
5. JWT token gửi kèm mỗi request qua `Authorization: Bearer <token>`
6. Middleware `requireAuth` kiểm tra JWT → decode → gán `req.user`

## 10. Các component frontend chính

| Route | Component | Auth | Mô tả |
|---|---|---|---|
| `/login` | LoginPage | Public | Đăng nhập/đăng ký |
| `/dashboard` | DashboardPage | Private | Tổng quan thống kê |
| `/logs` | LogsPage | Private | Danh sách attack logs |
| `/rules` | RulesPage | Private | Quản lý firewall rules |
| `/monitor` | MonitorPage | Private | Monitor realtime |
| `/grafana-view` | GrafanaPage | Public | Nhúng Grafana iframe |

## 11. Các file quan trọng

```
firewall-monitor/
├── docker-compose.yml          # Cấu hình Docker services
├── nginx/
│   └── nginx.conf              # Reverse proxy routing
├── frontend/
│   └── src/
│       ├── App.jsx             # Router + Layout
│       ├── hooks/
│       │   ├── useAuth.jsx     # Auth context hook
│       │   └── useNotifications.jsx  # Polling alert + desktop notify
│       ├── contexts/
│       │   └── ToastContext.jsx      # Toast + alert state
│       └── pages/
│           ├── DashboardPage.jsx
│           ├── LogsPage.jsx
│           ├── RulesPage.jsx
│           └── GrafanaPage.jsx
├── backend/
│   └── src/
│       ├── app.js              # Express app setup
│       ├── index.js            # Server entry + startAlertPolling
│       ├── config/database.js  # MySQL pool
│       ├── models/
│       │   └── attackLogModel.js    # Loki query + sync + upsert
│       ├── services/
│       │   ├── iptablesService.js   # CRUD rules + iptables sync
│       │   └── alertService.js      # Alert polling + file write
│       └── controllers/             # Request handlers
├── promtail/
│   └── promtail-config.yaml   # Log scrape config
├── loki/
│   └── loki-config.yaml       # Loki storage config
├── grafana/
│   ├── datasources/           # Loki datasource
│   └── dashboards/            # Provisioned dashboards
├── mysql/init/                # Schema init SQL
└── scripts/
    └── test-attacks.py        # Attack simulation script
```
