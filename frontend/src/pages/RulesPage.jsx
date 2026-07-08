import { useState, useEffect } from 'react';
import useRules from '../hooks/useRules';
import { getLiveRules, getHistory } from '../services/ruleService';
import RuleList from '../components/rules/RuleList';
import RuleForm from '../components/rules/RuleForm';
import Loading from '../components/common/Loading';

const TABS = [
  { key: 'rules', label: 'Rules' },
  { key: 'live', label: 'Live iptables' },
  { key: 'history', label: 'Lịch sử' },
];

const RulesPage = () => {
  const { rules, loading, fetchRules, addRule, editRule, deleteRule, toggleRule } = useRules();
  const [editingRule, setEditingRule] = useState(null);
  const [liveRules, setLiveRules] = useState([]);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState('rules');

  useEffect(() => { getLiveRules().then(setLiveRules).catch(() => {}); }, [rules]);
  useEffect(() => { getHistory().then(setHistory).catch(() => {}); }, [rules]);

  const handleSelectRule = (rule) => { setEditingRule(rule); setTab('rules'); };
  const handleSaveRule = async (ruleData) => {
    try {
      if (ruleData.id && editingRule) await editRule(ruleData.id, ruleData);
      else await addRule(ruleData);
      setEditingRule(null);
      await fetchRules();
    } catch (err) { alert(err?.message || 'Lỗi lưu rule'); }
  };

  const actionColors = { ADD: 'bg-green-100 text-green-700', DELETE: 'bg-red-100 text-red-700', UPDATE: 'bg-blue-100 text-blue-700', FLUSH: 'bg-yellow-100 text-yellow-700' };
  const actionLabels = { ADD: 'Thêm', DELETE: 'Xóa', UPDATE: 'Sửa', FLUSH: 'Flush' };

  if (loading) return <Loading size="lg" text="Đang tải firewall rules..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Quản lý Firewall Rules</h1>

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === t.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'rules' && (
        <>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800">{editingRule ? 'Chỉnh sửa Rule' : 'Thêm Rule mới'}</h2>
              {editingRule && <button onClick={() => setEditingRule(null)} className="text-sm text-gray-500 hover:text-red-500">Hủy</button>}
            </div>
            <RuleForm onSave={handleSaveRule} initialData={editingRule} />
          </div>
          <RuleList rules={rules} onEdit={handleSelectRule} onDelete={deleteRule} onToggle={toggleRule} onRefresh={fetchRules} />
        </>
      )}

      {tab === 'live' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm font-mono">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Chain</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">pkts</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">target</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">prot</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">source</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">destination</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {liveRules.map((chain) =>
                  chain.rules.map((r) => (
                    <tr key={`${chain.name}-${r.num}`} className="hover:bg-gray-50">
                      <td className="px-4 py-2 whitespace-nowrap font-semibold text-gray-700">{chain.name}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-gray-500">{r.pkts}</td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <span className={`font-bold ${r.target==='DROP'?'text-red-600':r.target==='REJECT'?'text-yellow-600':'text-green-600'}`}>{r.target}</span>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-gray-600">{r.prot}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-gray-500">{r.source || '0.0.0.0/0'}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-gray-500">{r.destination || '0.0.0.0/0'} {r.extra ? `(${r.extra.trim()})` : ''}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Thời gian</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Người dùng</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Hành động</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((h) => (
                  <tr key={h.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500">{new Date(h.changed_at).toLocaleString('vi-VN')}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-gray-800">{h.username}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${actionColors[h.action_type] || 'bg-gray-100 text-gray-600'}`}>
                        {actionLabels[h.action_type] || h.action_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                      {h.action_type === 'FLUSH' ? 'Flush toàn bộ rules' :
                       h.action_type === 'ADD' ? `${h.rule_details?.chain || '-'}/${h.rule_details?.protocol || '-'} port=${h.rule_details?.port || '-'} → ${h.rule_details?.action || '-'}` :
                       h.action_type === 'DELETE' ? `#${h.rule_details?.id} ${h.rule_details?.chain || '-'}/${h.rule_details?.protocol || '-'} port=${h.rule_details?.port || '-'}` :
                       `${h.rule_details?.port ? 'port='+h.rule_details.port : ''} ${h.rule_details?.action ? '→ '+h.rule_details.action : ''}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default RulesPage;
