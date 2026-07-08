/**
 * @description Context quản lý thông báo toast cho ứng dụng Firewall Monitor.
 * Cung cấp cơ chế hiển thị và quản lý các thông báo dạng popup (toast) với
 * các loại: alert, success, error, info. Hỗ trợ tự động xóa sau thời gian chỉ định.
 * @module ToastContext
 */

import { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastContext = createContext(null);

let toastId = 0;

/**
 * @description Provider quản lý trạng thái và vòng đời của toast notifications.
 * Giới hạn tối đa 5 toast hiển thị cùng lúc, mỗi toast tự động biến mất sau duration.
 * @param {Object} props - Thuộc tính của component
 * @param {React.ReactNode} props.children - Các component con được bao bọc bởi ToastProvider
 * @returns {JSX.Element} Context Provider với các phương thức quản lý toast
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [alertInfo, setAlertInfo] = useState({ count: 0, lastSeen: null });

  const clearAlert = useCallback(() => {
    setAlertInfo({ count: 0, lastSeen: null });
  }, []);
  const timersRef = useRef({});

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
  }, []);

  const addToast = useCallback((message, type = 'alert', duration = 6000) => {
    const id = ++toastId;
    setToasts(prev => [...prev.slice(-4), { id, message, type, duration }]);
    timersRef.current[id] = setTimeout(() => removeToast(id), duration);
    return id;
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast, toasts, alertInfo, setAlertInfo, clearAlert }}>
      {children}
    </ToastContext.Provider>
  );
}

/**
 * @description Hook truy xuất ToastContext để sử dụng các chức năng thông báo.
 * @throws {Error} Nếu sử dụng ngoài ToastProvider
 * @returns {Object} Đối tượng chứa addToast, removeToast, toasts, alertInfo, setAlertInfo, clearAlert
 */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
