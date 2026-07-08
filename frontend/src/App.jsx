import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import useNotifications from './hooks/useNotifications';
import { ToastProvider } from './contexts/ToastContext';
import ToastContainer from './components/common/ToastContainer';
import Header from './components/common/Header';
import Sidebar from './components/common/Sidebar';
import Footer from './components/common/Footer';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import RulesPage from './pages/RulesPage';
import LogsPage from './pages/LogsPage';
import MonitorPage from './pages/MonitorPage';
import GrafanaPage from './pages/GrafanaPage';
import NotFoundPage from './pages/NotFoundPage';

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-4">Đang tải...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const Layout = ({ children }) => {
  useNotifications();
  return (
    <div className="min-h-screen bg-gray-100">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 min-w-0">{children}</main>
      </div>
      <Footer />
    </div>
  );
};

const GrafanaLayout = ({ children }) => (
  <div className="min-h-screen bg-gray-100">
    <Header />
    <div className="flex">
      <Sidebar />
      <main className="flex-1 p-6 min-w-0">{children}</main>
    </div>
    <Footer />
  </div>
);

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<PrivateRoute><Layout><DashboardPage /></Layout></PrivateRoute>} />
        <Route path="/rules" element={<PrivateRoute><Layout><RulesPage /></Layout></PrivateRoute>} />
        <Route path="/logs" element={<PrivateRoute><Layout><LogsPage /></Layout></PrivateRoute>} />
        <Route path="/monitor" element={<PrivateRoute><Layout><MonitorPage /></Layout></PrivateRoute>} />
        <Route path="/grafana-view" element={<GrafanaLayout><GrafanaPage /></GrafanaLayout>} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <ToastContainer />
    </ToastProvider>
  );
}
