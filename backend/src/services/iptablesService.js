import { pool } from '../config/database.js';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function iptables(args) {
  try { await execAsync(`iptables ${args}`); return true; }
  catch (err) { console.error('iptables error:', err.message?.slice(0, 200)); return false; }
}

function buildIptablesArgs(rule, op = '-A') {
  const { chain, protocol, port, source_ip, dest_ip, action } = rule;
  let cmd = `${op} ${chain}`;
  if (protocol && protocol !== 'all') cmd += ` -p ${protocol}`;
  if (port) cmd += ` --dport ${port}`;
  if (source_ip && source_ip !== '0.0.0.0/0') cmd += ` -s ${source_ip}`;
  if (dest_ip && dest_ip !== '0.0.0.0/0') cmd += ` -d ${dest_ip}`;
  cmd += ` -j ${action}`;
  return cmd;
}

export async function getRules() {
  const [rows] = await pool.query('SELECT * FROM firewall_rules ORDER BY position ASC, created_at DESC');
  return rows;
}

export async function getRuleById(ruleId) {
  const [rows] = await pool.query('SELECT * FROM firewall_rules WHERE id = ?', [ruleId]);
  return rows[0] || null;
}

export async function addRule({ userId, ruleData }) {
  const { chain, source_ip, dest_ip, protocol, port, action, position = 1, is_active = true, description = null } = ruleData;
  if (!['INPUT', 'OUTPUT', 'FORWARD'].includes(chain)) throw new Error('Invalid chain');
  if (!['ACCEPT', 'DROP', 'REJECT'].includes(action)) throw new Error('Invalid action');
  if (!['tcp', 'udp', 'icmp', 'all'].includes(protocol)) throw new Error('Invalid protocol');

  const [result] = await pool.query(
    `INSERT INTO firewall_rules (chain, source_ip, dest_ip, protocol, port, action, position, is_active, description, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [chain, source_ip || null, dest_ip || null, protocol, port, action, position, is_active ? 1 : 0, description, userId]
  );
  await pool.query(
    `INSERT INTO history_changes (user_id, action_type, rule_details, changed_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
    [userId, 'ADD', JSON.stringify(ruleData)]
  );

  if (is_active) {
    const cmd = buildIptablesArgs({ chain, protocol, port, source_ip, dest_ip, action });
    if (cmd) {
      const ok = await iptables(cmd);
      if (!ok) console.error('Failed to apply iptables rule:', cmd);
    }
  }

  return { id: result.insertId, chain, source_ip, dest_ip, protocol, port, action, position, is_active, description, user_id: userId };
}

export async function updateRule(ruleId, updates) {
  const existing = await getRuleById(ruleId);
  if (!existing) throw new Error('Rule không tồn tại');

  if (existing.protocol) {
    const oldCmd = buildIptablesArgs(existing, '-D');
    if (oldCmd) {
      try { await iptables(oldCmd); } catch (_) {}
    }
  }

  const merged = { ...existing, ...updates };
  await pool.query(
    `UPDATE firewall_rules SET chain=?, source_ip=?, dest_ip=?, protocol=?, port=?, action=?, position=?, is_active=?, description=? WHERE id=?`,
    [merged.chain, merged.source_ip || null, merged.dest_ip || null, merged.protocol, merged.port, merged.action,
     updates.position ?? existing.position, updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : existing.is_active, updates.description ?? existing.description, ruleId]
  );

  if (merged.is_active) {
    const newCmd = buildIptablesArgs(merged, '-A');
    if (newCmd) {
      const ok = await iptables(newCmd);
      if (!ok) console.error('Failed to apply updated iptables rule:', newCmd);
    }
  }

  const [rows] = await pool.query('SELECT * FROM firewall_rules WHERE id = ? LIMIT 1', [ruleId]);
  await pool.query(
    `INSERT INTO history_changes (user_id, action_type, rule_details, changed_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
    [updates.user_id || existing.user_id || 1, 'UPDATE', JSON.stringify(updates)]
  );
  return rows[0];
}

export async function deleteRule(ruleId) {
  const rule = await getRuleById(ruleId);
  if (!rule) throw new Error('Rule không tồn tại');

  if (rule.protocol) {
    const cmd = buildIptablesArgs(rule, '-D');
    if (cmd) {
      try { await iptables(cmd); } catch (_) {}
    }
  }

  await pool.query(
    `INSERT INTO history_changes (user_id, action_type, rule_details, changed_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
    [rule.user_id || 1, 'DELETE', JSON.stringify(rule)]
  );
  const [result] = await pool.query('DELETE FROM firewall_rules WHERE id = ?', [ruleId]);
  return result.affectedRows > 0;
}

export async function getRecentHistory(limit = 50) {
  const sql = `SELECT h.id, h.user_id, h.action_type, h.rule_details, h.changed_at, u.username
     FROM history_changes h JOIN users u ON u.id = h.user_id
     ORDER BY h.changed_at DESC LIMIT ?`;
  const [rows] = await pool.query(sql, [limit]);
  return rows.map((row) => ({ ...row, rule_details: typeof row.rule_details === 'string' ? JSON.parse(row.rule_details) : row.rule_details }));
}

export async function flushAllRules(userId) {
  await iptables('-F');
  await pool.query('UPDATE firewall_rules SET is_active = FALSE');
  await pool.query(
    `INSERT INTO history_changes (user_id, action_type, rule_details, changed_at) VALUES (?, 'FLUSH', '{}', CURRENT_TIMESTAMP)`,
    [userId]
  );
  return true;
}
