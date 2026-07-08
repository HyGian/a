/**
 * @description Trang nhúng Grafana Dashboard.
 * Cho phép chọn giữa các dashboard Grafana được cấu hình sẵn và hiển thị
 * qua iframe ở chế độ kiosk, tự động refresh mỗi 10 giây.
 * @module GrafanaPage
 */

import { useState } from 'react';

/**
 * @description Danh sách các dashboard Grafana có sẵn để lựa chọn.
 * @constant {Array<{uid: string, title: string, desc: string}>}
 */
const DASHBOARDS = [
  { uid: 'fw-live', title: 'Live Logs', desc: 'Syslog + Docker container logs' },
  { uid: 'a1b2c3d4', title: 'Live', desc: 'Real-time log stream' },
];

/**
 * @description Component trang Grafana, quản lý lựa chọn dashboard và nhúng iframe.
 * Chuyển đổi giữa các dashboard và hỗ trợ reload thủ công.
 * @returns {JSX.Element} Trang Grafana với iframe dashboard
 */
const GrafanaPage = () => {
  const [selected, setSelected] = useState(DASHBOARDS[0]);
  const [ts, setTs] = useState(Date.now());

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Grafana</h1>
          <p className="text-gray-500 text-sm mt-1">Dashboard logs từ Loki</p>
        </div>
        <button onClick={() => setTs(Date.now())}
          className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
          Tải lại
        </button>
      </div>

      <div className="flex gap-2">
        {DASHBOARDS.map((d) => (
          <button
            key={d.uid}
            onClick={() => { setSelected(d); setTs(Date.now()); }}
            className={`px-4 py-2 text-sm rounded-lg transition-colors ${
              selected.uid === d.uid
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {d.title}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <iframe
          key={`${selected.uid}-${ts}`}
          src={`/grafana/d/${selected.uid}/${selected.title.toLowerCase().replace(/\s+/g, '-')}?orgId=1&refresh=10s&kiosk&t=${ts}`}
          title={selected.title}
          className="w-full"
          style={{ height: '750px', border: 'none' }}
        />
      </div>
      <p className="text-xs text-gray-400 text-center">
        {selected.desc} · Dữ liệu từ Loki + Promtail · Refresh 10s · Kiosk mode
        {' · '}
        <a href="/grafana" target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">
          Mở Grafana
        </a>
      </p>
    </div>
  );
};

export default GrafanaPage;
