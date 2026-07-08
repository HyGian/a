#!/usr/bin/env python3

import subprocess, sys, time, json, os, shutil, requests, random
from datetime import datetime

API_BASE = os.environ.get("FW_API", "http://localhost:5000/api")
TEST_USER = "test"
TEST_PASS = "test123"

GREEN  = "\033[0;32m"
YELLOW = "\033[1;33m"
RED    = "\033[0;31m"
CYAN   = "\033[0;36m"
BOLD   = "\033[1m"
NC     = "\033[0m"

def H(title):   print(f"\n{BOLD}{CYAN}{'='*55}\n  {title}\n{'='*55}{NC}\n")
def S(text):    print(f"  {YELLOW}▸ {text}{NC}")
def OK(text):   print(f"    {GREEN}✓ {text}{NC}")
def ERR(text):  print(f"    {RED}✗ {text}{NC}")
def WARN(text): print(f"    {YELLOW}⚠ {text}{NC}")

TOKEN = None
TEST_PORTS = [22, 80, 443, 3306, 5432, 6379, 8080, 8443, 9090, 3000, 5000, 27017]
DROP_PORTS = [7777, 8888, 9999, 4444, 5555]

def login():
    global TOKEN
    try:
        r = requests.post(f"{API_BASE}/auth/login",
            json={"username": TEST_USER, "password": TEST_PASS}, timeout=10)
        if r.status_code == 200:
            TOKEN = r.json()["token"]
            return True
        return False
    except: return False

def api(path, method="GET", data=None, timeout=90):
    if not TOKEN and not login(): return None
    h = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}
    try:
        r = requests.request(method, f"{API_BASE}{path}", json=data, headers=h, timeout=timeout)
        return r.json() if r.text else {}
    except: return None

def wait(txt, s):
    S(f"{txt} ({s}s)...")
    for i in range(s, 0, -1):
        print(f"\r        {i:2d}s", end="", flush=True); time.sleep(1)
    print("")

