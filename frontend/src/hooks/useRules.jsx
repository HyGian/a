/**
 * @description Hook quản lý danh sách firewall rules.
 * Cung cấp các thao tác CRUD (thêm, sửa, xóa, bật/tắt) rules và tự động tải dữ liệu khi mount.
 * @module useRules
 */

import { useState, useEffect } from 'react';
import { listRules, createRule, updateRule, deleteRule as apiDeleteRule, toggleRuleStatus } from '../services/ruleService';

/**
 * @description Hook quản lý trạng thái và thao tác với firewall rules.
 * Tự động fetch danh sách rules khi component được mount.
 * @returns {Object} Trạng thái và các phương thức thao tác với rules
 * @returns {Array} .rules - Danh sách rules hiện tại
 * @returns {boolean} .loading - Trạng thái đang tải dữ liệu
 * @returns {function} .fetchRules - Hàm tải lại danh sách rules từ API
 * @returns {function} .addRule - Hàm thêm rule mới (ruleData) => Promise<rule>
 * @returns {function} .editRule - Hàm cập nhật rule (id, ruleData) => Promise
 * @returns {function} .deleteRule - Hàm xóa rule (id) => Promise
 * @returns {function} .toggleRule - Hàm bật/tắt rule (id, isActive) => Promise
 */
export default function useRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRules = async () => {
    setLoading(true);
    try {
      const data = await listRules();
      setRules(data);
    } catch (error) {
      console.error('Lỗi tải rules:', error);
    } finally {
      setLoading(false);
    }
  };

  const addRule = async (ruleData) => {
    const newRule = await createRule(ruleData);
    setRules((prev) => [...prev, newRule]);
    return newRule;
  };

  const editRule = async (id, ruleData) => {
    await updateRule(id, ruleData);
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...ruleData } : r)));
  };

  const deleteRule = async (id) => {
    await apiDeleteRule(id);
    setRules((prev) => prev.filter((rule) => rule.id !== id));
  };

  const toggleRule = async (id, isActive) => {
    await toggleRuleStatus(id, isActive);
    setRules((prev) => prev.map((rule) => (rule.id === id ? { ...rule, is_active: isActive } : rule)));
  };

  useEffect(() => {
    fetchRules();
  }, []);

  return { rules, loading, fetchRules, addRule, editRule, deleteRule, toggleRule };
}
