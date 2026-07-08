import { checkNewAttacks, sendDesktopAlert, markAlertAsRead, getAlertStatus } from '../services/alertService.js';
import { pool } from '../config/database.js';

export async function triggerAlertController(req, res) {
  try {
    const attacks = await checkNewAttacks();
    if (attacks.length === 0) {
      return res.json({ message: 'Không có tấn công mới', sent: false });
    }
    sendDesktopAlert(attacks);
    res.json({ message: `Đã gửi alert ${attacks.length} tấn công`, sent: true, count: attacks.length });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function testAlertController(req, res) {
  try {
    const testAttacks = [{
      attack_type: 'TEST_BRUTE_FORCE',
      source_ip: '192.168.1.100',
      dest_ip: '10.0.0.1',
      port: 22,
      packet_count: 150,
    }];
    sendDesktopAlert(testAttacks);
    res.json({ message: 'Test alert sent to desktop', sent: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function latestAlertController(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM attack_logs ORDER BY last_seen DESC LIMIT 5`
    );
    const [total] = await pool.query(
      `SELECT COUNT(*) as total FROM attack_logs WHERE last_seen >= NOW() - INTERVAL 24 HOUR`
    );
    res.json({ recent: rows, total24h: total[0]?.total || 0 });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function markAlertReadController(req, res) {
  try {
    const { hash } = req.body;
    if (!hash) return res.status(400).json({ message: 'Missing hash' });
    markAlertAsRead(hash);
    res.json({ message: 'Alert marked as read' });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function getAlertHashController(req, res) {
  try {
    const status = getAlertStatus();
    res.json(status);
  } catch (err) { res.status(500).json({ message: err.message }); }
}
