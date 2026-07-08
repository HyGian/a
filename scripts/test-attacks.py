#!/usr/bin/env python3
"""test-attacks.py — Mô phỏng 3 loại tấn công Firewall Monitor phát hiện được.
Usage: sudo SYS_PASS=<mk_may> python3 scripts/test-attacks.py"""

import subprocess, sys, time, json, os, shutil, requests
from datetime import datetime

API_BASE  = os.environ.get("FW_API", "http://localhost:5000/api")
LOKI_URL  = os.environ.get("LOKI_URL", "http://localhost:3100")
TEST_USER = "test"
TEST_PASS = "test123"

GREEN  = "\033[0;32m"
YELLOW = "\033[1;33m"
RED    = "\033[0;31m"
CYAN   = "\033[0;36m"
BOLD   = "\033[1m"
NC     = "\033[0m"

def H(title):   print(f"\n{BOLD}{CYAN}{title}{NC}\n")
def S(text):    print(f"{YELLOW}▶ {text}{NC}")
def OK(text):   print(f"  {GREEN}✓ {text}{NC}")
def ERR(text):  print(f"  {RED}✗ {text}{NC}")
def has(name):  return shutil.which(name) is not None

TOKEN = None

def register_test_user():
    SYS_PASS = os.environ.get("SYS_PASS", "")
    if not SYS_PASS:
        print(f"  {YELLOW}⚠ Cần mật khẩu máy để đăng ký user test.{NC}")
        print(f"  Chạy: SYS_PASS=<mk> sudo python3 scripts/test-attacks.py")
        return False
    try:
        resp = requests.post(f"{API_BASE}/auth/register",
            json={"username": TEST_USER, "password": TEST_PASS, "email": "test@fw.local", "masterPassword": SYS_PASS},
            timeout=10)
        if resp.status_code == 201:
            OK(f"Đã tạo user {TEST_USER}")
            return True
        else:
            ERR(f"Register failed: {resp.json().get('message', '')}")
    except Exception as e:
        ERR(f"Register error: {e}")
    return False

def get_token():
    global TOKEN
    token_file = os.path.expanduser("~/.fw_test_token")
    if os.path.exists(token_file):
        with open(token_file) as f:
            TOKEN = f.read().strip()
    if TOKEN:
        return
    try:
        resp = requests.post(f"{API_BASE}/auth/login",
            json={"username": TEST_USER, "password": TEST_PASS}, timeout=10)
        if resp.status_code == 200:
            TOKEN = resp.json().get("token")
            with open(token_file, "w") as f:
                f.write(TOKEN)
            return
        else:
            if register_test_user():
                time.sleep(1)
                resp = requests.post(f"{API_BASE}/auth/login",
                    json={"username": TEST_USER, "password": TEST_PASS}, timeout=10)
                if resp.status_code == 200:
                    TOKEN = resp.json().get("token")
                    with open(token_file, "w") as f:
                        f.write(TOKEN)
    except:
        pass

def api(path, method="GET", data=None, timeout=60):
    if not TOKEN:
        get_token()
    if not TOKEN:
        return None
    headers = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}
    try:
        if method == "GET":
            r = requests.get(f"{API_BASE}{path}", headers=headers, timeout=timeout)
        elif method == "POST":
            r = requests.post(f"{API_BASE}{path}", json=data, headers=headers, timeout=timeout)
        return r.json() if r.text else None
    except Exception as e:
        ERR(f"API error: {e}")
        return None

def check_loki_ready(timeout=30):
    S("Đợi Loki ready...")
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            r = requests.get(f"{LOKI_URL}/ready", timeout=3)
            if r.status_code == 200:
                OK("Loki ready")
                return True
        except:
            pass
        time.sleep(2)
    ERR(f"Loki không ready sau {timeout}s")
    return False

