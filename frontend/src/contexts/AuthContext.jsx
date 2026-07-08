/**
 * @description Context xác thực người dùng cho Firewall Monitor.
 * Cung cấp trạng thái đăng nhập, token, thông tin người dùng và các hàm login/logout
 * cho toàn bộ ứng dụng thông qua React Context API.
 * @module AuthContext
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { authLogin } from '../services/authService';

const AuthContext = createContext(null);

/**
 * @description Provider quản lý trạng thái xác thực của ứng dụng.
 * Khôi phục phiên đăng nhập từ localStorage khi khởi tạo component.
 * @param {Object} props - Thuộc tính của component
 * @param {React.ReactNode} props.children - Các component con được bao bọc bởi AuthProvider
 * @returns {JSX.Element} Context Provider với các giá trị xác thực
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    const result = await authLogin(username, password);
    localStorage.setItem('token', result.token);
    localStorage.setItem('user', JSON.stringify(result.user));
    setToken(result.token);
    setUser(result.user);
    return result;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  const isAuthenticated = !!user && !!token;

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * @deprecated Sử dụng useAuth từ hooks/useAuth.jsx thay thế.
 * Hook truy xuất AuthContext từ bên trong cây component.
 * @returns {Object} Đối tượng chứa user, token, loading, isAuthenticated, login, logout
 */
export const useAuth = () => useContext(AuthContext);