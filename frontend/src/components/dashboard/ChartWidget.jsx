/**
 * @description Component biểu đồ (Chart Widget) dùng trong Dashboard.
 * Hỗ trợ 3 loại biểu đồ: Line (đường), Bar (cột), Doughnut (tròn).
 * Sử dụng Chart.js và react-chartjs-2 để render.
 * @module ChartWidget
 */

import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler);

/**
 * @description Component biểu đồ linh hoạt hỗ trợ line, bar và doughnut charts.
 * Tự động chọn loại biểu đồ dựa trên prop type, có dữ liệu mặc định nếu không được cung cấp.
 * @param {Object} props - Thuộc tính của component
 * @param {'line'|'bar'|'doughnut'} [props.type='line'] - Loại biểu đồ
 * @param {string} [props.title] - Tiêu đề biểu đồ
 * @param {Object} [props.data] - Dữ liệu biểu đồ theo chuẩn Chart.js datasets
 * @param {Object} [props.options={}] - Tùy chọn cấu hình Chart.js bổ sung
 * @returns {JSX.Element} Chart widget
 */
const ChartWidget = ({ type = 'line', title, data, options = {} }) => {
  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
      },
    },
    ...options,
  };

  const defaultData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [
      {
        label: 'Data',
        data: [12, 19, 3, 5, 2, 3, 10],
        fill: type === 'line',
      },
    ],
  };

  const ChartComponent = type === 'line' ? Line : type === 'bar' ? Bar : type === 'doughnut' ? Doughnut : Line;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      {title && <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>}
      <div className="h-64">
        <ChartComponent options={defaultOptions} data={data || defaultData} />
      </div>
    </div>
  );
};

export default ChartWidget;
