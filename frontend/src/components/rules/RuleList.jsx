/**
 * @description Component hiển thị danh sách Firewall Rules dưới dạng bảng.
 * Hỗ trợ tìm kiếm, lọc, sửa, xóa và bật/tắt rules. Hiển thị badge màu
 * cho action và trạng thái hoạt động. Các nút thao tác ẩn/hiện khi hover.
 * @module RuleList
 */

import { useState } from 'react';

/**
 * @description Component bảng danh sách rules với tìm kiếm và các thao tác CRUD.
 * @param {Object} props - Thuộc tính của component
 * @param {Array} props.rules - Danh sách rules cần hiển thị
 * @param {function} props.onEdit - Callback khi người dùng chọn sửa rule (nhận rule object)
 * @param {function} props.onDelete - Callback khi người dùng xóa rule (nhận id)
 * @param {function} props.onToggle - Callback khi người dùng bật/tắt rule (nhận id, isActive)
 * @param {function} [props.onRefresh] - Callback để tải lại danh sách sau thao tác
 * @returns {JSX.Element} Bảng danh sách rules
 */
const RuleList = ({ rules, onEdit, onDelete, onToggle, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredRules = rules.filter(
    (rule) =>
      rule.source_ip?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rule.action?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rule.protocol?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rule.chain?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = async (id) => {
    if (window.confirm('Bạn có chắc muốn xóa rule này?')) {
      await onDelete(id);
      onRefresh && onRefresh();
    }
  };

  const getActionBadgeColor = (action) => {
    const colors = {
      ACCEPT: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      DROP: 'bg-rose-100 text-rose-700 border-rose-200',
      REJECT: 'bg-amber-100 text-amber-700 border-amber-200',
    };
    return colors[action?.toUpperCase()] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const fmtTime = (ts) => {
    if (!ts) return '-';
    const d = new Date(ts);
    return d.toLocaleString('vi-VN', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit' });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-50 text-blue-700">
            {filteredRules.length} rules
          </span>
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="text" placeholder="Tìm kiếm..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white" />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Chain</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Source</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Proto</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Port</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Action</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Created</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Updated</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredRules.length === 0 ? (
              <tr><td colSpan="9" className="px-6 py-12 text-center text-gray-500">Chưa có rule nào</td></tr>
            ) : (
              filteredRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-blue-50/50 transition-colors group">
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-800">{rule.chain}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 font-mono">{rule.source_ip || '0.0.0.0/0'}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 uppercase">{rule.protocol}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">{rule.port || '-'}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getActionBadgeColor(rule.action)}`}>{rule.action}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${rule.is_active ? 'text-emerald-600' : 'text-gray-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${rule.is_active ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'}`} />
                      {rule.is_active ? 'Hoạt động' : 'Tắt'}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500 font-mono">{fmtTime(rule.created_at)}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500 font-mono">{fmtTime(rule.updated_at)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => onEdit(rule)} className="px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md">Sửa</button>
                      <button onClick={() => onToggle(rule.id, !rule.is_active)} className={`px-3 py-1.5 text-xs font-medium rounded-md ${rule.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}>
                        {rule.is_active ? 'Tắt' : 'Bật'}
                      </button>
                      <button onClick={() => handleDelete(rule.id)} className="px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-md">Xóa</button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RuleList;
