import { pool } from '../config/database.js';

export async function registerAgent(hostname, ip, userId) {
  const [existing] = await pool.query('SELECT id FROM agents WHERE hostname = ? AND user_id = ? LIMIT 1', [hostname, userId]);
  if (existing.length > 0) {
    await pool.query('UPDATE agents SET ip = ?, status = ?, last_heartbeat = NOW() WHERE id = ?', [ip, 'online', existing[0].id]);
    return existing[0].id;
  }
  const [result] = await pool.query(
    'INSERT INTO agents (hostname, ip, user_id, status, last_heartbeat) VALUES (?, ?, ?, ?, NOW())',
    [hostname, ip, userId, 'online']
  );
  return result.insertId;
}

export async function updateHeartbeat(agentId) {
  await pool.query('UPDATE agents SET status = ?, last_heartbeat = NOW() WHERE id = ?', ['online', agentId]);
}

export async function getSyncRules() {
  const [rows] = await pool.query(
    'SELECT id, chain, source_ip, dest_ip, protocol, port, action, position, is_active, description FROM firewall_rules WHERE is_active = 1 ORDER BY position ASC'
  );
  return rows;
}

export async function saveAgentLogs(logs, userId) {
  let count = 0;
  for (const log of logs) {
    try {
      const raw = log.raw || JSON.stringify(log);
      const ipMatch = raw.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
      const srcIp = log.source_ip || (ipMatch ? ipMatch[0] : '0.0.0.0');
      const typeMatch = raw.match(/(DROP|REJECT|ACCEPT|SCAN|BRUTE|FLOOD)/i);
      const attackType = log.attack_type || (typeMatch ? typeMatch[0].toUpperCase() : 'UNKNOWN');
      await pool.query(
        'INSERT INTO attack_logs (source_ip, dest_ip, port, protocol, attack_type, packet_count, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [srcIp, log.dest_ip || null, log.port || null, log.protocol || null, attackType, log.packet_count || 1, userId]
      );
      count++;
    } catch (_) {}
  }
  return { synced: true, count };
}