def test_port_scan():
    H("1. PORT SCAN — Quét cổng")
    if not has("nc"):
        ERR("nc chưa cài. sudo apt install netcat-openbsd")
        return
    ports = [7777, 8888, 9999]
    test_ip = "127.0.0.2"
    S(f"Thêm iptables DROP cho cổng TCP {ports}")
    for p in ports:
        os.system(f"sudo iptables -I INPUT 2 -p tcp --dport {p} -j DROP 2>/dev/null")
    OK("Đã thêm 3 DROP rules")
    S(f"Gửi 3 gói TCP SYN tới mỗi cổng {ports}")
    for p in ports:
        print(f"      → port {p}...", end=" ")
        for _ in range(3):
            subprocess.run(["nc", "-w", "0.1", "-z", test_ip, str(p)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        OK("done")
    S("Đợi Promtail scrape (10s)...")
    time.sleep(10)
    S("Gọi POST /api/logs/sync")
    r = api("/logs/sync", "POST", timeout=90)
    if r:
        OK(f"Sync xong: {r.get('count', '?')} bản ghi mới")
    S("Kiểm tra attack_logs")
    stats = api("/logs/stats")
    if stats:
        ps = [s for s in stats if "port-scan" in s.get("attack_type", "")]
        OK(f"Tổng port-scan variants: {len(ps)}")
        for s in ps[:5]:
            pkts = s.get('total_packets', '0')
            if isinstance(pkts, str):
                pkts = int(pkts)
            print(f"        {s['attack_type']:<35s} events={s['count']}  packets={pkts}")
    for p in ports:
        os.system(f"sudo iptables -D INPUT -p tcp --dport {p} -j DROP 2>/dev/null")
    OK("Đã xóa DROP rules test")

def test_ssh_brute_force():
    H("2. SSH BRUTE-FORCE — Dò mật khẩu SSH")
    if not has("sshpass"):
        ERR("sshpass chưa cài. sudo apt install sshpass")
        return
    ssh_ok = subprocess.run(["nc", "-z", "-w", "1", "localhost", "22"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    if not ssh_ok:
        ERR("SSH port 22 không chạy → bỏ qua test này.")
        return
    S("Gửi 5 lần SSH sai mật khẩu")
    for i in range(5):
        print(f"      → lần {i+1}...", end=" ")
        subprocess.run(["sshpass", "-p", "wrongpass", "ssh",
            "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=1",
            "-o", "UserKnownHostsFile=/dev/null",
            "fakeuser@localhost", "exit"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        OK("done")
    S("Đợi Promtail scrape (10s)...")
    time.sleep(10)
    S("Gọi POST /api/logs/sync")
    r = api("/logs/sync", "POST", timeout=90)
    if r:
        OK(f"Sync xong: {r.get('count', '?')} bản ghi mới")
    S("Kiểm tra attack_logs")
    logs = api("/logs/logs?action=ssh-brute-force&limit=3")
    if logs and len(logs) > 0:
        OK(f"Tìm thấy {len(logs)} bản ghi ssh-brute-force")
        for l in logs[:3]:
            print(f"        {l['source_ip']}  port={l.get('port','?')}  pkts={l.get('packet_count','?')}")
    else:
        print("        Chưa có (cần đợi Promtail scrape thêm)")

def test_docker_error():
    H("3. DOCKER ERROR — Lỗi Container")
    S("Chạy container alpine ghi log ERROR")
    subprocess.run(["docker", "rm", "-f", "fw-test-err"],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    subprocess.run(["docker", "run", "--name", "fw-test-err", "--rm",
        "alpine:latest", "sh", "-c",
        'echo "[ERROR] DB connection timeout after 30s"; '
        'echo "[ERROR] Healthcheck status=503"; '
        'echo "[ERROR] Out of memory"'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    OK("Đã ghi 3 dòng ERROR log vào Docker")
    S("Đợi Promtail scrape (10s)...")
    time.sleep(10)
    S("Gọi POST /api/logs/sync")
    r = api("/logs/sync", "POST", timeout=90)
    if r:
        OK(f"Sync xong: {r.get('count', '?')} bản ghi mới")
    S("Kiểm tra attack_logs")
    logs = api("/logs/logs?action=docker-error&limit=3")
    if logs and len(logs) > 0:
        OK(f"Tìm thấy {len(logs)} bản ghi docker-error")
        for l in logs[:3]:
            cid = l.get('source_ip', '?')[:25]
            pkts = l.get('packet_count', '?')
            if isinstance(pkts, str):
                try: pkts = int(pkts)
                except: pass
            print(f"        container_id={cid}...  pkts={pkts}")
    else:
        print("        Chưa có (cần đợi Promtail scrape thêm)")

def summary():
    H("TỔNG HỢP KẾT QUẢ")
    stats   = api("/logs/stats")
    top_ips = api("/logs/top-ips?limit=5")
    dash    = api("/dashboard/summary")
    if stats:
        ps = sum(1 for s in stats if "port-scan" in s.get("attack_type",""))
        ss = sum(1 for s in stats if "ssh-brute-force" == s.get("attack_type",""))
        de = sum(1 for s in stats if "docker-error" == s.get("attack_type",""))
        print(f"  Port Scan:      {ps} biến thể port/protocol")
        print(f"  SSH Brute-force: {ss} entries")
        print(f"  Docker Error:    {de} entries")
        print(f"  Tổng:            {len(stats)}")
    if dash:
        ls = dash.get("logSummary", {})
        print(f"\n  Tổng attacks: {ls.get('totalAttacks','?')}  |  Rules: {dash.get('totalRules','?')}  |  Cảnh báo 1h: {ls.get('recentAlerts','?')}")
    print(f"\n  {BOLD}Top IP tấn công:{NC}")
    if top_ips:
        for ip in top_ips[:5]:
            pkts = int(ip.get('total_packets', '0')) if isinstance(ip.get('total_packets'), str) else ip.get('total_packets', 0)
            events = int(ip.get('events', '0')) if isinstance(ip.get('events'), str) else ip.get('events', 0)
            print(f"    {ip['source_ip']:<20s} {pkts:>6d} packets ({events} events)")
    af = "/tmp/firewall-alerts/latest.json"
    if os.path.exists(af):
        with open(af) as f:
            al = json.load(f)
        print(f"\n  {BOLD}Alert System:{NC}")
        count = al.get('count', '?')
        if isinstance(count, str):
            try: count = int(count)
            except: pass
        print(f"    File: {af}  |  Attacks: {count}  |  Chu kỳ: 30s")
    else:
        print(f"\n  {BOLD}Alert file chưa có (đợi polling 30s){NC}")
    print(f"\n  {BOLD}Giao diện:{NC}")
    print("    Dashboard : http://localhost/dashboard")
    print("    Logs      : http://localhost/logs")
    print("    Monitor   : http://localhost/monitor")
    print("    Grafana   : http://localhost/grafana/")

def main():
    print(f"""
{BOLD}{CYAN}FIREWALL MONITOR — Test Phát Hiện Tấn Công{NC}
Pipeline: syslog → Promtail → Loki → API Sync → MySQL
{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
""")
    H("KIỂM TRA HỆ THỐNG")
    S("Docker containers...")
    for c in ["firewall-backend", "firewall-mysql", "firewall-loki", "firewall-promtail"]:
        r = subprocess.run(["docker", "inspect", "-f", "{{.State.Status}}", c],
                           capture_output=True, text=True)
        s = r.stdout.strip()
        (OK if s == "running" else ERR)(f"{c}: {s or 'NOT FOUND'}")
    check_loki_ready()
    S("iptables LOG rule...")
    r = subprocess.run(["sudo", "iptables", "-L", "INPUT", "-n"],
                       capture_output=True, text=True)
    (OK if "IPTABLES-DROPPED" in r.stdout else ERR)("LOG rule — chạy: sudo iptables -A INPUT -j LOG --log-prefix \"IPTABLES-DROPPED: \"")

    get_token()
    if not TOKEN:
        ERR("Không login được. Tạo user test bằng API register.")
        return

    test_port_scan()
    test_ssh_brute_force()
    test_docker_error()
    summary()

    print(f"""
{BOLD}{GREEN}HOÀN TẤT — 3 loại tấn công đã được mô phỏng{NC}

Phân loại:
  1. port-scan:<port>/<proto>  ← IPTABLES-DROPPED  (∞ biến thể)
  2. ssh-brute-force           ← Failed password   (cố định)
  3. docker-error              ← Docker error log  (cố định)

CLI commands:
  fw-cli logs          fw-cli stats       fw-cli top-ips
  fw-cli sync          fw-cli simulate-attack <IP> --port <p>
""")

if __name__ == "__main__":
    main()
