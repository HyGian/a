/**
 * @description Component Header của ứng dụng Firewall Monitor.
 * Hiển thị logo, tên ứng dụng, dropdown thông báo (alerts), menu người dùng
 * với chức năng đổi mật khẩu và đăng xuất. Cố định ở đầu trang (sticky).
 * @module Header
 */

import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../contexts/ToastContext';
import useNotifications from '../../hooks/useNotifications';
import { authChangePassword } from '../../services/authService';
import { api } from '../../services/api';
import { useState, useEffect, useRef } from 'react';

/**
 * @description Hàm tiện ích tính thời gian tương đối từ một mốc thời gian.
 * Trả về chuỗi tiếng Việt mô tả khoảng thời gian đã trôi qua.
 * @param {string} dateStr - Chuỗi thời gian ISO
 * @returns {string} Chuỗi mô tả thời gian tương đối (vd: "5 phút trước")
 */
const timeAgo = (dateStr) => {
  const sec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (sec < 60) return 'Vừa xong';
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`;
  return `${Math.floor(sec / 86400)} ngày trước`;
};

/**
 * @description Component Header với bell notification, user dropdown và modal đổi mật khẩu.
 * Quản lý state cho alert dropdown, user menu, change password modal và form validation.
 * @returns {JSX.Element} Header component
 */
const Header = () => {
  const { user, logout } = useAuth();
  const { alertInfo, clearAlert, addToast } = useToast();
  const { requestPermission } = useNotifications();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showAlertDropdown, setShowAlertDropdown] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('');
  const [loading, setLoading] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [shake, setShake] = useState(false);
  const [alertList, setAlertList] = useState([]);
  const [alertTotal, setAlertTotal] = useState(0);
  const [alertLoading, setAlertLoading] = useState(false);
  const dropdownRef = useRef(null);
  const alertRef = useRef(null);

  useEffect(() => {
    if (msgType === 'error') { setShake(true); const t = setTimeout(() => setShake(false), 500); return () => clearTimeout(t); }
  }, [msg, msgType]);

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowDropdown(false);
      if (alertRef.current && !alertRef.current.contains(e.target)) setShowAlertDropdown(false);
    };
    if (showDropdown || showAlertDropdown) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showDropdown, showAlertDropdown]);

  const fetchAlerts = async () => {
    setAlertLoading(true);
    try {
      const { data } = await api.get('/alert/latest');
      setAlertList(data.recent || []);
      setAlertTotal(data.total24h || 0);
    } catch (_) {
      setAlertList([]);
    } finally {
      setAlertLoading(false);
    }
  };

  const toggleAlertDropdown = () => {
    if (!showAlertDropdown) {
      fetchAlerts();
      clearAlert();
    }
    setShowAlertDropdown(!showAlertDropdown);
  };

  const handleLogout = () => { setShowDropdown(false); logout(); };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setMsg(''); setMsgType('');
    if (newPw !== confirmPw) { setMsg('Mật khẩu xác nhận không khớp'); setMsgType('error'); return; }
    if (newPw.length < 4) { setMsg('Mật khẩu mới phải ít nhất 4 ký tự'); setMsgType('error'); return; }
    if (oldPw === newPw) { setMsg('Mật khẩu mới không được trùng mật khẩu cũ'); setMsgType('error'); return; }
    setLoading(true);
    try {
      await authChangePassword(oldPw, newPw);
      setMsg('Đổi mật khẩu thành công!');
      setMsgType('success');
      setTimeout(() => { setShowModal(false); setOldPw(''); setNewPw(''); setConfirmPw(''); setMsg(''); setMsgType(''); }, 1200);
    } catch (err) {
      setMsg(err?.response?.data?.message || 'Lỗi đổi mật khẩu');
      setMsgType('error');
    } finally { setLoading(false); }
  };

  const openModal = () => { setShowDropdown(false); setShowModal(true); };

  const inputClass = "w-full pl-10 pr-10 py-2.5 border border-gray-200 bg-gray-50/50 rounded-lg text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-transparent hover:border-gray-300";

  return (
    <>
      <header className="h-16 bg-white border-b border-gray-200 sticky top-0 z-30 flex items-center px-6">
        <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-sm">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <span className="text-lg font-bold text-gray-900">Firewall Monitor</span>
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <div className="relative" ref={alertRef}>
            <button onClick={toggleAlertDropdown} className="relative p-2 rounded-xl hover:bg-gray-50 transition-colors" title="Thông báo">
              <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {alertInfo.count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-rose-500 text-white text-[10px] font-bold rounded-full px-1 animate-[pulse_2s_ease-in-out_infinite]">
                  {alertInfo.count > 99 ? '99+' : alertInfo.count}
                </span>
              )}
            </button>

            {showAlertDropdown && (
              <div className="absolute right-0 mt-2 w-96 bg-white rounded-xl shadow-lg border border-gray-100 animate-[fadeIn_0.15s_ease-out] z-40 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <h3 className="text-sm font-semibold text-gray-800">Thông báo</h3>
                  <span className="text-xs text-gray-400">{alertTotal} cảnh báo 24h qua</span>
                </div>

                <div className="max-h-72 overflow-y-auto">
                  {alertLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <svg className="animate-spin w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                    </div>
                  ) : alertList.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                      <svg className="w-10 h-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm">Không có cảnh báo mới</p>
                    </div>
                  ) : (
                    alertList.map((a) => (
                      <div key={a.id} className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-50 cursor-pointer">
                        <div className="shrink-0 mt-0.5">
                          <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center">
                            <svg className="w-4 h-4 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{a.attack_type}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {a.source_ip} → {a.dest_ip}:{a.port}
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{timeAgo(a.last_seen)}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <Link
                  to="/logs"
                  onClick={() => setShowAlertDropdown(false)}
                  className="block text-center px-4 py-2.5 text-sm font-medium text-blue-600 hover:bg-blue-50 border-t border-gray-100 transition-colors"
                >
                  Xem tất cả &rarr;
                </Link>
                {'Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied' && (
                  <button
                    onClick={() => { requestPermission(); setShowAlertDropdown(false); }}
                    className="block w-full text-center px-4 py-2.5 text-sm font-medium text-green-600 hover:bg-green-50 border-t border-gray-100 transition-colors"
                  >
                    B\u1EADt th\u00F4ng b\u00E1o desktop
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="relative" ref={dropdownRef}>
          <button onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-200">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center shadow-sm">
              <span className="text-xs font-bold text-blue-700">{user?.username?.[0]?.toUpperCase() || 'U'}</span>
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-sm font-semibold text-gray-800 leading-tight">{user?.username || 'User'}</p>
              <p className="text-xs text-gray-400 leading-tight">{user?.role === 'admin' ? 'Quản trị viên' : 'Giám sát'}</p>
            </div>
            <svg className={`w-4 h-4 text-gray-400 transition-transform ${showDropdown ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 animate-[fadeIn_0.15s_ease-out] z-40">
              <div className="px-4 py-2.5 border-b border-gray-50 sm:hidden">
                <p className="text-sm font-semibold text-gray-800">{user?.username}</p>
                <p className="text-xs text-gray-400">{user?.role === 'admin' ? 'Quản trị viên' : 'Giám sát'}</p>
              </div>
              <button onClick={openModal}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
                Đổi mật khẩu
              </button>
              <button onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-colors">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </header>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)' }} onClick={() => setShowModal(false)}>
          <div className={`bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-[fadeIn_0.2s_ease-out] ${shake ? 'animate-[shake_0.4s_ease-in-out]' : ''}`} onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Đổi mật khẩu</h2>
                  <p className="text-blue-100 text-xs">Cập nhật mật khẩu tài khoản của bạn</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Mật khẩu hiện tại</label>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" /></svg>
                  <input type={showOld ? 'text' : 'password'} required value={oldPw} onChange={(e) => setOldPw(e.target.value)} placeholder="••••••••" className={inputClass} autoComplete="current-password" />
                  <button type="button" onClick={() => setShowOld(!showOld)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={showOld ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} /></svg>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Mật khẩu mới</label>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
                  <input type={showNew ? 'text' : 'password'} required value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="Ít nhất 4 ký tự" className={inputClass} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={showNew ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} /></svg>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Xác nhận mật khẩu mới</label>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <input type="password" required value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Nhập lại mật khẩu mới" className={inputClass} autoComplete="new-password" />
                </div>
              </div>
              {msg && (
                <div className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium animate-[fadeIn_0.3s_ease-out] ${msgType === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                  {msgType === 'success'
                    ? <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    : <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>}
                  {msg}
                </div>
              )}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-all duration-200">Hủy</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 shadow-lg shadow-blue-600/25 hover:shadow-blue-600/40 disabled:opacity-60 disabled:cursor-not-allowed">
                  {loading ? (
                    <span className="inline-flex items-center gap-1.5">
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    </span>
                  ) : 'Đổi mật khẩu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-4px)} 75%{transform:translateX(4px)} }
      `}</style>
    </>
  );
};

export default Header;
