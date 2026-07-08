/**
 * @description Module chứa các hằng số cấu hình cho ứng dụng Firewall Monitor.
 * Tập trung các giá trị cấu hình môi trường và các hằng số dùng chung.
 * @module constants
 */

/**
 * @description URL gốc của API backend. Ưu tiên biến môi trường VITE_API_URL,
 * mặc định là http://localhost:5000/api nếu không được cấu hình.
 * @constant {string}
 */
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
