import { pool } from '../config/database.js';

export async function getAttackStats() {
  const [rows] = await pool.query('SELECT attack_type, COUNT(*) as count, SUM(packet_count) as total_packets FROM attack_logs GROUP BY attack_type');
  return rows;
}

export async function getTopIPs(limit = 10) {
  const [rows] = await pool.query('SELECT source_ip, SUM(packet_count) as total_packets, COUNT(*) as events FROM attack_logs GROUP BY source_ip ORDER BY total_packets DESC LIMIT ?', [limit]);
  return rows;
}

export async function getStats() {
  const [attackRows] = await pool.query('SELECT COUNT(*) as total FROM attack_logs');
  const [ruleRows] = await pool.query('SELECT COUNT(*) as total FROM firewall_rules');
  const [alertRows] = await pool.query("SELECT COUNT(*) as total FROM attack_logs WHERE last_seen >= NOW() - INTERVAL 1 HOUR");
  const [historyRows] = await pool.query('SELECT COUNT(*) as total FROM history_changes');
  const [topAttack] = await pool.query("SELECT attack_type, COUNT(*) as count FROM attack_logs GROUP BY attack_type ORDER BY count DESC LIMIT 1");
  return {
    totalAttacks: attackRows[0].total, totalRules: ruleRows[0].total,
    recentAlerts: alertRows[0].total, totalHistory: historyRows[0].total,
    topAttackType: topAttack[0] || null,
  };
}

export async function listAttackLogs({ from = null, to = null, source_ip = null, action = null, limit = 100 } = {}) {
  let sql = 'SELECT * FROM attack_logs WHERE 1=1';
  const params = [];
  if (from) { sql += ' AND last_seen >= ?'; params.push(from); }
  if (to) { sql += ' AND last_seen <= ?'; params.push(to); }
  if (source_ip) { sql += ' AND source_ip = ?'; params.push(source_ip); }
  if (action) { sql += ' AND attack_type = ?'; params.push(action); }
  sql += ' ORDER BY last_seen DESC LIMIT ?';
  params.push(limit);
  const [rows] = await pool.query(sql, params);
  return rows;
}

export async function syncLogsToMySQL(userId) {
  const LOKI_URL = process.env.LOKI_URL || 'http://localhost:3100';
  const nowNs = String(BigInt(Date.now()) * 1000000n);
  const startNs = String(BigInt(Date.now() - 15 * 60 * 1000) * 1000000n);

  let count = 0;

  const upsert = async (source_ip, attack_type, port, protocol, dest_ip) => {
    const [existing] = await pool.query(
      `SELECT id, packet_count FROM attack_logs
       WHERE source_ip = ? AND attack_type = ?
       AND last_seen >= DATE_SUB(NOW(), INTERVAL 1 HOUR)
       LIMIT 1`,
      [source_ip, attack_type]
    );
    if (existing.length > 0) {
      await pool.query(
        `UPDATE attack_logs SET packet_count = packet_count + 1, last_seen = NOW()
         WHERE id = ?`,
        [existing[0].id]
      );
    } else {
      await pool.query(
        `INSERT INTO attack_logs (source_ip, dest_ip, port, protocol, attack_type, packet_count, user_id, first_seen, last_seen)
         VALUES (?, ?, ?, ?, ?, 1, ?, NOW(), NOW())`,
        [source_ip, dest_ip || '0.0.0.0', port || null, protocol || null, attack_type, userId || null]
      );
      count++;
    }
  };

  try {
    const q = encodeURIComponent('{job="syslog"} |= "IPTABLES-DROPPED"');
    const url = `${LOKI_URL}/loki/api/v1/query_range?query=${q}&start=${startNs}&end=${nowNs}&limit=1000&direction=forward`;
    const resp = await fetch(url);
    const data = await resp.json();
    for (const stream of data.data?.result || []) {
      for (const [, line] of stream.values || []) {
        const src = line.match(/SRC=(\S+)/);
        const proto = line.match(/PROTO=(\S+)/);
        const dpt = line.match(/DPT=(\S+)/);
        if (src) {
          const protoName = (proto ? proto[1] : 'TCP').toLowerCase();
          const portNum = dpt ? parseInt(dpt[1]) : 0;
          await upsert(src[1], `port-scan:${portNum}/${protoName}`, portNum, protoName, '0.0.0.0');
        }
      }
    }
  } catch (e) { console.warn('syncLogs iptables:', e.message?.slice(0, 80)); }

  try {
    const q = encodeURIComponent('{job="syslog"} |= "Failed password"');
    const url = `${LOKI_URL}/loki/api/v1/query_range?query=${q}&start=${startNs}&end=${nowNs}&limit=2000&direction=forward`;
    const resp = await fetch(url);
    const data = await resp.json();
    for (const stream of data.data?.result || []) {
      for (const [, line] of stream.values || []) {
        const ipMatch = line.match(/from\s+(\S+)/);
        const portMatch = line.match(/port\s+(\d+)/);
        if (ipMatch) {
          await upsert(ipMatch[1], 'ssh-brute-force', portMatch ? parseInt(portMatch[1]) : 22, 'tcp', '0.0.0.0');
        }
      }
    }
  } catch (e) { console.warn('syncLogs ssh:', e.message?.slice(0, 80)); }

  try {
    const q = encodeURIComponent('{job="docker"} |~ "(?i)error"');
    const url = `${LOKI_URL}/loki/api/v1/query_range?query=${q}&start=${startNs}&end=${nowNs}&limit=500&direction=forward`;
    const resp = await fetch(url);
    const data = await resp.json();
    for (const stream of data.data?.result || []) {
      for (const [, line] of stream.values || []) {
        let logLine = line;
        try { logLine = JSON.parse(line).log || line; } catch {}
        if (/(level=error|ERROR|status=[45]\d\d)/.test(logLine)) {
          let containerId = stream.stream?.filename?.split('/')?.slice(-2)?.[0] || 'unknown';
          containerId = containerId.substring(0, 45);
          if (!/(grafana|loki|promtail)/i.test(logLine)) {
            await upsert(containerId, 'docker-error', null, null, '0.0.0.0');
          }
        }
      }
    }
  } catch (e) { console.warn('syncLogs docker:', e.message?.slice(0, 80)); }

  return { synced: true, count };
}
