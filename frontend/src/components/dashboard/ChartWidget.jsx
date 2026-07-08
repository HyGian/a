

import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler);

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
