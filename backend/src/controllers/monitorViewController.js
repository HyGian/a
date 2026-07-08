export async function monitorViewController(req, res) {
  const base = process.env.LOKI_URL || 'http://localhost:3100';
  let syslog = [], docker = [];

  try {
    const r = await (await fetch(`${base}/loki/api/v1/query?query={job="syslog"}&limit=30`)).json();
    for (const s of r.data?.result || []) for (const [ts, line] of s.values || []) syslog.push({ ts, line });
  } catch (e) {}

  try {
    const r = await (await fetch(`${base}/loki/api/v1/query?query={job="docker"}&limit=30`)).json();
    for (const s of r.data?.result || []) for (const [ts, line] of s.values || []) {
      try { const p = JSON.parse(line); docker.push({ ts, line: p.log || line }); }
      catch { docker.push({ ts, line }); }
    }
  } catch (e) {}

  const render = (entries) => entries.map(({ts, line}) => {
    const ms = parseInt(ts.slice(0, 13));
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    const time = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    return `<tr><td class="time">${time}</td><td class="msg">${esc(line)}</td></tr>`;
  }).join('');

  res.send(`<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta http-equiv="refresh" content="10">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#0f172a;color:#e2e8f0;font-family:'Segoe UI',system-ui,sans-serif;font-size:12px;padding:16px}
h2{color:#38bdf8;font-size:14px;margin-bottom:2px}
.sub{color:#64748b;font-size:11px}
.section{margin-bottom:14px}
.section h3{padding:5px 10px;background:#1e293b;border-radius:6px;font-size:13px;margin-bottom:6px}
.section h3 span{color:#38bdf8;font-weight:600}
table{width:100%;border-collapse:collapse}
td{padding:3px 10px;white-space:nowrap}
tr:hover{background:rgba(56,189,248,0.05)}
tr:nth-child(even){background:rgba(255,255,255,0.02)}
.time{color:#64748b;width:145px;font-variant-numeric:tabular-nums;white-space:nowrap}
.msg{overflow:hidden;text-overflow:ellipsis;max-width:0;width:100%}
.msg .drop{color:#f87171}.msg .accept{color:#4ade80}.msg .reject{color:#fbbf24}
.empty{text-align:center;padding:24px;color:#475569}
</style>
</head><body>
<h2>Firewall Monitor</h2><p class="sub">Live logs &middot; ${(() => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; })()}</p>
<div class="section"><h3>Syslog <span>(${syslog.length})</span></h3>
<table>${render(syslog) || '<tr><td colspan="2" class="empty">Không có syslog</td></tr>'}</table></div>
<div class="section"><h3>Docker Logs <span>(${docker.length})</span></h3>
<table>${render(docker) || '<tr><td colspan="2" class="empty">Không có docker logs</td></tr>'}</table></div>
</body></html>`);
}

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
