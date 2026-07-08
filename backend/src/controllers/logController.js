import { getAttackStats, getTopIPs, listAttackLogs, syncLogsToMySQL } from '../models/attackLogModel.js';
import { getRecentHistory } from '../services/iptablesService.js';

export async function listLogsController(req, res) {
  try {
    const { from, to, limit } = req.query;
    const logs = await listAttackLogs({ from, to, limit: limit ? parseInt(limit) : 100 });
    res.json(logs);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function getAttackStatsController(req, res) {
  try { const stats = await getAttackStats(); res.json(stats); }
  catch (err) { res.status(500).json({ message: err.message }); }
}

export async function getTopIPsController(req, res) {
  try { const topIPs = await getTopIPs(req.query.limit ? parseInt(req.query.limit) : 10); res.json(topIPs); }
  catch (err) { res.status(500).json({ message: err.message }); }
}

export async function getHistoryController(req, res) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit) : 50;
    const history = await getRecentHistory(limit);
    res.json(history);
  }
  catch (err) { res.status(500).json({ message: err.message }); }
}

export async function syncLogsController(req, res) {
  try { const result = await syncLogsToMySQL(req.user.id); res.json(result || { message: 'Đồng bộ log thành công' }); }
  catch (err) { res.status(500).json({ message: err.message }); }
}
