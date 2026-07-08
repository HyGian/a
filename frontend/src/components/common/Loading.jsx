/**
 * @description Component Loading spinner dùng chung cho toàn ứng dụng.
 * Hiển thị vòng tròn xoay animated với text tùy chọn, hỗ trợ 3 kích thước.
 * @module Loading
 */

/**
 * @description Component hiển thị trạng thái đang tải với spinner và text.
 * @param {Object} props - Thuộc tính của component
 * @param {'sm'|'md'|'lg'} [props.size='md'] - Kích thước spinner (sm: nhỏ, md: vừa, lg: lớn)
 * @param {string} [props.text='Đang tải...'] - Text hiển thị bên dưới spinner
 * @returns {JSX.Element} Loading indicator
 */
const Loading = ({ size = 'md', text = 'Đang tải...' }) => {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-10 h-10',
    lg: 'w-16 h-16',
  };

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className={`${sizeClasses[size]} border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin`} />
      {text && <p className="mt-4 text-gray-600 text-sm">{text}</p>}
    </div>
  );
};

export default Loading;
