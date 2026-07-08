#!/usr/bin/env python3
"""
fw-cli.py — Công cụ quản lý firewall cục bộ bằng dòng lệnh
Đồ án: Hệ thống giám sát tường lửa trên Linux
"""

import os
import sys
import json
import subprocess
import re
from datetime import datetime

import click
import requests
from rich.console import Console
from rich.table import Table
from rich.panel import Panel
from rich.text import Text
from rich import box

API_BASE = os.environ.get("FW_API", "http://localhost:5000/api")
TOKEN_FILE = os.path.expanduser("~/.fw_token")

console = Console()
err_console = Console(stderr=True)

# ─── helpers ────────────────────────────────────────────────────────────────

def get_token():
    """Đọc token JWT từ file lưu trữ cục bộ (~/.fw_token).

    Returns:
        str | None: Token đã lưu, hoặc None nếu chưa đăng nhập.
    """
    if os.path.exists(TOKEN_FILE):
        with open(TOKEN_FILE) as f:
            return f.read().strip()
    return None


def save_token(token):
    """Lưu token JWT vào file cục bộ (~/.fw_token) để tái sử dụng.

    Args:
        token (str): Token JWT nhận được sau khi đăng nhập thành công.
    """
    with open(TOKEN_FILE, "w") as f:
        f.write(token)


def clear_token():
    """Xóa file token cục bộ, tương đương với đăng xuất."""
    if os.path.exists(TOKEN_FILE):
        os.remove(TOKEN_FILE)


def api_call(method, path, data=None, auth_required=True):
    """Gửi HTTP request đến backend API và trả về JSON response.

    Args:
        method (str): Phương thức HTTP (GET, POST, PUT, DELETE, PATCH).
        path (str): Đường dẫn API (vd: /rules, /auth/login).
        data (dict | None): Dữ liệu gửi kèm (body JSON).
        auth_required (bool): Có yêu cầu xác thực JWT hay không.

    Returns:
        dict | list | None: Dữ liệu JSON từ response, hoặc None nếu 204 No Content.
    """
    url = f"{API_BASE}{path}"
    headers = {"Content-Type": "application/json"}
    if auth_required:
        token = get_token()
        if not token:
            err_console.print("[red]❌ Chưa đăng nhập. Chạy: fw-cli login[/red]")
            sys.exit(1)
        headers["Authorization"] = f"Bearer {token}"

    try:
        if method == "GET":
            r = requests.get(url, headers=headers, timeout=10)
        elif method == "POST":
            r = requests.post(url, json=data, headers=headers, timeout=10)
        elif method == "PUT":
            r = requests.put(url, json=data, headers=headers, timeout=10)
        elif method == "DELETE":
            r = requests.delete(url, headers=headers, timeout=10)
        elif method == "PATCH":
            r = requests.patch(url, json=data, headers=headers, timeout=10)
        else:
            raise ValueError(f"Unknown method: {method}")

        if r.status_code == 401:
            clear_token()
            err_console.print("[red]❌ Token hết hạn. Vui lòng đăng nhập lại.[/red]")
            sys.exit(1)
        if r.status_code == 204:
            return None
        return r.json() if r.text else None
    except requests.ConnectionError:
        err_console.print(f"[red]❌ Không kết nối được đến API ({API_BASE})[/red]")
        sys.exit(1)
    except Exception as e:
        err_console.print(f"[red]❌ Lỗi: {e}[/red]")
        sys.exit(1)


def run_iptables(args, check=False):
    """Chạy lệnh iptables với sudo."""
    cmd = f"sudo iptables {args}"
    try:
        result = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=10)
        if result.returncode != 0 and not check:
            return False, result.stderr.strip()
        return True, result.stdout.strip()
    except Exception as e:
        return False, str(e)


# ─── CLI group ──────────────────────────────────────────────────────────────

@click.group()
@click.version_option("1.0.0", prog_name="fw-cli")
def cli():
    """🔥 Firewall Monitor CLI — Quản lý tường lửa Linux từ dòng lệnh.

    Kết nối đến backend API để đồng bộ cấu hình và giám sát.
    """


# ─── auth commands ──────────────────────────────────────────────────────────

@cli.command()
@click.option("--username", prompt="Tên đăng nhập", help="Tên đăng nhập")
@click.option("--password", prompt="Mật khẩu", hide_input=True, help="Mật khẩu")
def login(username, password):
    """Đăng nhập và lưu token JWT."""
    try:
        r = requests.post(
            f"{API_BASE}/auth/login",
            json={"username": username, "password": password},
            timeout=10,
        )
        if r.status_code == 200:
            data = r.json()
            save_token(data["token"])
            console.print(f"[green]✅ Đăng nhập thành công: {data['user']['username']} (role: {data['user']['role']})[/green]")
        else:
            msg = r.json().get("message", "Sai tài khoản hoặc mật khẩu")
            err_console.print(f"[red]❌ {msg}[/red]")
            sys.exit(1)
    except requests.ConnectionError:
        err_console.print(f"[red]❌ Không kết nối được đến API ({API_BASE})[/red]")
        sys.exit(1)


