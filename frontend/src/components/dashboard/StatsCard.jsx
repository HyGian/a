/**
 * @description Component thẻ thống kê (Stats Card) dùng trong Dashboard.
 * Hiển thị một chỉ số đơn lẻ với tiêu đề, giá trị, icon và xu hướng thay đổi.
 * Hỗ trợ 5 màu sắc: blue, green, yellow, red, purple.
 * @module StatsCard
 */

/**
 * @description Component hiển thị thẻ thống kê với icon, giá trị và xu hướng.
 * @param {Object} props - Thuộc tính của component
 * @param {string} props.title - Tiêu đề của thẻ
 * @param {number|string} props.value - Giá trị hiển thị
 * @param {JSX.Element} props.icon - Icon SVG hiển thị trong thẻ
 * @param {number} [props.trend] - Phần trăm xu hướng thay đổi (dương: tăng, âm: giảm)
 * @param {'blue'|'green'|'yellow'|'red'|'purple'} [props.color='blue'] - Màu sắc chủ đạo
 * @returns {JSX.Element} Stats card component
 */
const StatsCard = ({ title, value, icon, trend, color = 'blue' }) => {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    yellow: 'bg-yellow-50 text-yellow-600 border-yellow-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color] || colorClasses.blue}`}>
          <span className="text-2xl">{icon}</span>
        </div>
      </div>
      {trend !== undefined && (
        <div className="mt-4">
          <span className={`text-sm font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
          <span className="text-sm text-gray-500 ml-1">from last period</span>
        </div>
      )}
    </div>
  );
};

export default StatsCard;
