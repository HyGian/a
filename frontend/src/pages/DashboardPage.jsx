import { useState, useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { useToast } from '../contexts/ToastContext';
import Dashboard from '../components/dashboard/Dashboard';
import Loading from '../components/common/Loading';

const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [topIPs, setTopIPs] = useState([]);
  const [trafficData, setTrafficData] = useState([]);
  const [attackStats, setAttackStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { clearAlert } = useToast();

  useEffect(() => {
    clearAlert();
    localStorage.setItem('fw_last_seen', new Date().toISOString());
    const fetchData = async () => {
      try {
        const [summaryRes, ipsRes, logsRes, statsRes] = await Promise.all([
          dashboardService.getSummary(),
          dashboardService.getTopAttackIPs(10),
          dashboardService.getTrafficData({ hours: 24 }),
          dashboardService.getStats(),
        ]);
        setStats(summaryRes.logSummary || summaryRes);
        setTopIPs(ipsRes);
        setTrafficData(logsRes);
        setAttackStats(statsRes || []);
      } catch (err) {
        setError(err.message || 'Không thể tải dữ liệu');
      } finally { setLoading(false); }
    };
    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <Loading size="lg" text="Đang tải dashboard..." />;
  if (error) return <div className="text-red-500 text-center py-12">{error}</div>;

  return (
    <Dashboard
      summary={stats}
      topIPs={topIPs}
      traffic={trafficData}
      attackStats={attackStats}
    />
  );
};

export default DashboardPage;
