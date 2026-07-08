/**
 * @description Trang đăng nhập và đăng ký của Firewall Monitor.
 * Hỗ trợ cả hai chế độ: đăng nhập vào hệ thống và đăng ký tài khoản mới.
 * Tự động chuyển hướng đến dashboard nếu người dùng đã xác thực.
 * Giao diện thiết kế dạng form tập trung với nền gradient tối.
 * @module LoginPage
 */

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { authRegister } from '../services/authService';
import Loading from '../components/common/Loading';
import { useState } from 'react';

/**
 * @description Component trang đăng nhập/đăng ký.
 * Quản lý form state cho cả hai chế độ, xử lý validation và gọi API xác thực.
 * @returns {JSX.Element|null} Form đăng nhập hoặc null nếu đã xác thực
 */
const LoginPage = () => {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (isAuthenticated) {
    navigate('/dashboard', { replace: true });
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (isRegister && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }
    setIsLoading(true);
    try {
      if (isRegister) {
        await authRegister({ username, password, role: 'admin', masterPassword });
        setSuccess('Đăng ký thành công! Đang đăng nhập...');
        setTimeout(async () => {
          await login(username, password);
          navigate('/dashboard', { replace: true });
        }, 800);
      } else {
        await login(username, password);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || (isRegister ? 'Đăng ký thất bại' : 'Đăng nhập thất bại'));
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass = "w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent transition-all";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-500/20 shadow-lg mb-4">
            <svg className="w-8 h-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Firewall Monitor</h1>
          <p className="text-slate-400 text-sm mt-2">Hệ thống giám sát tường lửa</p>
        </div>

        <div className="bg-white/5 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 p-8">
          <h2 className="text-lg font-semibold text-white text-center mb-6">
            {isRegister ? 'Đăng ký tài khoản' : 'Đăng nhập'}
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-lg text-sm flex items-center gap-2">
              <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-lg text-sm">{success}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Tên đăng nhập</label>
              <input type="text" required value={username} onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập" className={inputClass} autoComplete="username" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Mật khẩu</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••" className={inputClass} autoComplete={isRegister ? 'new-password' : 'current-password'} />
            </div>
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Xác nhận mật khẩu</label>
                <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••" className={inputClass} autoComplete="new-password" />
              </div>
            )}
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Mật khẩu hệ thống</label>
                <input type="password" required value={masterPassword} onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="Mật khẩu cài đặt máy" className={inputClass} />
              </div>
            )}
            <button type="submit" disabled={isLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-600/25">
              {isLoading ? <Loading size="sm" /> : (isRegister ? 'Đăng ký' : 'Đăng nhập')}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-slate-400 mt-4">
          {isRegister ? (
            <>Đã có tài khoản? <button onClick={() => { setIsRegister(false); setError(''); setSuccess(''); }} className="text-blue-400 hover:text-blue-300 font-medium transition-colors">Đăng nhập</button></>
          ) : (
            <>Chưa có tài khoản? <button onClick={() => { setIsRegister(true); setError(''); setSuccess(''); }} className="text-blue-400 hover:text-blue-300 font-medium transition-colors">Đăng ký ngay</button></>
          )}
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
