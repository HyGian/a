/**
 * @description Module dịch vụ cung cấp dữ liệu cho trang Dashboard.
 * Tổng hợp dữ liệu từ nhiều API endpoint: tổng quan, thống kê, IP tấn công hàng đầu,
 * và dữ liệu lưu lượng mạng.
 * @module dashboardService
 */

import { api } from './api';

/**
 * @description Đối tượng dịch vụ dashboard, chứa các phương thức lấy dữ liệu tổng quan.
 * @namespace dashboardService
 */
export const dashboardService = {
  /**
   * @description Lấy dữ liệu tổng quan hệ thống (rules, attacks, alerts, history).
   * @returns {Promise<Object>} Dữ liệu tổng quan dashboard
   */
  getSummary: async () => {
    const { data } = await api.get('/dashboard/summary');
    return data;
  },
  /**
   * @description Lấy thống kê chi tiết về các cuộc tấn công.
   * @returns {Promise<Object>} Dữ liệu thống kê tấn công
   */
  getStats: async () => {
    const { data } = await api.get('/logs/stats');
    return data;
  },
  /**
   * @description Lấy danh sách các IP có số lượng tấn công cao nhất.
   * @param {number} [limit=10] - Số lượng IP tối đa trả về
   * @returns {Promise<Array>} Danh sách IP tấn công hàng đầu
   */
  getTopAttackIPs: async (limit = 10) => {
    const { data } = await api.get('/logs/top-ips', { params: { limit } });
    return data;
  },
  /**
   * @description Lấy dữ liệu lưu lượng mạng trong khoảng thời gian chỉ định.
   * @param {Object} [options] - Tùy chọn truy vấn
   * @param {number} [options.hours=24] - Số giờ dữ liệu cần lấy
   * @returns {Promise<Object>} Dữ liệu lưu lượng mạng
   */
  getTrafficData: async ({ hours = 24 } = {}) => {
    const { data } = await api.get('/logs/logs', { params: { limit: 100 } });
    return data;
  },
};
