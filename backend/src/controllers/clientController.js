import { registerAgent, updateHeartbeat, getSyncRules, saveAgentLogs } from '../services/clientService.js';

export async function registerAgentController(req, res) {
  try {
    const { hostname, ip } = req.body;
    if (!hostname) return res.status(400).json({ message: 'hostname is required' });
    const agentId = await registerAgent(hostname, ip || req.ip, req.user.id);
    res.json({ agentId, message: 'Agent registered' });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function syncRulesController(req, res) {
  try {
    const rules = await getSyncRules();
    const formatted = rules.map((r) => ({
      id: r.id, action: 'ADD', chain: r.chain, protocol: r.protocol,
      port: r.port, source_ip: r.source_ip || '0.0.0.0/0', dest_ip: r.dest_ip, target: r.action,
    }));
    res.json({ rules: formatted });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function receiveLogsController(req, res) {
  try {
    const { logs } = req.body;
    if (!Array.isArray(logs)) return res.status(400).json({ message: 'logs must be an array' });
    const result = await saveAgentLogs(logs, req.user.id);
    res.json(result);
  } catch (err) { res.status(500).json({ message: err.message }); }
}

export async function heartbeatController(req, res) {
  try {
    await updateHeartbeat(req.user.id);
    res.json({ status: 'ok' });
  } catch (err) { res.status(500).json({ message: err.message }); }
}
