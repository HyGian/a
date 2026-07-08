/**
 * @description Module dịch vụ quản lý firewall rules.
 * Cung cấp các hàm gọi API CRUD cho rules và lấy rules trực tiếp từ iptables.
 * @module ruleService
 */

import { api } from './api';

/**
 * @description Lấy danh sách tất cả firewall rules từ database.
 * @returns {Promise<Array>} Danh sách rules
 */
export const listRules = async () => {
  const { data } = await api.get('/rules');
  return data;
};

/**
 * @description Tạo một firewall rule mới.
 * @param {Object} ruleData - Dữ liệu rule cần tạo
 * @param {string} ruleData.chain - Chain iptables (INPUT/OUTPUT/FORWARD)
 * @param {string} ruleData.source_ip - IP nguồn
 * @param {string} ruleData.dest_ip - IP đích
 * @param {string} ruleData.protocol - Giao thức (tcp/udp/icmp)
 * @param {number} ruleData.port - Cổng
 * @param {string} ruleData.action - Hành động (ACCEPT/DROP/REJECT)
 * @param {string} ruleData.description - Mô tả
 * @returns {Promise<Object>} Rule vừa được tạo
 */
export const createRule = async (ruleData) => {
  const { data } = await api.post('/rules', ruleData);
  return data;
};

/**
 * @description Cập nhật thông tin một firewall rule.
 * @param {number} id - ID của rule cần cập nhật
 * @param {Object} ruleData - Dữ liệu cập nhật
 * @returns {Promise<Object>} Rule sau khi cập nhật
 */
export const updateRule = async (id, ruleData) => {
  const { data } = await api.put(`/rules/${id}`, ruleData);
  return data;
};

/**
 * @description Xóa một firewall rule khỏi hệ thống.
 * @param {number} id - ID của rule cần xóa
 * @returns {Promise<void>}
 */
export const deleteRule = async (id) => {
  await api.delete(`/rules/${id}`);
};

/**
 * @description Bật hoặc tắt trạng thái kích hoạt của một rule.
 * @param {number} id - ID của rule
 * @param {boolean} status - Trạng thái kích hoạt (true: bật, false: tắt)
 * @returns {Promise<Object>} Rule sau khi cập nhật trạng thái
 */
export const toggleRuleStatus = async (id, status) => {
  const { data } = await api.patch(`/rules/${id}/status`, { is_active: status });
  return data;
};

/**
 * @description Lấy danh sách rules đang hoạt động trực tiếp từ iptables trên máy chủ.
 * @returns {Promise<Array>} Danh sách chain và rules từ iptables
 */
export const getLiveRules = async () => {
  const { data } = await api.get('/rules/iptables');
  return data;
};

export const getHistory = async (limit = 50) => {
  const { data } = await api.get(`/rules/history?limit=${limit}`);
  return data;
};
