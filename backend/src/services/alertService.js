import { pool } from '../config/database.js';
import { writeFileSync, existsSync, mkdirSync } from 'fs';

const ALERT_DIR = '/tmp/firewall-alerts';
const ALERT_FILE = `${ALERT_DIR}/latest.json`;

let lastCheckTime = new Date().toISOString();

if (!existsSync(ALERT_DIR)) {
  try { mkdirSync(ALERT_DIR, { recursive: true }); } catch (_) {}
}

export async function checkNewAttacks() {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM attack_logs WHERE first_seen > ? ORDER BY first_seen DESC LIMIT 20`,
      [lastCheckTime]
    );
    lastCheckTime = new Date().toISOString();
    return rows;
  } catch (err) {
    console.error('Alert check error:', err.message);
    return [];
  }
}

export function sendDesktopAlert(attacks) {
  if (!attacks || attacks.length === 0) return;

  const entries = attacks.slice(0, 10).map(a => ({
    attack_type: a.attack_type || 'ATTACK',
    source_ip: a.source_ip,
    dest_ip: a.dest_ip || '*',
    port: a.port || '-',
    packet_count: a.packet_count || 1,
    first_seen: a.first_seen,
  }));

  const alert = {
    timestamp: new Date().toISOString(),
    count: attacks.length,
    entries,
  };

  try {
    writeFileSync(ALERT_FILE, JSON.stringify(alert, null, 2));
    console.log(`Desktop alert: ${attacks.length} attacks written to ${ALERT_FILE}`);
  } catch (err) {
    console.error('Alert file write error:', err.message);
  }
}

let intervalId = null;

export function startAlertPolling() {
  if (intervalId) return;
  const INTERVAL = parseInt(process.env.ALERT_INTERVAL || '30') * 1000;
  console.log(`Alert polling started (every ${INTERVAL/1000}s)`);
  intervalId = setInterval(async () => {
    const attacks = await checkNewAttacks();
    if (attacks.length > 0) {
      sendDesktopAlert(attacks);
    }
  }, INTERVAL);
}