def simulate_reconnaissance():
    H("GIAI ĐOẠN 1: TRINH SÁT — QUÉT CỔNG")

    S("Thiết lập honeypot — tạo DROP rules cho các cổng giả...")
    for p in DROP_PORTS:
        os.system(f"sudo iptables -A INPUT -p tcp --dport {p} -j DROP 2>/dev/null")
    OK(f"Đã tạo {len(DROP_PORTS)} DROP rules")

    S(f"Kẻ tấn công bắt đầu quét {len(TEST_PORTS)} cổng phổ biến...")
    print("      ", end="")
    for i, p in enumerate(TEST_PORTS):
        for _ in range(random.randint(1, 3)):
            subprocess.run(["nc", "-w", f"0.{random.randint(5,15)}", "-z", "127.0.0.1", str(p)],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        delay = random.uniform(0.02, 0.15)
        time.sleep(delay)
        if i % 3 == 0:
            print(f"{p} ", end="", flush=True)
    print("\n")
    OK(f"Hoàn tất quét {len(TEST_PORTS)} cổng")

    S("Kẻ tấn công quét cổng UDP...")
    for p in [53, 161, 500, 4500]:
        for _ in range(random.randint(2, 4)):
            subprocess.run(["nc", "-w", "0.1", "-z", "-u", "127.0.0.1", str(p)],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(random.uniform(0.02, 0.1))
    OK("UDP scan hoàn tất")

    S("Kẻ tấn công thăm dò ICMP...")
    for _ in range(5):
        subprocess.run(["ping", "-c", "1", "-W", "1", "-s", str(random.randint(32, 1500)), "127.0.0.1"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(random.uniform(0.3, 0.8))
    OK("ICMP probe hoàn tất")

    wait("Promtail scrape hệ thống", 15)

    S("Đồng bộ Loki → MySQL...")
    r = api("/logs/sync", "POST")
    count = r.get("count", 0) if r else 0
    OK(f"Đã đồng bộ {count} bản ghi tấn công mới")

    stats = api("/logs/stats")
    if isinstance(stats, list):
        ps = [s for s in stats if "port-scan" in str(s.get("attack_type",""))]
        icmp = [s for s in stats if "icmp" in str(s.get("attack_type","")).lower()]
        udp = [s for s in stats if "udp" in str(s.get("attack_type","")).lower()]
        OK(f"Phát hiện: {len(ps)} port-scan, {len(icmp)} ICMP, {len(udp)} UDP")

    for p in DROP_PORTS:
        os.system(f"sudo iptables -D INPUT -p tcp --dport {p} -j DROP 2>/dev/null")

def simulate_bruteforce():
    H("GIAI ĐOẠN 2: BRUTE-FORCE SSH")

    if not shutil.which("sshpass"):
        WARN("sshpass chưa cài → bỏ qua. sudo apt install sshpass")
        return

    ssh_ok = subprocess.run(["nc","-z","-w","1","localhost","22"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    if not ssh_ok:
        WARN("SSH port 22 không chạy → bỏ qua")
        return

    users = ["root", "admin", "ubuntu", "debian", "user", "test", "oracle", "postgres"]
    passwords = ["admin123", "password", "123456", "root", "toor", "admin", "ubuntu", "qwerty"]

    S(f"Botnet bắt đầu dò SSH: {len(users)} users × {len(passwords)} passwords...")
    for i, user in enumerate(users):
        pw = random.choice(passwords)
        subprocess.run(["sshpass", "-p", pw, "ssh",
            "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=2",
            "-o", "UserKnownHostsFile=/dev/null",
            f"{user}@localhost", "exit"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(random.uniform(0.1, 0.4))
        if i % 3 == 0:
            print(f"      {user}:{pw}", flush=True)
    OK(f"Hoàn tất {len(users)} lần thử SSH")

    wait("Promtail scrape auth.log", 15)
    S("Đồng bộ...")
    r = api("/logs/sync", "POST")
    OK(f"Sync: {r.get('count', 0) if r else '?'} bản ghi")

    logs = api("/logs/logs?action=ssh-brute-force&limit=3")
    if isinstance(logs, list) and logs:
        OK(f"Phát hiện {len(logs)} SSH brute-force")
    else:
        WARN("Chưa thấy SSH brute-force (kiểm tra rsyslog auth.log routing)")

def simulate_exploitation():
    H("GIAI ĐOẠN 3: KHAI THÁC — GÂY LỖI DỊCH VỤ")

    S("Xóa container tấn công cũ...")
    subprocess.run("docker rm -f $(docker ps -aq --filter name=fw-atk) 2>/dev/null",
        shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    error_msgs = [
        "[ERROR] Database connection timeout after 30s — service unavailable",
        "[ERROR] OutOfMemoryError: Java heap space — worker crashed",
        "[ERROR] Unhandled exception in /api/v2/data — null pointer",
        "[ERROR] Failed to authenticate with upstream service — 401",
        "[ERROR] Disk I/O error on /var/data — filesystem corruption detected",
    ]

    S(f"Attacker triển khai {len(error_msgs)} container gây lỗi...")
    for i, msg in enumerate(error_msgs):
        name = f"fw-atk-{i+1}"
        subprocess.run(["docker", "run", "-d", "--name", name, "alpine:latest",
            "sh", "-c", f"echo '{msg}'; sleep 30"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"      {name}: {msg[:65]}...")
        time.sleep(random.uniform(0.5, 1.5))
    OK(f"{len(error_msgs)} container đã kích hoạt")

    wait("Promtail scrape Docker logs", 18)
    S("Đồng bộ...")
    r = api("/logs/sync", "POST")
    OK(f"Sync: {r.get('count', 0) if r else '?'} bản ghi mới")

    logs = api("/logs/logs?action=docker-error&limit=5")
    if isinstance(logs, list) and logs:
        OK(f"Phát hiện {len(logs)} docker-error")
        for l in logs[:5]:
            print(f"        src={str(l.get('source_ip',''))[:30]:30s} pkts={l.get('packet_count','?')}")
    else:
        WARN("Chưa thấy docker-error")

    subprocess.run("docker rm -f $(docker ps -aq --filter name=fw-atk) 2>/dev/null",
        shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def battle_report():
    H("BÁO CÁO TỔNG HỢP")

    stats = api("/logs/stats")
    if isinstance(stats, list):
        ps = sum(1 for s in stats if "port-scan" in str(s.get("attack_type","")))
        ss = sum(1 for s in stats if str(s.get("attack_type","")) == "ssh-brute-force")
        de = sum(1 for s in stats if str(s.get("attack_type","")) == "docker-error")
        pkts = sum(int(s.get("total_packets", 0)) for s in stats if s.get("total_packets"))
        print(f"  {BOLD}Kết quả phát hiện:{NC}")
        print(f"    Port Scan:      {ps} biến thể")
        print(f"    SSH Brute:      {ss} entries")
        print(f"    Docker Error:   {de} entries")
        print(f"    Tổng:           {len(stats)} loại | {pkts} packets")

    dash = api("/dashboard/summary")
    if dash:
        ls = dash.get("logSummary", {})
        print(f"\n  {BOLD}Dashboard:{NC}")
        print(f"    Attacks: {ls.get('totalAttacks','?')} | Rules: {dash.get('totalRules','?')} | Alerts/1h: {ls.get('recentAlerts','?')}")

    top = api("/logs/top-ips?limit=5")
    if isinstance(top, list):
        print(f"\n  {BOLD}Top IP tấn công:{NC}")
        for ip in top[:5]:
            pkts = int(ip.get('total_packets','0')) if isinstance(ip.get('total_packets'), str) else ip.get('total_packets',0)
            print(f"    {ip.get('source_ip','?'):<20s} {pkts:>7d} packets")

    alert_h = api("/alert/hash")
    alert_l = api("/alert/latest")
    print(f"\n  {BOLD}Alert System:{NC}")
    if alert_h:
        print(f"    Hash: {alert_h.get('currentHash','?')[:20]}...")
    if alert_l:
        r = alert_l.get("recent", [])
        print(f"    Mới nhất 24h: {alert_l.get('total24h','?')} | Mới nhất: {r[0].get('attack_type','?') if r else '-'}")

    print(f"\n  {BOLD}Giao diện:{NC}")
    print("    Dashboard : http://localhost/dashboard")
    print("    Logs      : http://localhost/logs")
    print("    Monitor   : http://localhost/monitor")
    print("    Grafana   : http://localhost/grafana/")

def main():
    print(f"""
{BOLD}{RED}╔══════════════════════════════════════════════════╗
║   FIREWALL MONITOR — MÔ PHỎNG TẤN CÔNG THỰC TẾ   ║
║   Pipeline: syslog → Promtail → Loki → MySQL       ║
╚══════════════════════════════════════════════════╝{NC}

{BOLD}Thời gian:{NC} {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}

{BOLD}Kịch bản:{NC}
  1. Trinh sát — quét 12+ cổng TCP/UDP/ICMP
  2. Brute-force — dò SSH nhiều user/password
  3. Khai thác — gây lỗi dịch vụ qua container
""")

    H("KIỂM TRA HỆ THỐNG")
    for c in ["firewall-backend","firewall-mysql","firewall-loki","firewall-promtail"]:
        r = subprocess.run(["docker","inspect","-f","{{.State.Status}}",c],
            capture_output=True, text=True)
        s = r.stdout.strip()
        (OK if s == "running" else ERR)(c)

    if not login():
        ERR("Login thất bại — cần user test/test123")
        return
    OK(f"Đã xác thực: {TEST_USER}")

    S("Kiểm tra iptables LOG rule...")
    r = subprocess.run(["sudo","iptables","-L","INPUT","-n"], capture_output=True, text=True)
    if "IPTABLES-DROPPED" not in r.stdout:
        WARN("Chưa có LOG rule. Đang thêm...")
        os.system('sudo iptables -A INPUT -j LOG --log-prefix "IPTABLES-DROPPED: " 2>/dev/null')
    else:
        OK("LOG rule sẵn sàng")

    S("Ghi nhận alert hash trước tấn công...")
    before = api("/alert/hash")
    hash_before = before.get("currentHash","") if before else ""

    print(f"\n  {BOLD}{RED}▬▬▬ BẮT ĐẦU TẤN CÔNG ▬▬▬{NC}\n")
    simulate_reconnaissance()
    simulate_bruteforce()
    simulate_exploitation()
    print(f"\n  {BOLD}{RED}▬▬▬ KẾT THÚC TẤN CÔNG ▬▬▬{NC}\n")

    battle_report()

    S("So sánh alert hash...")
    after = api("/alert/hash")
    hash_after = after.get("currentHash","") if after else ""
    if hash_after != hash_before:
        OK(f"Alert hash đã thay đổi → hệ thống sẽ gửi thông báo!")
        print(f"        Chuông web sẽ đỏ + desktop popup (nếu đã bật)")
        print(f"        Vào Dashboard hoặc Logs để xem chi tiết")
    else:
        WARN("Hash chưa đổi — đợi alert poll 30s rồi kiểm tra chuông")

    print(f"\n{BOLD}{GREEN}══════════════════════════════════════{NC}")
    print(f"{BOLD}{GREEN}  HOÀN TẤT — HỆ THỐNG ĐÃ GHI NHẬN TẤN CÔNG{NC}")
    print(f"{BOLD}{GREEN}══════════════════════════════════════{NC}\n")

if __name__ == "__main__":
    main()
