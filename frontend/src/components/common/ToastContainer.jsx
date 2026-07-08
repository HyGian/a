/**
 * @description Component container hiển thị danh sách toast notifications.
 * Nằm cố định ở góc dưới bên phải màn hình, hiển thị tối đa 5 toast
 * với animation slide-in. Hỗ trợ 4 loại: alert, success, error, info.
 * @module ToastContainer
 */

import { useRef } from 'react';
import { useToast } from '../../contexts/ToastContext';

/**
 * @description Map icon SVG cho từng loại toast notification.
 * @constant {Object<string, JSX.Element>}
 */
const icons = {
  alert: (
    <svg className="w-5 h-5 text-rose-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
    </svg>
  ),
  success: (
    <svg className="w-5 h-5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  error: (
    <svg className="w-5 h-5 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  info: (
    <svg className="w-5 h-5 text-blue-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
};

/**
 * @description Map màu nền cho từng loại toast notification.
 * @constant {Object<string, string>}
 */
const bgColors = {
  alert: 'bg-rose-50 border-rose-200',
  success: 'bg-emerald-50 border-emerald-200',
  error: 'bg-red-50 border-red-200',
  info: 'bg-blue-50 border-blue-200',
};

/**
 * @description Component hiển thị một toast đơn lẻ với icon, message và nút đóng.
 * @param {Object} props - Thuộc tính của component
 * @param {Object} props.toast - Dữ liệu toast
 * @param {number} props.toast.id - ID của toast
 * @param {string} props.toast.message - Nội dung thông báo
 * @param {'alert'|'success'|'error'|'info'} props.toast.type - Loại thông báo
 * @param {function} props.onRemove - Callback khi người dùng đóng toast
 * @returns {JSX.Element} Toast item
 */
function ToastItem({ toast, onRemove }) {
  const ref = useRef(null);

  return (
    <div
      ref={ref}
      className={`flex items-start gap-3 p-4 rounded-xl border shadow-lg animate-[slideIn_0.35s_ease-out] ${bgColors[toast.type] || bgColors.alert}`}
    >
      {icons[toast.type] || icons.alert}
      <p className="text-sm font-medium text-gray-800 flex-1 pr-2">{toast.message}</p>
      <button onClick={onRemove} className="shrink-0 p-0.5 rounded hover:bg-black/5 transition-colors">
        <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/**
 * @description Component container quản lý việc hiển thị tất cả toast notifications.
 * Render danh sách toast từ ToastContext với animation slide-in.
 * @returns {JSX.Element} Toast container cố định ở góc dưới phải
 */
export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem toast={t} onRemove={() => removeToast(t.id)} />
        </div>
      ))}
      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(100px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
