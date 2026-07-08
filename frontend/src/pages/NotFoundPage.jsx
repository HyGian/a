/**
 * @description Trang 404 - Không tìm thấy.
 * Hiển thị khi người dùng truy cập vào route không tồn tại trong ứng dụng.
 * Cung cấp liên kết quay về trang Dashboard.
 * @module NotFoundPage
 */

/**
 * @description Component hiển thị giao diện lỗi 404 với liên kết quay về dashboard.
 * @returns {JSX.Element} Trang lỗi 404
 */
const NotFoundPage = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-9xl font-bold text-gray-200">404</h1>
        <p className="mt-4 text-xl text-gray-600">Không tìm thấy trang</p>
        <a
          href="/dashboard"
          className="mt-6 inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Go to Dashboard
        </a>
      </div>
    </div>
  );
};

export default NotFoundPage;