@cli.command()
@click.option("--username", prompt="Tên đăng nhập")
@click.option("--password", prompt="Mật khẩu", hide_input=True)
@click.option("--email", default="")
@click.option("--host-password", prompt="Mật khẩu máy Linux", hide_input=True)
def register(username, password, email, host_password):
    """Đăng ký tài khoản mới (yêu cầu mật khẩu máy Linux)."""
    try:
        r = requests.post(
            f"{API_BASE}/auth/register",
            json={
                "username": username,
                "password": password,
                "email": email,
                "role": "admin",
                "masterPassword": host_password,
            },
            timeout=10,
        )
        if r.status_code == 201:
            data = r.json()
            console.print(f"[green]✅ {data['message']}[/green]")
            console.print("[yellow]👉 Dùng lệnh 'fw-cli login' để đăng nhập.[/yellow]")
        else:
            msg = r.json().get("message", "Đăng ký thất bại")
            err_console.print(f"[red]❌ {msg}[/red]")
            sys.exit(1)
    except requests.ConnectionError:
        err_console.print(f"[red]❌ Không kết nối được đến API ({API_BASE})[/red]")
        sys.exit(1)


@cli.command()
def logout():
    """Đăng xuất và xóa token."""
    clear_token()
    console.print("[green]✅ Đã đăng xuất.[/green]")


# ─── rule commands ──────────────────────────────────────────────────────────

@cli.command()
@click.option("--chain", type=click.Choice(["INPUT", "OUTPUT", "FORWARD"]), default="INPUT", help="Chain")
@click.option("--protocol", type=click.Choice(["tcp", "udp", "icmp", "all"]), default="tcp", help="Giao thức")
@click.option("--port", type=int, required=True, help="Port")
@click.option("--action", type=click.Choice(["ACCEPT", "DROP", "REJECT"]), default="DROP", help="Hành động")
@click.option("--source", "source_ip", default="0.0.0.0/0", help="IP nguồn")
@click.option("--desc", "description", default="", help="Mô tả")
@click.option("--local", is_flag=True, help="Chỉ áp dụng local, không gọi API")
def add(chain, protocol, port, action, source_ip, description, local):
    """Thêm rule firewall mới."""
    rule = {
        "chain": chain,
        "protocol": protocol,
        "port": port,
        "action": action,
        "source_ip": source_ip,
        "description": description,
    }

    if local:
        cmd = f"-A {chain} -p {protocol} --dport {port}"
        if source_ip and source_ip != "0.0.0.0/0":
            cmd += f" -s {source_ip}"
        cmd += f" -j {action}"
        ok, out = run_iptables(cmd)
        if ok:
            console.print(f"[green]✅ Đã thêm rule local: {cmd}[/green]")
        else:
            err_console.print(f"[red]❌ Lỗi iptables: {out}[/red]")
        return

    data = api_call("POST", "/rules", rule)
    if data:
        console.print(f"[green]✅ Rule #{data['id']} đã tạo và áp dụng[/green]")


@cli.command("list")
@click.option("--local", "show_local", is_flag=True, help="Hiển thị iptables rules thực tế")
def list_rules(show_local):
    """Hiển thị danh sách firewall rules."""
    if show_local:
        ok, out = run_iptables("-L -n -v --line-numbers")
        if ok:
            console.print(Panel(out, title="iptables rules hiện tại", border_style="blue"))
        else:
            err_console.print(f"[red]❌ {out}[/red]")
        return

    rules = api_call("GET", "/rules") or []
    if not rules:
        console.print("[yellow]📭 Chưa có rule nào.[/yellow]")
        return

    table = Table(title="Firewall Rules", box=box.ROUNDED, border_style="blue")
    table.add_column("ID", style="cyan", justify="right")
    table.add_column("Chain")
    table.add_column("Protocol")
    table.add_column("Port")
    table.add_column("Action")
    table.add_column("Source")
    table.add_column("Active")
    table.add_column("Description")

    for r in rules:
        action_color = "green" if r["action"] == "ACCEPT" else ("red" if r["action"] == "DROP" else "yellow")
        active = "🟢" if r.get("is_active") else "⚫"
        table.add_row(
            str(r["id"]),
            r["chain"],
            r.get("protocol", "-"),
            str(r.get("port") or "*"),
            f"[{action_color}]{r['action']}[/{action_color}]",
            r.get("source_ip", "*"),
            active,
            (r.get("description") or "")[:40],
        )

    console.print(table)


