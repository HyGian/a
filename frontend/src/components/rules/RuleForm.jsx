/**
 * @description Component form tạo và chỉnh sửa Firewall Rule.
 * Hỗ trợ cấu hình đầy đủ: chain, action, protocol, IP nguồn/đích, port, mô tả,
 * trạng thái kích hoạt. Tự động điền dữ liệu khi ở chế độ chỉnh sửa.
 * @module RuleForm
 */

import { useState, useEffect } from 'react';

/**
 * @description Component form nhập liệu cho firewall rule.
 * @param {Object} props - Thuộc tính của component
 * @param {function} props.onSave - Callback khi người dùng lưu rule (nhận ruleData object)
 * @param {Object|null} [props.initialData] - Dữ liệu rule ban đầu để chỉnh sửa (null nếu tạo mới)
 * @param {number} [props.initialData.id] - ID của rule đang chỉnh sửa
 * @returns {JSX.Element} Rule form component
 */
const RuleForm = ({ onSave, initialData }) => {
  const [formData, setFormData] = useState({
    chain: 'INPUT',
    source_ip: '0.0.0.0/0',
    dest_ip: '0.0.0.0/0',
    protocol: 'tcp',
    port: '',
    action: 'ACCEPT',
    position: 1,
    description: '',
    is_active: true,
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialData?.id) {
      setFormData({
        chain: initialData.chain || 'INPUT',
        source_ip: initialData.source_ip || '0.0.0.0/0',
        dest_ip: initialData.dest_ip || '0.0.0.0/0',
        protocol: initialData.protocol || 'tcp',
        port: initialData.port || '',
        action: initialData.action || 'ACCEPT',
        position: initialData.position || 1,
        description: initialData.description || '',
        is_active: initialData.is_active ?? true,
        id: initialData.id,
      });
    }
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSave({ ...formData, port: formData.port ? parseInt(formData.port) : null });
      if (!initialData?.id) {
        setFormData({
          chain: 'INPUT', source_ip: '0.0.0.0/0', dest_ip: '0.0.0.0/0',
          protocol: 'tcp', port: '', action: 'ACCEPT', position: 1,
          description: '', is_active: true,
        });
      }
    } catch (err) {
      setError(err?.message || 'Lỗi lưu rule');
    }
  };

  const inputClass = "mt-1 block w-full px-3 py-2.5 border border-gray-200 rounded-lg shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-sm flex items-center gap-2">
          <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Chain</label>
          <select name="chain" value={formData.chain} onChange={handleChange} className={inputClass}>
            <option value="INPUT">INPUT</option>
            <option value="OUTPUT">OUTPUT</option>
            <option value="FORWARD">FORWARD</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Action</label>
          <select name="action" value={formData.action} onChange={handleChange} className={inputClass}>
            <option value="ACCEPT">ACCEPT</option>
            <option value="DROP">DROP</option>
            <option value="REJECT">REJECT</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Protocol</label>
          <select name="protocol" value={formData.protocol} onChange={handleChange} className={inputClass}>
            <option value="tcp">TCP</option>
            <option value="udp">UDP</option>
            <option value="icmp">ICMP</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">IP nguồn</label>
          <input type="text" name="source_ip" value={formData.source_ip} onChange={handleChange} placeholder="0.0.0.0/0" className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">IP đích</label>
          <input type="text" name="dest_ip" value={formData.dest_ip} onChange={handleChange} placeholder="0.0.0.0/0" className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Port</label>
          <input type="number" name="port" value={formData.port} onChange={handleChange} placeholder="80, 443..." className={inputClass} min="1" max="65535" />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Mô tả</label>
        <textarea name="description" value={formData.description} onChange={handleChange} rows={2} className={inputClass} placeholder="Mô tả rule này..." />
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
        <label className="flex items-center gap-2 cursor-pointer">
          <div className="relative">
            <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleChange} className="sr-only peer" />
            <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:bg-blue-500 peer-focus:ring-2 peer-focus:ring-blue-300 transition-colors" />
            <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-4 transition-transform" />
          </div>
          <span className="text-sm text-gray-600">{formData.is_active ? 'Kích hoạt' : 'Đã tắt'}</span>
        </label>

        <button
          type="submit"
          className="inline-flex items-center px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all shadow-sm"
        >
          {initialData?.id ? 'Cập nhật Rule' : 'Thêm Rule'}
        </button>
      </div>
    </form>
  );
};

export default RuleForm;
