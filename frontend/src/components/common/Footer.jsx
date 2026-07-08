/**
 * @description Component Footer của ứng dụng Firewall Monitor.
 * Hiển thị thông tin bản quyền ở cuối mỗi trang.
 * @module Footer
 */

/**
 * @description Component footer đơn giản hiển thị tên ứng dụng.
 * @returns {JSX.Element} Footer component
 */
const Footer = () => {
  return (
    <footer className="bg-white border-t border-gray-100 py-3">
      <div className="px-6">
        <p className="text-center text-xs text-gray-400">
          Firewall Monitor
        </p>
      </div>
    </footer>
  );
};

export default Footer;