@cli.command()
@click.argument("rule_id", type=int)
def delete(rule_id):
    """Xóa rule theo ID."""
    api_call("DELETE", f"/rules/{rule_id}")
    console.print(f"[green]✅ Rule #{rule_id} đã xóa.[/green]")


@cli.command()
@click.argument("rule_id", type=int)
@click.option("--enable/--disable", default=True, help="Bật/tắt rule")
def toggle(rule_id, enable):
    """Bật/tắt rule theo ID."""
    api_call("PATCH", f"/rules/{rule_id}/status", {"is_active": enable})
    state = "bật" if enable else "tắt"
    console.print(f"[green]✅ Rule #{rule_id} đã {state}.[/green]")


@cli.command()
@click.confirmation_option(prompt="⚠️  Xóa TẤT CẢ rules (cả local và API)?")
def flush():
    """Xóa tất cả firewall rules."""
    run_iptables("-F")
    api_call("POST", "/rules/flush")
    console.print("[green]✅ Tất cả rules đã được xóa.[/green]")


# ─── monitor commands ───────────────────────────────────────────────────────

@cli.command()
@click.option("--limit", type=int, default=20, help="Số lượng log hiển thị")
def logs(limit):
    """Hiển thị attack logs gần đây."""
    data = api_call("GET", f"/logs/logs?limit={limit}")
    logs_list = data if isinstance(data, list) else data.get("logs", []) if data else []

    if not logs_list:
        console.print("[yellow]📭 Chưa có attack log nào.[/yellow]")
        console.print("[dim]👉 Chạy 'fw-cli simulate-attack' để tạo dữ liệu thử nghiệm.[/dim]")
        return

    table = Table(title="Attack Logs", box=box.ROUNDED, border_style="red")
    table.add_column("ID", style="cyan", justify="right")
    table.add_column("Source IP", style="red")
    table.add_column("Port")
    table.add_column("Protocol")
    table.add_column("Attack Type")
    table.add_column("Packets", justify="right")
    table.add_column("Last Seen")

    for log in logs_list:
        table.add_row(
            str(log["id"]),
            log.get("source_ip", "*"),
            str(log.get("port") or "*"),
            log.get("protocol", "-"),
            log.get("attack_type", "-"),
            str(log.get("packet_count", 1)),
            str(log.get("last_seen", ""))[:19] if log.get("last_seen") else "-",
        )

    console.print(table)


@cli.command()
def stats():
    """Hiển thị thống kê tấn công."""
    data = api_call("GET", "/logs/stats") or []

    if not data:
        console.print("[yellow]📊 Chưa có dữ liệu thống kê.[/yellow]")
        return

    table = Table(title="Attack Statistics", box=box.ROUNDED)
    table.add_column("Attack Type", style="red")
    table.add_column("Count", justify="right")
    table.add_column("Total Packets", justify="right")

    for s in data:
        table.add_row(s.get("attack_type", "?"), str(s.get("count", 0)), str(s.get("total_packets", 0)))

    console.print(table)


@cli.command()
@click.option("--limit", type=int, default=10, help="Số lượng IP hiển thị")
def top_ips(limit):
    """Hiển thị top IP bị chặn nhiều nhất."""
    data = api_call("GET", f"/logs/top-ips?limit={limit}") or []

    if not data:
        console.print("[yellow]📊 Chưa có dữ liệu top IP.[/yellow]")
        return

    table = Table(title="Top Blocked IPs", box=box.ROUNDED)
    table.add_column("#", style="cyan")
    table.add_column("IP", style="red")
    table.add_column("Total Packets", justify="right")
    table.add_column("Events", justify="right")

    for i, ip in enumerate(data, 1):
        table.add_row(str(i), ip.get("source_ip", "?"), str(ip.get("total_packets", 0)), str(ip.get("events", 0)))

    console.print(table)


@cli.command()
@click.option("--limit", type=int, default=20, help="Số lượng lịch sử")
def history(limit):
    """Hiển thị lịch sử thay đổi cấu hình."""
    data = api_call("GET", f"/logs/history?limit={limit}") or []

    if not data:
        console.print("[yellow]📭 Chưa có lịch sử thay đổi.[/yellow]")
        return

    table = Table(title="Change History", box=box.ROUNDED)
    table.add_column("ID", style="cyan")
    table.add_column("Action", style="yellow")
    table.add_column("User")
    table.add_column("Detail")
    table.add_column("Time")

    for h in data:
        detail = json.dumps(h.get("rule_details", {}), ensure_ascii=False)
        if len(detail) > 60:
            detail = detail[:57] + "..."
        table.add_row(
            str(h["id"]),
            h.get("action_type", "?"),
            h.get("username", "?"),
            detail,
            str(h.get("changed_at", ""))[:19] if h.get("changed_at") else "-",
        )

    console.print(table)


