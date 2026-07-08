/**
 * @description Trang tổng quan (Dashboard) của Firewall Monitor.
 * Hiển thị các chỉ số thống kê chính, biểu đồ tấn công và danh sách IP tấn công hàng đầu.
 * Tự động tải dữ liệu từ nhiều API endpoint khi component được mount.
 * @module DashboardPage
 */

import { useState, useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { useToast } from '../contexts/ToastContext';
import Dashboard from '../components/dashboard/Dashboard';
import Loading from '../components/common/Loading';

const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [topIPs, setTopIPs] = useState([]);
  const [trafficData, setTrafficData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { clearAlert } = useToast();

  useEffect(() => {
    clearAlert();
    localStorage.setItem('fw_last_seen', new Date().toISOString());
    const fetchData = async () => {
      try {
        const [summaryRes, ipsRes, logsRes] = await Promise.all([
          dashboardService.getSummary(),
          dashboardService.getTopAttackIPs(10),
          dashboardService.getTrafficData({ hours: 24 }),
        ]);
        setStats(summaryRes.logSummary || summaryRes);
        setTopIPs(ipsRes);
        setTrafficData(logsRes);
      } catch (err) {
        setError(err.message || 'Không thể tải dữ liệu');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <Loading size="lg" text="Đang tải dashboard..." />;
  if (error) return <div className="text-red-500 text-center py-12">{error}</div>;

  return (
    <Dashboard
      stats={stats}
      topIPs={topIPs}
      trafficData={trafficData}
    />
  );
};

export default DashboardPage;
