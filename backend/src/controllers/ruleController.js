import { addRule, getRules, getRuleById, updateRule, deleteRule, flushAllRules, getRecentHistory } from '../services/iptablesService.js';
import { validateRule } from '../utils/validator.js';

export async function listRulesController(req, res) {
  try {
    const rules = await getRules();
    res.json(rules);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function getRuleController(req, res) {
  try {
    const rule = await getRuleById(req.params.id);
    if (!rule) return res.status(404).json({ message: 'Rule không tồn tại' });
    res.json(rule);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function createRuleController(req, res) {
  try {
    const errors = validateRule(req.body);
    if (errors.length) return res.status(400).json({ message: 'Dữ liệu không hợp lệ', errors });
    const rule = await addRule({ userId: req.user.id, ruleData: req.body });
    res.status(201).json(rule);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function updateRuleController(req, res) {
  try {
    const existing = await getRuleById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Rule không tồn tại' });
    const errors = validateRule({ ...existing, ...req.body });
    if (errors.length) return res.status(400).json({ message: 'Dữ liệu không hợp lệ', errors });
    const updated = await updateRule(req.params.id, { ...req.body, user_id: req.user.id });
    res.json(updated);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function toggleRuleController(req, res) {
  try {
    const existing = await getRuleById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Rule không tồn tại' });
    const updated = await updateRule(req.params.id, { is_active: req.body.is_active, user_id: req.user.id });
    res.json(updated);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function deleteRuleController(req, res) {
  try {
    await deleteRule(req.params.id);
    res.status(204).end();
  } catch (err) {
    res.status(err.message.includes('quyền') ? 403 : 500).json({ message: err.message });
  }
}

export async function flushRulesController(req, res) {
  try {
    await flushAllRules(req.user.id);
    res.json({ message: 'Tất cả rules đã được xóa' });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function listHistoryController(req, res) {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const history = await getRecentHistory(limit);
    res.json(history);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function iptablesListController(req, res) {
  try {
    const { exec } = await import('child_process');
    const { promisify } = await import('util');
    const execAsync = promisify(exec);
    const { stdout } = await execAsync('iptables -L -n -v --line-numbers');

    const chains = {};
    let currentChain = '';
    for (const line of stdout.split('\n')) {
      const chainMatch = line.match(/^Chain (\S+)/);
      if (chainMatch) {
        currentChain = chainMatch[1];
        chains[currentChain] = {
          name: currentChain,
          policy: (line.match(/policy (\S+)/) || ['', '-'])[1],
          rules: [],
        };
        continue;
      }
      const ruleMatch = line.match(/^(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s*(.*)/);
      if (ruleMatch && currentChain) {
        chains[currentChain].rules.push({
          num: parseInt(ruleMatch[1]),
          pkts: ruleMatch[2],
          bytes: ruleMatch[3],
          target: ruleMatch[4],
          prot: ruleMatch[5],
          opt: ruleMatch[6],
          iface_in: ruleMatch[7],
          iface_out: ruleMatch[8],
          source: ruleMatch[9],
          destination: ruleMatch[10],
          extra: ruleMatch[11] || '',
        });
      }
    }
    res.json(Object.values(chains).filter(c => c.rules.length > 0));
  } catch (err) { res.status(500).json({ message: err.message }); }
}
