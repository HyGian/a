import { getRules, getRecentHistory } from '../services/iptablesService.js';
import { getAttackStats, getTopIPs, getStats as getLogStats } from '../models/attackLogModel.js';

export async function getDashboardController(req, res) {
  try {
    const rules = await getRules();
    const topIPs = await getTopIPs();
    const stats = await getAttackStats();
    const history = await getRecentHistory(5);
    const totalLogStats = await getLogStats();
    res.json({ totalRules: rules.length, topIPs, stats, history, logSummary: totalLogStats });
  } catch (err) { res.status(500).json({ message: err.message }); }
}
