/**
 * @description Module dịch vụ xác thực cho Firewall Monitor.
 * Cung cấp các hàm gọi API đăng nhập, đăng ký và đổi mật khẩu.
 * @module authService
 */

import { api } from './api';

/**
 * @description Gửi yêu cầu đăng nhập đến server.
 * @param {string} username - Tên đăng nhập
 * @param {string} password - Mật khẩu
 * @returns {Promise<Object>} Kết quả chứa token và thông tin người dùng
 */
export const authLogin = async (username, password) => {
  const { data } = await api.post('/auth/login', { username, password });
  return data;
};

/**
 * @description Gửi yêu cầu đăng ký tài khoản mới.
 * @param {Object} userData - Dữ liệu đăng ký
 * @param {string} userData.username - Tên đăng nhập
 * @param {string} userData.password - Mật khẩu
 * @param {string} userData.role - Vai trò người dùng (admin/monitor)
 * @param {string} userData.masterPassword - Mật khẩu hệ thống
 * @returns {Promise<Object>} Kết quả đăng ký
 */
export const authRegister = async (userData) => {
  const { data } = await api.post('/auth/register', userData);
  return data;
};

/**
 * @description Gửi yêu cầu đổi mật khẩu cho người dùng hiện tại.
 * @param {string} oldPassword - Mật khẩu hiện tại
 * @param {string} newPassword - Mật khẩu mới
 * @returns {Promise<Object>} Kết quả đổi mật khẩu
 */
export const authChangePassword = async (oldPassword, newPassword) => {
  const { data } = await api.put('/auth/password', { oldPassword, newPassword });
  return data;
};
