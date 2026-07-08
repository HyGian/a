/**
 * @description Module cấu hình và khởi tạo Axios instance cho giao tiếp API.
 * Tự động gắn JWT token vào header Authorization và xử lý lỗi 401
 * bằng cách chuyển hướng về trang đăng nhập.
 * @module api
 */

import axios from 'axios';
import { API_BASE_URL } from '../utils/constants';

/**
 * @description Axios instance được cấu hình sẵn với baseURL, interceptor cho Authorization và xử lý lỗi 401.
 * @type {import('axios').AxiosInstance}
 */
export const api = axios.create({ baseURL: API_BASE_URL });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
