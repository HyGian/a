/**
 * @description Component Dashboard hiển thị tổng quan hệ thống Firewall Monitor.
 * Bao gồm các StatsCard (tổng rules, tấn công, cảnh báo, lịch sử) và
 * các ChartWidget (biểu đồ timeline tấn công và top IP nguồn tấn công).
 * @module Dashboard
 */

import StatsCard from './StatsCard';
import ChartWidget from './ChartWidget';

/**
 * @description Component tổng quan dashboard, tổng hợp và hiển thị dữ liệu thống kê.
 * Chuyển đổi dữ liệu thô từ props thành cấu trúc phù hợp cho biểu đồ Chart.js.
 * @param {Object} props - Thuộc tính của component
 * @param {Object} props.stats - Dữ liệu thống kê tổng quan (totalRules, totalAttacks, recentAlerts, totalHistory)
 * @param {Array} props.topIPs - Danh sách IP có số lượng tấn công cao nhất
 * @param {Array} props.trafficData - Dữ liệu lưu lượng mạng theo thời gian
 * @returns {JSX.Element} Dashboard view
 */
const Dashboard = ({ stats, topIPs, trafficData }) => {
  const trafficChartData = {
    labels: trafficData?.map((d) => new Date(d.first_seen || d.timestamp || Date.now()).toLocaleTimeString()) || [],
    datasets: [{
      label: 'Packets',
      data: trafficData?.map((d) => d.packet_count || 0) || [],
      borderColor: '#3b82f6',
      backgroundColor: 'rgba(59,130,246,0.15)',
      tension: 0.3,
      fill: true,
      pointRadius: 2,
      pointHoverRadius: 5,
      borderWidth: 2,
    }],
  };

  const attackChartData = {
    labels: topIPs?.map((ip) => ip.source_ip || 'Unknown') || [],
    datasets: [{
      label: 'Packets',
      data: topIPs?.map((ip) => ip.total_packets || 0) || [],
      backgroundColor: ['#ef4444', '#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899'],
      borderRadius: 4,
    }],
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Tổng quan</h1>
        <p className="text-gray-500 text-sm mt-1">Tổng quan hệ thống giám sát tường lửa</p>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Tổng Rules" value={stats.totalRules || 0} icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
          } color="blue" />
          <StatsCard title="Tổng Tấn Công" value={stats.totalAttacks || 0} icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          } color="red" />
          <StatsCard title="Cảnh báo gần đây" value={stats.recentAlerts || 0} icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
          } color="purple" />
          <StatsCard title="Lịch sử thay đổi" value={stats.totalHistory || 0} icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          } color="green" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartWidget type="line" title="Attack Log Timeline" data={trafficChartData}
          options={{ plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }} />
        <ChartWidget type="bar" title="Top Attack Sources" data={attackChartData}
          options={{ indexAxis: 'y', plugins: { legend: { display: false } } }} />
      </div>
    </div>
  );
};

export default Dashboard;