@cli.command()
def sync():
    """Đồng bộ attack logs từ Loki về MySQL."""
    data = api_call("POST", "/logs/sync")
    if data:
        count = data.get("count", 0)
        console.print(f"[green]✅ Đã đồng bộ {count} attack log mới.[/green]")


@cli.command()
def status():
    """Hiển thị trạng thái tổng quan."""
    console.print(Panel.fit("[bold blue]🔥 Firewall Monitor[/bold blue]", border_style="blue"))

    # API health
    try:
        r = requests.get(f"{API_BASE}/health", timeout=5)
        if r.status_code == 200:
            console.print("[green]🟢 Backend API: Online[/green]")
        else:
            console.print("[red]🔴 Backend API: Offline[/red]")
    except Exception:
        console.print("[red]🔴 Backend API: Không kết nối được[/red]")

    # iptables status
    ok, _ = run_iptables("-L INPUT -n", check=True)
    console.print(f"[green]🟢 iptables: {'Hoạt động' if ok else 'Lỗi'}[/green]" if ok else "[red]🔴 iptables: Lỗi[/red]")

    # Rule count
    rules = api_call("GET", "/rules") or []
    console.print(f"[cyan]📋 Rules: {len(rules)}[/cyan]")

    # Summary
    try:
        summary = api_call("GET", "/dashboard/summary")
        if summary:
            ls = summary.get("logSummary", {})
            console.print(f"[yellow]⚠️  Attacks: {ls.get('totalAttacks', 0)} (1h: {ls.get('recentAlerts', 0)})[/yellow]")
    except Exception:
        pass

    # Auth status
    token = get_token()
    if token:
        console.print("[green]🔑 Đã đăng nhập[/green]")
    else:
        console.print("[dim]🔒 Chưa đăng nhập. Chạy: fw-cli login[/dim]")


# ─── testing / simulation ──────────────────────────────────────────────────

@cli.command()
@click.argument("target_ip", default="192.168.1.1")
@click.option("--count", type=int, default=5, help="Số lượng gói tin")
@click.option("--port", type=int, default=22, help="Port đích")
@click.option("--protocol", type=click.Choice(["tcp", "udp"]), default="tcp", help="Giao thức")
def simulate_attack(target_ip, count, port, protocol):
    """Giả lập tấn công để kiểm thử giám sát.
    
    Gửi gói tin đến IP/port bị chặn để tạo IPTABLES-DROPPED logs.
    Yêu cầu quyền sudo.
    """
    if protocol == "tcp":
        tool = "hping3"
        base_cmd = f"hping3 -c {count} -S -p {port} {target_ip} 2>/dev/null"
    else:
        tool = "hping3"
        base_cmd = f"hping3 -c {count} -2 -p {port} {target_ip} 2>/dev/null"

    # Try hping3 first, fall back to nc
    ok, out = subprocess.run(f"which {tool}", shell=True, capture_output=True, text=True).returncode, ""
    if ok != 0:
        console.print(f"[yellow]⚠️  {tool} không có sẵn, dùng nc...[/yellow]")
        if protocol == "tcp":
            base_cmd = f"for i in $(seq 1 {count}); do nc -w 0.1 {target_ip} {port} </dev/null 2>/dev/null; done"

    console.print(f"[yellow]🎯 Đang giả lập {count} gói {protocol.upper()} tới {target_ip}:{port}...[/yellow]")

    try:
        subprocess.run(f"sudo {base_cmd}", shell=True, timeout=15)
        console.print("[green]✅ Giả lập hoàn tất.[/green]")
        console.print("[dim]👉 Chạy 'fw-cli sync' để đồng bộ logs, sau đó 'fw-cli logs' để xem kết quả.[/dim]")
    except subprocess.TimeoutExpired:
        err_console.print("[red]❌ Timeout.[/red]")
    except Exception as e:
        err_console.print(f"[red]❌ Lỗi: {e}[/red]")


@cli.command()
@click.option("--count", type=int, default=3, help="Số lần thử SSH")
@click.option("--target", default="localhost", help="Máy đích")
def simulate_ssh_brute(count, target):
    """Giả lập tấn công brute-force SSH để tạo auth failure logs."""
    console.print(f"[yellow]🎯 Giả lập {count} lần SSH sai mật khẩu tới {target}...[/yellow]")

    for i in range(count):
        try:
            subprocess.run(
                f"sshpass -p 'wrongpassword' ssh -o StrictHostKeyChecking=no -o ConnectTimeout=1 "
                f"-o UserKnownHostsFile=/dev/null fakeuser@{target} 'exit' 2>/dev/null",
                shell=True, timeout=5,
            )
        except Exception:
            pass

    console.print("[green]✅ Giả lập hoàn tất.[/green]")
    console.print("[dim]👉 Chạy 'fw-cli sync' để đồng bộ logs.[/dim]")


# ─── entry ──────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    cli()
