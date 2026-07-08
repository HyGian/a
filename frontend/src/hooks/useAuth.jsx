/**
 * @description Hook tùy chỉnh truy xuất trạng thái xác thực từ AuthContext.
 * Đây là điểm truy cập chính thức cho các component cần thông tin đăng nhập.
 * @module useAuth
 * @returns {Object} Đối tượng chứa user, token, loading, isAuthenticated, login, logout
 */

import { useAuth as useAuthContext } from '../contexts/AuthContext';

/**
 * @description Hook lấy thông tin xác thực người dùng hiện tại.
 * @returns {Object} Trạng thái xác thực và các phương thức login/logout
 * @returns {Object|null} .user - Thông tin người dùng hiện tại
 * @returns {string|null} .token - JWT token xác thực
 * @returns {boolean} .loading - Trạng thái đang khôi phục phiên
 * @returns {boolean} .isAuthenticated - Người dùng đã đăng nhập hay chưa
 * @returns {function} .login - Hàm đăng nhập (username, password) => Promise
 * @returns {function} .logout - Hàm đăng xuất
 */
export function useAuth() {
  return useAuthContext();
}
