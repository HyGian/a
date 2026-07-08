import { pool } from '../config/database.js';
import { writeFileSync, existsSync, mkdirSync, readFileSync } from 'fs';
import { createHash } from 'crypto';

const ALERT_DIR = '/tmp/firewall-alerts';
const ALERT_FILE = `${ALERT_DIR}/latest.json`;
const READ_FILE = `${ALERT_DIR}/read.json`;
const STATE_FILE = `${ALERT_DIR}/state.json`;

let lastCheckTime = new Date().toISOString();

if (!existsSync(ALERT_DIR)) {
  try { mkdirSync(ALERT_DIR, { recursive: true }); } catch (_) {}
}

export async function checkNewAttacks() {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM attack_logs WHERE last_seen > ? ORDER BY last_seen DESC LIMIT 20`,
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

export function markAlertAsRead(alertHash) {
  try {
    let readAlerts = [];
    if (existsSync(READ_FILE)) {
      try {
        readAlerts = JSON.parse(readFileSync(READ_FILE, 'utf8'));
      } catch (_) {}
    }
    if (!readAlerts.includes(alertHash)) {
      readAlerts.push(alertHash);
      writeFileSync(READ_FILE, JSON.stringify(readAlerts, null, 2));
    }
    lastNotifiedHash = alertHash;
    saveState();
  } catch (err) {
    console.error('Mark read error:', err.message);
  }
}

let lastNotifiedHash = null;

function loadState() {
  try {
    if (existsSync(STATE_FILE)) {
      const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
      lastNotifiedHash = state.lastNotifiedHash || null;
    }
  } catch (_) {}
}

function saveState() {
  try {
    writeFileSync(STATE_FILE, JSON.stringify({ lastNotifiedHash }, null, 2));
  } catch (_) {}
}

loadState();

export function getAlertHash() {
  try {
    if (existsSync(ALERT_FILE)) {
      const content = readFileSync(ALERT_FILE, 'utf8');
      return createHash('md5').update(content).digest('hex');
    }
  } catch (_) {}
  return null;
}

export function getAlertStatus() {
  const currentHash = getAlertHash();
  return {
    currentHash,
    lastNotifiedHash,
    shouldNotify: currentHash !== null && currentHash !== lastNotifiedHash,
  };
}
