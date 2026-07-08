/**
 * @description Module dịch vụ quản lý logs tấn công.
 * Cung cấp các hàm gọi API để truy xuất, thống kê và đồng bộ dữ liệu logs.
 * @module logService
 */

import { api } from './api';

/**
 * @description Đối tượng dịch vụ logs, chứa các phương thức thao tác với dữ liệu logs.
 * @namespace logService
 */
export const logService = {
  /**
   * @description Lấy danh sách logs với bộ lọc và phân trang.
   * @param {Object} [filters={}] - Tham số lọc
   * @param {string} [filters.level] - Mức độ log
   * @param {string} [filters.startDate] - Ngày bắt đầu
   * @param {string} [filters.endDate] - Ngày kết thúc
   * @param {string} [filters.keyword] - Từ khóa tìm kiếm
   * @param {number} [filters.page] - Số trang
   * @param {number} [filters.limit] - Số bản ghi mỗi trang
   * @returns {Promise<{logs: Array, pagination: Object}>} Danh sách logs và thông tin phân trang
   */
  getLogs: async (filters = {}) => {
    const { data } = await api.get('/logs/logs', { params: filters });
    const arr = Array.isArray(data) ? data : data.logs || [];
    return { logs: arr, pagination: data.pagination || {} };
  },
  /**
   * @description Lấy danh sách logs tấn công với các tham số tùy chọn.
   * @param {Object} [params={}] - Tham số truy vấn
   * @returns {Promise<Object>} Dữ liệu logs tấn công
   */
  listAttackLogs: async (params = {}) => {
    const { data } = await api.get('/logs/logs', { params });
    return data;
  },
  /**
   * @description Lấy thống kê về các cuộc tấn công.
   * @returns {Promise<Object>} Dữ liệu thống kê tấn công
   */
  getAttackStats: async () => {
    const { data } = await api.get('/logs/stats');
    return data;
  },
  /**
   * @description Lấy danh sách các IP có số lượng tấn công cao nhất.
   * @returns {Promise<Array>} Danh sách IP hàng đầu
   */
  getTopIPs: async () => {
    const { data } = await api.get('/logs/top-ips');
    return data;
  },
  /**
   * @description Kích hoạt đồng bộ logs từ nguồn dữ liệu bên ngoài.
   * @returns {Promise<Object>} Kết quả đồng bộ
   */
  syncLogs: async () => {
    const { data } = await api.post('/logs/sync');
    return data;
  },
};
