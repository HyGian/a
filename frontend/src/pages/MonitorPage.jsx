/**
 * @description Trang giám sát thời gian thực (Live Monitor).
 * Nhúng iframe hiển thị logs từ Loki + Promtail, tự động refresh mỗi 10 giây.
 * Dữ liệu bao gồm syslog và Docker container logs.
 * @module MonitorPage
 */

import { useState } from 'react';

/**
 * @description Component trang giám sát, hiển thị live logs qua iframe.
 * Sử dụng timestamp key để kích hoạt reload iframe khi người dùng nhấn "Tải lại".
 * @returns {JSX.Element} Trang giám sát với iframe live logs
 */
const MonitorPage = () => {
  const [ts, setTs] = useState(Date.now());

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Giám sát</h1>
          <p className="text-gray-500 text-sm mt-1">Live logs từ syslog + Docker containers (auto-refresh 10s)</p>
        </div>
        <button onClick={() => setTs(Date.now())}
          className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
          ↻ Tải lại
        </button>
      </div>
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <iframe
          key={ts}
          src={`/api/monitor/view?t=${ts}`}
          title="Live Logs Monitor"
          className="w-full"
          style={{ height: '750px', border: 'none' }}
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
      <p className="text-xs text-gray-400 text-center">
        Dữ liệu từ Loki + Promtail. Tự động refresh mỗi 10 giây.
      </p>
    </div>
  );
};

export default MonitorPage;
