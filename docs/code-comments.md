# Code Comments

## backend/src

### backend/src/app.js

- @module App
  @description Cấu hình và khởi tạo ứng dụng Express cho Firewall Monitor.
  Thiết lập middleware CORS, JSON parsing, đăng ký tất cả các route API
  (auth, rules, logs, client, alert, dashboard, monitor-view, health)
  và middleware xử lý lỗi toàn cục.
  Các nhóm API:
  - /api/auth        Xác thực người dùng (đăng ký, đăng nhập, đổi mật khẩu)
  - /api/rules       Quản lý luật tường lửa (CRUD, flush, iptables)
  - /api/logs        Nhật ký tấn công và thống kê
  - /api/client      Đăng ký agent, đồng bộ luật, heartbeat
  - /api/alert       Cảnh báo tấn công (kích hoạt, kiểm tra, xem gần đây)
  - /api/dashboard   Tổng quan hệ thống
  - /api/monitor/view Giao diện giám sát trực tiếp (HTML)
  - /api/health      Kiểm tra trạng thái dịch vụ

### backend/src/index.js

- @module Index
  @description Điểm khởi đầu của ứng dụng Firewall Monitor Backend.
  Khởi tạo máy chủ Express, đăng ký các trình xử lý sự kiện toàn cục (unhandledRejection, SIGTERM)
  và khởi động polling cảnh báo tự động.
  - unhandledRejection: Ghi log các promise bị từ chối không được xử lý
  - SIGTERM: Dọn dẹp và thoát ứng dụng một cách an toàn khi nhận tín hiệu dừng
  - startAlertPolling: Định kỳ kiểm tra các cuộc tấn công mới và gửi cảnh báo
- localhost:${PORT}`);

## backend/src/config

### backend/src/config/database.js

- @module Database
  @description Cấu hình kết nối MySQL sử dụng mysql2/promise connection pool.
  Pool được cấu hình từ biến môi trường với các giá trị mặc định phù hợp
  cho môi trường phát triển. Hỗ trợ múi giờ Việt Nam (+07:00) và
  định dạng ngày tháng dạng chuỗi để tránh sai lệch múi giờ.
  Biến môi trường:
  - MYSQL_HOST:     Địa chỉ máy chủ MySQL (mặc định: localhost)
  - MYSQL_PORT:     Cổng MySQL (mặc định: 3306)
  - MYSQL_USER:     Tên người dùng MySQL (mặc định: root)
  - MYSQL_PASSWORD: Mật khẩu MySQL (mặc định: root)
  - MYSQL_DATABASE: Tên cơ sở dữ liệu (mặc định: firewall_monitor)
- @type {import('mysql2/promise').Pool} Pool kết nối MySQL dùng chung cho toàn bộ ứng dụng

### backend/src/config/jwt.js

- @module JWT
  @description Tiện ích tạo và xác minh JSON Web Token cho xác thực người dùng.
  Sử dụng khóa bí mật từ biến môi trường JWT_SECRET. Token có thời hạn 8 giờ.
  Cung cấp hai hàm chính: signToken (ký token) và verifyToken (xác minh token).
- Ký và tạo JWT token cho payload người dùng
  @param {Object} payload - Dữ liệu cần nhúng vào token (id, username, role)
  @returns {string} Chuỗi JWT token đã ký, có thời hạn 8 giờ
- Xác minh tính hợp lệ của JWT token
  @param {string} token - Chuỗi JWT token cần xác minh
  @returns {Object} Payload đã giải mã từ token hợp lệ
  @throws {Error} Ném lỗi nếu token không hợp lệ, hết hạn hoặc sai chữ ký

## backend/src/controllers

### backend/src/controllers/alertController.js

- @module AlertController
  @description Bộ điều khiển cảnh báo tấn công cho Firewall Monitor.
  Cung cấp API kích hoạt kiểm tra tấn công mới, gửi cảnh báo thử nghiệm
  và xem các cảnh báo gần đây nhất trong 24 giờ.
- Kích hoạt kiểm tra và gửi cảnh báo tấn công mới
  Kiểm tra các cuộc tấn công xuất hiện từ lần kiểm tra cuối cùng và gửi desktop alert
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object} JSON kết quả: số lượng tấn công mới và trạng thái gửi
- Gửi cảnh báo thử nghiệm với dữ liệu giả lập
  Dùng để kiểm tra hệ thống desktop alert hoạt động đúng
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object} JSON xác nhận đã gửi cảnh báo thử nghiệm
- Lấy các cảnh báo tấn công gần đây nhất
  Trả về 5 bản ghi tấn công mới nhất và tổng số tấn công trong 24 giờ qua
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object} JSON chứa danh sách cảnh báo gần đây và tổng số trong 24h

### backend/src/controllers/authController.js

- @module AuthController
  @description Bộ điều khiển xác thực người dùng cho Firewall Monitor.
  Xử lý đăng ký (yêu cầu xác minh mật khẩu máy chủ Linux),
  đăng nhập (trả về JWT token) và đổi mật khẩu.
  Hỗ trợ xác minh mật khẩu host qua shadow file để bảo vệ chức năng đăng ký.
- Lấy danh sách người dùng hệ thống từ file passwd của máy chủ
  Chỉ lấy các tài khoản có UID từ 1000 đến 65533 (người dùng thật, không phải hệ thống)
  @returns {string[]} Mảng tên người dùng hệ thống
- Xác minh mật khẩu yescrypt ($y$) bằng Python3 + libxcrypt qua ctypes
  @param {string} password - Mật khẩu cần xác minh
  @param {string} hash - Hash yescrypt đầy đủ từ shadow file
  @returns {boolean} true nếu mật khẩu khớp
- Xác minh mật khẩu máy chủ Linux bằng cách so khớp với shadow file
  Hỗ trợ các thuật toán băm:
  - yescrypt ($y$) - dùng libxcrypt (hỗ trợ Ubuntu 24.04)
  - SHA-512 ($6$), SHA-256 ($5$), MD5 ($1$) - dùng busybox mkpasswd
  @param {string} password - Mật khẩu cần xác minh
  @returns {boolean} true nếu mật khẩu khớp với bất kỳ người dùng hệ thống nào, false nếu không
- try next user
- Xử lý đăng ký người dùng mới
  Yêu cầu xác minh mật khẩu máy chủ Linux trước khi cho phép đăng ký
  @param {Object} req - Request Express
  @param {Object} req.body - Dữ liệu đăng ký
  @param {string} req.body.username - Tên người dùng mới
  @param {string} req.body.password - Mật khẩu người dùng mới
  @param {string} req.body.email - Email người dùng
  @param {string} [req.body.role] - Vai trò (mặc định: admin)
  @param {string} req.body.masterPassword - Mật khẩu máy chủ Linux để xác minh quyền
  @param {Object} res - Response Express
  @returns {Object} JSON với thông điệp thành công và userId mới
  @throws {Error} Trả về 403 nếu mật khẩu máy chủ sai, 500 nếu lỗi hệ thống
- Xử lý đăng nhập người dùng
  Xác thực username/password và trả về JWT token cùng thông tin người dùng
  @param {Object} req - Request Express
  @param {Object} req.body - Dữ liệu đăng nhập
  @param {string} req.body.username - Tên người dùng
  @param {string} req.body.password - Mật khẩu
  @param {Object} res - Response Express
  @returns {Object} JSON chứa token JWT và thông tin người dùng (không bao gồm password_hash)
  @throws {Error} Trả về lỗi nếu thông tin đăng nhập không hợp lệ
- Xử lý đổi mật khẩu cho người dùng đã đăng nhập
  Yêu cầu mật khẩu cũ để xác minh, mật khẩu mới tối thiểu 4 ký tự
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} req.body - Dữ liệu đổi mật khẩu
  @param {string} req.body.oldPassword - Mật khẩu hiện tại
  @param {string} req.body.newPassword - Mật khẩu mới (tối thiểu 4 ký tự)
  @param {Object} res - Response Express
  @returns {Object} JSON thông báo thành công
  @throws {Error} Trả về 400 nếu thiếu dữ liệu hoặc mật khẩu cũ không đúng

### backend/src/controllers/clientController.js

- @module ClientController
  @description Bộ điều khiển giao tiếp với agent client cho Firewall Monitor.
  Xử lý đăng ký agent, đồng bộ luật tường lửa cho agent, nhận log từ agent
  và cập nhật heartbeat để theo dõi trạng thái agent.
- Đăng ký agent client mới hoặc cập nhật agent hiện có
  Nếu agent đã tồn tại (cùng hostname và user), cập nhật IP và trạng thái online
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} req.body - Dữ liệu đăng ký agent
  @param {string} req.body.hostname - Tên máy chủ của agent
  @param {string} [req.body.ip] - Địa chỉ IP của agent
  @param {Object} res - Response Express
  @returns {Object} JSON chứa agentId và thông báo đăng ký thành công
- Đồng bộ luật tường lửa đang hoạt động cho agent client
  Trả về danh sách luật đang active để agent áp dụng lên iptables cục bộ
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object} JSON chứa mảng luật đã định dạng (id, action, chain, protocol, port, source_ip, dest_ip, target)
- Nhận và lưu nhật ký tấn công từ agent client
  Xử lý mảng log, trích xuất IP nguồn và loại tấn công từ raw log nếu cần
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} req.body - Dữ liệu log
  @param {Object[]} req.body.logs - Mảng các bản ghi log từ agent
  @param {Object} res - Response Express
  @returns {Object} JSON kết quả đồng bộ (số bản ghi đã lưu)
- Cập nhật heartbeat cho agent client
  Đánh dấu agent đang online và cập nhật thời gian heartbeat
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} res - Response Express
  @returns {Object} JSON xác nhận trạng thái ok

### backend/src/controllers/dashboardController.js

- @module DashboardController
  @description Bộ điều khiển bảng điều khiển tổng quan cho Firewall Monitor.
  Tổng hợp dữ liệu từ nhiều nguồn: luật tường lửa, IP tấn công hàng đầu,
  thống kê tấn công, lịch sử thay đổi và tóm tắt log để hiển thị trên dashboard.
- Lấy dữ liệu tổng quan cho bảng điều khiển
  Tổng hợp: tổng số luật, top IP tấn công, thống kê tấn công, lịch sử gần đây và tóm tắt log
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object} JSON chứa dữ liệu tổng quan (totalRules, topIPs, stats, history, logSummary)

### backend/src/controllers/logController.js

- @module LogController
  @description Bộ điều khiển nhật ký tấn công cho Firewall Monitor.
  Cung cấp API liệt kê nhật ký tấn công, thống kê theo loại tấn công,
  danh sách IP tấn công hàng đầu, lịch sử thay đổi luật và đồng bộ log từ Loki.
- Liệt kê nhật ký tấn công với bộ lọc tùy chọn
  @param {Object} req - Request Express
  @param {Object} req.query - Tham số truy vấn
  @param {string} [req.query.from] - Thời gian bắt đầu (ISO)
  @param {string} [req.query.to] - Thời gian kết thúc (ISO)
  @param {string} [req.query.source_ip] - Lọc theo IP nguồn
  @param {string} [req.query.action] - Lọc theo loại tấn công
  @param {string} [req.query.limit] - Số lượng kết quả tối đa (mặc định: 100)
  @param {Object} res - Response Express
  @returns {Object[]} JSON mảng nhật ký tấn công
- Lấy thống kê tấn công theo loại
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object[]} JSON mảng thống kê (attack_type, count, total_packets)
- Lấy danh sách IP tấn công hàng đầu
  @param {Object} req - Request Express
  @param {Object} req.query - Tham số truy vấn
  @param {string} [req.query.limit] - Số lượng IP tối đa (mặc định: 10)
  @param {Object} res - Response Express
  @returns {Object[]} JSON mảng IP với tổng packet và số sự kiện
- Lấy lịch sử thay đổi luật tường lửa gần đây
  @param {Object} req - Request Express
  @param {Object} req.query - Tham số truy vấn
  @param {string} [req.query.limit] - Số lượng bản ghi tối đa (mặc định: 50)
  @param {Object} res - Response Express
  @returns {Object[]} JSON mảng lịch sử thay đổi (bao gồm username người thực hiện)
- Đồng bộ nhật ký tấn công từ Loki về MySQL
  Quét các nguồn: syslog (iptables dropped), auth.log (SSH brute-force), docker logs (error)
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} res - Response Express
  @returns {Object} JSON kết quả đồng bộ (số bản ghi mới được thêm)

### backend/src/controllers/monitorViewController.js

- @module MonitorViewController
  @description Bộ điều khiển giao diện giám sát trực tiếp cho Firewall Monitor.
  Truy vấn log từ Loki (syslog và docker), render giao diện HTML tự động
  refresh mỗi 10 giây, hiển thị log hệ thống và container theo thời gian thực.
  Giao diện tối (dark theme) với bảng log có màu sắc phân biệt loại hành động.
- Render danh sách log entries thành các hàng HTML
  @param {Object[]} entries - Mảng các mục log { ts, line }
  @returns {string} Chuỗi HTML các hàng <tr>
- Escape ký tự HTML đặc biệt để tránh XSS
  @param {string} s - Chuỗi cần escape
  @returns {string} Chuỗi đã được escape an toàn

### backend/src/controllers/ruleController.js

- @module RuleController
  @description Bộ điều khiển quản lý luật tường lửa cho Firewall Monitor.
  Cung cấp các API CRUD cho luật iptables: liệt kê, xem chi tiết, tạo mới,
  cập nhật, bật/tắt, xóa, flush toàn bộ và xem trạng thái iptables thực tế.
  Tất cả dữ liệu đầu vào đều được xác thực qua validator trước khi xử lý.
- Liệt kê tất cả luật tường lửa trong cơ sở dữ liệu
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object[]} JSON mảng các luật tường lửa
- Lấy chi tiết một luật tường lửa theo ID
  @param {Object} req - Request Express
  @param {string} req.params.id - ID của luật cần xem
  @param {Object} res - Response Express
  @returns {Object} JSON chi tiết luật, hoặc 404 nếu không tìm thấy
- Tạo luật tường lửa mới
  Dữ liệu đầu vào được xác thực trước, nếu hợp lệ sẽ thêm vào DB và áp dụng lên iptables
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} req.body - Dữ liệu luật mới (chain, protocol, action, source_ip, dest_ip, port, ...)
  @param {Object} res - Response Express
  @returns {Object} JSON luật vừa tạo với mã 201
  @throws {Error} Trả về 400 nếu dữ liệu không hợp lệ
- Cập nhật luật tường lửa
  Kiểm tra luật tồn tại, hợp nhất dữ liệu cũ và mới, xác thực rồi cập nhật
  @param {Object} req - Request Express
  @param {string} req.params.id - ID của luật cần cập nhật
  @param {Object} req.body - Dữ liệu cập nhật (các trường cần thay đổi)
  @param {Object} res - Response Express
  @returns {Object} JSON luật đã cập nhật
  @throws {Error} Trả về 404 nếu luật không tồn tại, 400 nếu dữ liệu không hợp lệ
- Bật/tắt trạng thái hoạt động của luật tường lửa
  Chỉ thay đổi trường is_active, không ảnh hưởng các trường khác
  @param {Object} req - Request Express
  @param {string} req.params.id - ID của luật
  @param {Object} req.body - Chứa trường is_active (boolean)
  @param {boolean} req.body.is_active - Trạng thái mới của luật
  @param {Object} res - Response Express
  @returns {Object} JSON luật đã cập nhật trạng thái
  @throws {Error} Trả về 404 nếu luật không tồn tại
- Xóa luật tường lửa
  Gỡ bỏ luật khỏi iptables và xóa khỏi cơ sở dữ liệu
  @param {Object} req - Request Express
  @param {string} req.params.id - ID của luật cần xóa
  @param {Object} res - Response Express
  @returns {void} Trả về 204 No Content nếu thành công
  @throws {Error} Trả về 403 nếu không có quyền xóa, 500 nếu lỗi hệ thống
- Xóa tất cả luật tường lửa (flush)
  Thực thi iptables -F để xóa tất cả luật hiện tại và cập nhật trạng thái trong DB
  @param {Object} req - Request Express, yêu cầu req.user từ middleware xác thực
  @param {Object} res - Response Express
  @returns {Object} JSON thông báo thành công
- Liệt kê trạng thái iptables thực tế từ hệ thống
  Phân tích đầu ra của lệnh `iptables -L -n -v --line-numbers` thành cấu trúc JSON
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @returns {Object[]} JSON mảng các chain và luật iptables hiện tại

## backend/src/middleware

### backend/src/middleware/authMiddleware.js

- @module AuthMiddleware
  @description Middleware xác thực người dùng cho các route yêu cầu đăng nhập.
  Trích xuất JWT token từ header Authorization (Bearer token) hoặc query parameter,
  xác minh token và gắn thông tin người dùng vào `req.user`. Nếu token không hợp lệ
  hoặc bị thiếu, trả về mã lỗi 401 Unauthorized.
- Middleware yêu cầu xác thực JWT
  Kiểm tra token trong header `Authorization: Bearer <token>` hoặc query `?token=`
  @param {Object} req - Request Express, có thể chứa token trong header hoặc query
  @param {Object} res - Response Express
  @param {Function} next - Hàm chuyển tiếp middleware
  @returns {void} Gọi next() nếu xác thực thành công, trả về 401 nếu thất bại

### backend/src/middleware/errorMiddleware.js

- @module ErrorMiddleware
  @description Middleware xử lý lỗi toàn cục cho ứng dụng Express.
  Bắt tất cả lỗi không được xử lý trong các route/controller,
  ghi log lỗi ra console và trả về phản hồi JSON với mã trạng thái HTTP phù hợp.
- Trình xử lý lỗi toàn cục
  @param {Error} err - Đối tượng lỗi được ném ra từ controller hoặc middleware
  @param {Object} req - Request Express
  @param {Object} res - Response Express
  @param {Function} _next - Hàm chuyển tiếp middleware (không sử dụng)
  @returns {void} Trả về JSON với thông điệp lỗi và mã trạng thái HTTP

## backend/src/models

### backend/src/models/attackLogModel.js

- @module AttackLogModel
  @description Model truy vấn dữ liệu nhật ký tấn công cho Firewall Monitor.
  Cung cấp các hàm thống kê tấn công theo loại, danh sách IP tấn công hàng đầu,
  thống kê tổng quan hệ thống, liệt kê nhật ký với bộ lọc và đồng bộ log
  từ Loki (syslog, auth.log, docker logs) về MySQL thông qua cơ chế upsert.
  Các nguồn log được đồng bộ:
  - IPTABLES-DROPPED từ kernel logs: phát hiện port scan
  - "Failed password" từ auth.log: phát hiện SSH brute-force
  - Docker error logs: phát hiện lỗi container
- Lấy thống kê tấn công theo loại
  Nhóm theo attack_type, đếm số lần và tổng packet_count
  @returns {Promise<Object[]>} Mảng thống kê (attack_type, count, total_packets)
- Lấy danh sách IP tấn công hàng đầu
  Sắp xếp theo tổng packet_count giảm dần
  @param {number} [limit=10] - Số lượng IP tối đa
  @returns {Promise<Object[]>} Mảng IP (source_ip, total_packets, events)
- Lấy thống kê tổng quan hệ thống
  Trả về: tổng số tấn công, tổng luật, số cảnh báo gần đây (1 giờ),
  tổng lịch sử thay đổi và loại tấn công phổ biến nhất
  @returns {Promise<Object>} Object thống kê tổng quan
- Liệt kê nhật ký tấn công với bộ lọc tùy chọn
  Hỗ trợ lọc theo khoảng thời gian (from/to), IP nguồn, loại tấn công và giới hạn số lượng
  @param {Object} [options] - Tùy chọn lọc
  @param {string} [options.from] - Thời gian bắt đầu (ISO)
  @param {string} [options.to] - Thời gian kết thúc (ISO)
  @param {string} [options.source_ip] - Lọc theo IP nguồn
  @param {string} [options.action] - Lọc theo loại tấn công
  @param {number} [options.limit=100] - Số lượng kết quả tối đa
  @returns {Promise<Object[]>} Mảng nhật ký tấn công
- Đồng bộ nhật ký tấn công từ Loki về MySQL
  Quét ba nguồn log trong 12 giờ qua:
  1. IPTABLES-DROPPED từ kernel logs → phát hiện port scan
  2. "Failed password" từ auth.log → phát hiện SSH brute-force
  3. Docker error logs → phát hiện lỗi container
  Sử dụng cơ chế upsert: nếu tấn công cùng IP + loại trong 1 giờ qua → tăng packet_count,
  ngược lại tạo bản ghi mới.
  @param {number} userId - ID người dùng thực hiện đồng bộ
  @returns {Promise<Object>} Kết quả đồng bộ (synced: true, count: số bản ghi mới)
- Upsert một bản ghi tấn công: tăng packet_count nếu đã tồn tại trong 1 giờ, nếu không tạo mới
  @param {string} source_ip - IP nguồn tấn công
  @param {string} attack_type - Loại tấn công
  @param {number} port - Cổng bị tấn công
  @param {string} protocol - Giao thức
  @param {string} dest_ip - IP đích
  @returns {Promise<void>}
- 1. IPTABLES-DROPPED kernel logs
- 2. SSH brute-force from auth.log
- 3. Docker error spikes

## backend/src/routes

### backend/src/routes/alertRoutes.js

- @module AlertRoutes
  @description Định nghĩa các route cảnh báo tấn công cho Firewall Monitor.
  Tất cả các route đều yêu cầu xác thực JWT.
  - POST /trigger  Kích hoạt kiểm tra tấn công mới và gửi desktop alert
  - POST /test     Gửi cảnh báo thử nghiệm với dữ liệu giả lập
  - GET  /latest   Xem các cảnh báo gần đây nhất (5 bản ghi + tổng 24h)

### backend/src/routes/authRoutes.js

- @module AuthRoutes
  @description Định nghĩa các route xác thực cho Firewall Monitor.
  - POST /register  Đăng ký người dùng mới (yêu cầu mật khẩu máy chủ Linux)
  - POST /login     Đăng nhập và nhận JWT token
  - PUT  /password  Đổi mật khẩu (yêu cầu xác thực)

### backend/src/routes/clientRoutes.js

- @module ClientRoutes
  @description Định nghĩa các route giao tiếp với agent client cho Firewall Monitor.
  Tất cả các route đều yêu cầu xác thực JWT.
  - POST /register    Đăng ký agent client mới
  - GET  /sync-rules  Đồng bộ luật tường lửa đang hoạt động cho agent
  - POST /logs        Nhận và lưu nhật ký tấn công từ agent
  - POST /heartbeat   Cập nhật heartbeat để theo dõi trạng thái agent

### backend/src/routes/dashboardRoutes.js

- @module DashboardRoutes
  @description Định nghĩa route bảng điều khiển tổng quan cho Firewall Monitor.
  Yêu cầu xác thực JWT.
  - GET /summary  Lấy dữ liệu tổng quan (luật, IP, thống kê, lịch sử, log)

### backend/src/routes/logRoutes.js

- @module LogRoutes
  @description Định nghĩa các route nhật ký và thống kê cho Firewall Monitor.
  Tất cả các route đều yêu cầu xác thực JWT.
  - GET /logs     Liệt kê nhật ký tấn công (có bộ lọc)
  - GET /stats    Thống kê tấn công theo loại
  - GET /top-ips  Danh sách IP tấn công hàng đầu
  - GET /history  Lịch sử thay đổi luật tường lửa
  - POST /sync    Đồng bộ log từ Loki về MySQL

### backend/src/routes/ruleRoutes.js

- @module RuleRoutes
  @description Định nghĩa các route quản lý luật tường lửa cho Firewall Monitor.
  Tất cả các route đều yêu cầu xác thực JWT.
  - GET    /             Liệt kê tất cả luật
  - GET    /iptables     Xem trạng thái iptables thực tế
  - GET    /:id          Xem chi tiết một luật
  - POST   /             Tạo luật mới
  - PUT    /:id          Cập nhật luật
  - PATCH  /:id/status   Bật/tắt trạng thái luật
  - DELETE /:id          Xóa luật
  - POST   /flush        Xóa tất cả luật (flush iptables)

## backend/src/services

### backend/src/services/alertService.js

- @module AlertService
  @description Dịch vụ giám sát và gửi cảnh báo tấn công cho Firewall Monitor.
  Định kỳ kiểm tra các cuộc tấn công mới từ attack_logs trong MySQL,
  ghi thông tin cảnh báo ra file JSON trên desktop (/tmp/firewall-alerts/latest.json)
  để các ứng dụng frontend/desktop có thể đọc và hiển thị thông báo.
  Chu kỳ polling mặc định 30 giây, có thể cấu hình qua biến môi trường ALERT_INTERVAL.
  Sử dụng setInterval để duy trì vòng lặp kiểm tra liên tục.
- Kiểm tra các cuộc tấn công mới kể từ lần kiểm tra cuối cùng
  Truy vấn attack_logs với first_seen > lastCheckTime
  @returns {Promise<Object[]>} Mảng các bản ghi tấn công mới (tối đa 20)
- Gửi cảnh báo tấn công ra desktop
  Ghi file JSON vào /tmp/firewall-alerts/latest.json chứa tối đa 10 mục tấn công
  để frontend hoặc desktop app có thể đọc và hiển thị popup cảnh báo
  @param {Object[]} attacks - Mảng các cuộc tấn công cần cảnh báo
  @param {string} attacks[].attack_type - Loại tấn công
  @param {string} attacks[].source_ip - IP nguồn tấn công
  @param {string} [attacks[].dest_ip] - IP đích
  @param {number} [attacks[].port] - Cổng bị tấn công
  @param {number} [attacks[].packet_count] - Số lượng gói tin
  @returns {void}
- Khởi động polling cảnh báo tự động
  Định kỳ kiểm tra tấn công mới và gửi cảnh báo nếu có
  Chỉ tạo một interval duy nhất (idempotent), chu kỳ từ biến môi trường ALERT_INTERVAL (mặc định 30s)
  @returns {void}

### backend/src/services/clientService.js

- @module ClientService
  @description Dịch vụ quản lý agent client cho Firewall Monitor.
  Xử lý đăng ký agent, cập nhật heartbeat, đồng bộ luật tường lửa
  đang hoạt động và lưu nhật ký tấn công từ agent client vào MySQL.
  Hỗ trợ cơ chế upsert: nếu agent đã tồn tại thì cập nhật thay vì tạo mới.
- Đăng ký agent client mới hoặc cập nhật agent hiện có
  Nếu agent cùng hostname và user đã tồn tại, cập nhật IP, trạng thái online và heartbeat
  Nếu chưa tồn tại, tạo bản ghi mới
  @param {string} hostname - Tên máy chủ của agent
  @param {string} ip - Địa chỉ IP của agent
  @param {number} userId - ID người dùng sở hữu agent
  @returns {Promise<number>} ID của agent (mới hoặc hiện có)
- Cập nhật heartbeat cho agent
  Đánh dấu agent đang online và cập nhật thời gian last_heartbeat
  @param {number} agentId - ID của agent
  @returns {Promise<void>}
- Lấy danh sách luật tường lửa đang hoạt động để đồng bộ cho agent
  Chỉ lấy các luật có is_active = 1, sắp xếp theo vị trí
  @returns {Promise<Object[]>} Mảng các luật đang hoạt động
- Lưu nhật ký tấn công từ agent client vào MySQL
  Tự động trích xuất IP nguồn và loại tấn công từ raw log nếu các trường tương ứng bị thiếu
  @param {Object[]} logs - Mảng các bản ghi log từ agent
  @param {number} userId - ID người dùng sở hữu agent
  @returns {Promise<Object>} Kết quả đồng bộ (synced: true, count: số bản ghi đã lưu)

### backend/src/services/iptablesService.js

- @module IptablesService
  @description Dịch vụ quản lý luật tường lửa iptables cho Firewall Monitor.
  Cung cấp các thao tác CRUD với luật tường lửa, đồng bộ giữa cơ sở dữ liệu
  và iptables hệ thống. Mỗi thay đổi luật đều được ghi vào lịch sử (history_changes).
  Hỗ trợ thêm, sửa, xóa, flush luật và áp dụng trực tiếp lên iptables.
- Thực thi lệnh iptables
  @param {string} args - Tham số dòng lệnh iptables (vd: "-A INPUT -p tcp --dport 80 -j ACCEPT")
  @returns {Promise<boolean>} true nếu lệnh thành công, false nếu thất bại
- Xây dựng tham số iptables từ dữ liệu luật
  @param {Object} rule - Dữ liệu luật (chain, protocol, port, source_ip, dest_ip, action)
  @param {string} op - Thao tác iptables (-A để thêm, -D để xóa)
  @returns {string} Tham số iptables hoặc null nếu không cần áp dụng
- Lấy tất cả luật tường lửa từ cơ sở dữ liệu
  Sắp xếp theo vị trí (position) tăng dần, sau đó theo thời gian tạo
  @returns {Promise<Object[]>} Mảng các luật tường lửa
- Lấy một luật tường lửa theo ID
  @param {number} ruleId - ID của luật
  @returns {Promise<Object|null>} Luật tường lửa hoặc null nếu không tìm thấy
- Thêm luật tường lửa mới
  Kiểm tra tính hợp lệ của chain, action, protocol. Lưu vào DB và áp dụng lên iptables nếu active.
  Ghi log thay đổi vào bảng history_changes.
  @param {Object} params - Tham số
  @param {number} params.userId - ID người dùng thực hiện
  @param {Object} params.ruleData - Dữ liệu luật (chain, source_ip, dest_ip, protocol, port, action, ...)
  @returns {Promise<Object>} Luật vừa được tạo
  @throws {Error} Ném lỗi nếu chain, action hoặc protocol không hợp lệ
- Cập nhật luật tường lửa
  Gỡ bỏ luật cũ khỏi iptables, cập nhật DB, áp dụng luật mới lên iptables nếu active.
  Ghi log thay đổi vào history_changes.
  @param {number} ruleId - ID của luật cần cập nhật
  @param {Object} updates - Các trường cần cập nhật (chain, source_ip, dest_ip, protocol, port, action, ...)
  @returns {Promise<Object>} Luật sau khi cập nhật
  @throws {Error} Ném lỗi nếu luật không tồn tại
- Xóa luật tường lửa
  Gỡ bỏ luật khỏi iptables, ghi log lịch sử, xóa khỏi DB
  @param {number} ruleId - ID của luật cần xóa
  @returns {Promise<boolean>} true nếu xóa thành công
  @throws {Error} Ném lỗi nếu luật không tồn tại
- Lấy lịch sử thay đổi luật tường lửa gần đây
  Kết hợp với bảng users để lấy tên người thực hiện thay đổi
  @param {number} [limit=50] - Số lượng bản ghi tối đa
  @returns {Promise<Object[]>} Mảng lịch sử thay đổi (đã parse rule_details từ JSON)
- Xóa tất cả luật tường lửa (flush)
  Thực thi iptables -F để xóa tất cả luật, đánh dấu tất cả luật trong DB là inactive
  @param {number} userId - ID người dùng thực hiện
  @returns {Promise<boolean>} true nếu flush thành công

### backend/src/services/mysqlService.js

- @module MySQLService
  @description Dịch vụ xác thực và quản lý người dùng cho Firewall Monitor.
  Xử lý đăng ký, đăng nhập và đổi mật khẩu người dùng với bcrypt hashing.
  Sử dụng connection pool từ config/database.js và JWT từ config/jwt.js.
  Mật khẩu được băm với bcrypt salt rounds = 10 trước khi lưu vào DB.
- Đăng ký người dùng mới
  Băm mật khẩu với bcrypt trước khi lưu, lưu vào bảng users
  @param {Object} params - Thông tin đăng ký
  @param {string} params.username - Tên người dùng
  @param {string} params.password - Mật khẩu (sẽ được băm)
  @param {string} params.email - Email người dùng
  @param {string} [params.role='admin'] - Vai trò người dùng
  @returns {Promise<number>} ID của người dùng vừa tạo
  @throws {Error} Ném lỗi nếu username đã tồn tại hoặc lỗi DB
- Đăng nhập người dùng
  Kiểm tra username tồn tại, so khớp mật khẩu với bcrypt, cập nhật last_login
  @param {string} username - Tên người dùng
  @param {string} password - Mật khẩu
  @returns {Promise<Object>} Object chứa token JWT và thông tin người dùng (không có password_hash)
  @throws {Error} Ném lỗi nếu username hoặc password không đúng
- Đổi mật khẩu người dùng
  Xác minh mật khẩu cũ, băm mật khẩu mới và cập nhật vào DB
  @param {number} userId - ID người dùng
  @param {string} oldPassword - Mật khẩu hiện tại
  @param {string} newPassword - Mật khẩu mới
  @returns {Promise<boolean>} true nếu đổi mật khẩu thành công
  @throws {Error} Ném lỗi nếu người dùng không tồn tại hoặc mật khẩu cũ không đúng

## backend/src/utils

### backend/src/utils/validator.js

- @module Validator
  @description Bộ tiện ích xác thực dữ liệu đầu vào cho hệ thống Firewall Monitor.
  Cung cấp hàm kiểm tra địa chỉ IP hợp lệ (IPv4, CIDR) và hàm xác thực dữ liệu
  luật tường lửa với các ràng buộc về chain, protocol, action, IP và port.
- Kiểm tra tính hợp lệ của địa chỉ IP
  Chấp nhận địa chỉ IPv4, ký hiệu CIDR, hoặc giá trị đặc biệt (*, 0.0.0.0/0)
  @param {string} ip - Địa chỉ IP cần kiểm tra
  @returns {boolean} true nếu IP hợp lệ hoặc là giá trị wildcard, false nếu không hợp lệ
- Xác thực dữ liệu của một luật tường lửa
  Kiểm tra các trường chain, protocol, action, source_ip, dest_ip, port
  @param {Object} data - Dữ liệu luật tường lửa cần xác thực
  @param {string} data.chain - Chuỗi iptables (INPUT, OUTPUT, FORWARD)
  @param {string} data.protocol - Giao thức (tcp, udp, icmp, all)
  @param {string} data.action - Hành động (ACCEPT, DROP, REJECT)
  @param {string} [data.source_ip] - Địa chỉ IP nguồn (tùy chọn)
  @param {string} [data.dest_ip] - Địa chỉ IP đích (tùy chọn)
  @param {number} [data.port] - Cổng (1-65535, tùy chọn)
  @returns {string[]} Mảng các thông điệp lỗi, rỗng nếu dữ liệu hợp lệ

## frontend/src

### frontend/src/index.jsx

- @description Điểm vào chính của ứng dụng Firewall Monitor.
  Render React app vào DOM với BrowserRouter và AuthProvider bao bọc toàn bộ ứng dụng.
  @module index

## frontend/src/components/common

### frontend/src/components/common/Footer.jsx

- @description Component Footer của ứng dụng Firewall Monitor.
  Hiển thị thông tin bản quyền ở cuối mỗi trang.
  @module Footer
- @description Component footer đơn giản hiển thị tên ứng dụng.
  @returns {JSX.Element} Footer component

### frontend/src/components/common/Header.jsx

- @description Component Header của ứng dụng Firewall Monitor.
  Hiển thị logo, tên ứng dụng, dropdown thông báo (alerts), menu người dùng
  với chức năng đổi mật khẩu và đăng xuất. Cố định ở đầu trang (sticky).
  @module Header
- @description Hàm tiện ích tính thời gian tương đối từ một mốc thời gian.
  Trả về chuỗi tiếng Việt mô tả khoảng thời gian đã trôi qua.
  @param {string} dateStr - Chuỗi thời gian ISO
  @returns {string} Chuỗi mô tả thời gian tương đối (vd: "5 phút trước")
- @description Component Header với bell notification, user dropdown và modal đổi mật khẩu.
  Quản lý state cho alert dropdown, user menu, change password modal và form validation.
  @returns {JSX.Element} Header component

### frontend/src/components/common/Loading.jsx

- @description Component Loading spinner dùng chung cho toàn ứng dụng.
  Hiển thị vòng tròn xoay animated với text tùy chọn, hỗ trợ 3 kích thước.
  @module Loading
- @description Component hiển thị trạng thái đang tải với spinner và text.
  @param {Object} props - Thuộc tính của component
  @param {'sm'|'md'|'lg'} [props.size='md'] - Kích thước spinner (sm: nhỏ, md: vừa, lg: lớn)
  @param {string} [props.text='Đang tải...'] - Text hiển thị bên dưới spinner
  @returns {JSX.Element} Loading indicator

### frontend/src/components/common/Sidebar.jsx

- @description Component Sidebar điều hướng chính của ứng dụng.
  Hiển thị danh sách menu với icon và label, hỗ trợ thu gọn (collapse).
  Đánh dấu active item dựa trên URL hiện tại. Responsive: fixed trên mobile, sticky trên desktop.
  @module Sidebar
- @description Danh sách các mục menu điều hướng trong sidebar.
  Mỗi mục bao gồm đường dẫn, nhãn hiển thị và icon SVG.
  @constant {Array<{path: string, label: string, icon: JSX.Element}>}
- @description Component sidebar điều hướng với khả năng thu gọn.
  @returns {JSX.Element} Sidebar component

### frontend/src/components/common/ToastContainer.jsx

- @description Component container hiển thị danh sách toast notifications.
  Nằm cố định ở góc dưới bên phải màn hình, hiển thị tối đa 5 toast
  với animation slide-in. Hỗ trợ 4 loại: alert, success, error, info.
  @module ToastContainer
- @description Map icon SVG cho từng loại toast notification.
  @constant {Object<string, JSX.Element>}
- @description Map màu nền cho từng loại toast notification.
  @constant {Object<string, string>}
- @description Component hiển thị một toast đơn lẻ với icon, message và nút đóng.
  @param {Object} props - Thuộc tính của component
  @param {Object} props.toast - Dữ liệu toast
  @param {number} props.toast.id - ID của toast
  @param {string} props.toast.message - Nội dung thông báo
  @param {'alert'|'success'|'error'|'info'} props.toast.type - Loại thông báo
  @param {function} props.onRemove - Callback khi người dùng đóng toast
  @returns {JSX.Element} Toast item
- @description Component container quản lý việc hiển thị tất cả toast notifications.
  Render danh sách toast từ ToastContext với animation slide-in.
  @returns {JSX.Element} Toast container cố định ở góc dưới phải

## frontend/src/components/dashboard

### frontend/src/components/dashboard/ChartWidget.jsx

- @description Component biểu đồ (Chart Widget) dùng trong Dashboard.
  Hỗ trợ 3 loại biểu đồ: Line (đường), Bar (cột), Doughnut (tròn).
  Sử dụng Chart.js và react-chartjs-2 để render.
  @module ChartWidget
- @description Component biểu đồ linh hoạt hỗ trợ line, bar và doughnut charts.
  Tự động chọn loại biểu đồ dựa trên prop type, có dữ liệu mặc định nếu không được cung cấp.
  @param {Object} props - Thuộc tính của component
  @param {'line'|'bar'|'doughnut'} [props.type='line'] - Loại biểu đồ
  @param {string} [props.title] - Tiêu đề biểu đồ
  @param {Object} [props.data] - Dữ liệu biểu đồ theo chuẩn Chart.js datasets
  @param {Object} [props.options={}] - Tùy chọn cấu hình Chart.js bổ sung
  @returns {JSX.Element} Chart widget

### frontend/src/components/dashboard/Dashboard.jsx

- @description Component Dashboard hiển thị tổng quan hệ thống Firewall Monitor.
  Bao gồm các StatsCard (tổng rules, tấn công, cảnh báo, lịch sử) và
  các ChartWidget (biểu đồ timeline tấn công và top IP nguồn tấn công).
  @module Dashboard
- @description Component tổng quan dashboard, tổng hợp và hiển thị dữ liệu thống kê.
  Chuyển đổi dữ liệu thô từ props thành cấu trúc phù hợp cho biểu đồ Chart.js.
  @param {Object} props - Thuộc tính của component
  @param {Object} props.stats - Dữ liệu thống kê tổng quan (totalRules, totalAttacks, recentAlerts, totalHistory)
  @param {Array} props.topIPs - Danh sách IP có số lượng tấn công cao nhất
  @param {Array} props.trafficData - Dữ liệu lưu lượng mạng theo thời gian
  @returns {JSX.Element} Dashboard view

### frontend/src/components/dashboard/StatsCard.jsx

- @description Component thẻ thống kê (Stats Card) dùng trong Dashboard.
  Hiển thị một chỉ số đơn lẻ với tiêu đề, giá trị, icon và xu hướng thay đổi.
  Hỗ trợ 5 màu sắc: blue, green, yellow, red, purple.
  @module StatsCard
- @description Component hiển thị thẻ thống kê với icon, giá trị và xu hướng.
  @param {Object} props - Thuộc tính của component
  @param {string} props.title - Tiêu đề của thẻ
  @param {number|string} props.value - Giá trị hiển thị
  @param {JSX.Element} props.icon - Icon SVG hiển thị trong thẻ
  @param {number} [props.trend] - Phần trăm xu hướng thay đổi (dương: tăng, âm: giảm)
  @param {'blue'|'green'|'yellow'|'red'|'purple'} [props.color='blue'] - Màu sắc chủ đạo
  @returns {JSX.Element} Stats card component

## frontend/src/components/logs

### frontend/src/components/logs/LogFilter.jsx

- @description Component bộ lọc cho trang Logs.
  Cung cấp các trường lọc: level, ngày bắt đầu/kết thúc và từ khóa tìm kiếm.
  Layout responsive dạng grid 4 cột.
  @module LogFilter
- @description Component form lọc dữ liệu logs.
  @param {Object} props - Thuộc tính của component
  @param {Object} props.filters - Giá trị bộ lọc hiện tại
  @param {string} props.filters.level - Mức độ log (info/warning/error/debug/critical)
  @param {string} props.filters.startDate - Ngày bắt đầu lọc
  @param {string} props.filters.endDate - Ngày kết thúc lọc
  @param {string} props.filters.keyword - Từ khóa tìm kiếm
  @param {function} props.onFilterChange - Callback khi thay đổi filter (key, value)
  @returns {JSX.Element} Bộ lọc logs

### frontend/src/components/logs/LogTable.jsx

- @description Component bảng hiển thị logs tấn công.
  Hiển thị dữ liệu dạng bảng với các cột: thời gian, loại tấn công, IP nguồn,
  IP đích, cổng, số packets. Mã màu badge theo loại tấn công. Hỗ trợ click vào hàng.
  @module LogTable
- @description Component bảng dữ liệu logs với badge màu phân loại tấn công.
  @param {Object} props - Thuộc tính của component
  @param {Array} props.logs - Danh sách logs cần hiển thị
  @param {function} [props.onRowClick] - Callback khi người dùng click vào một hàng (nhận log object)
  @returns {JSX.Element} Bảng logs

### frontend/src/components/logs/LogViewer.jsx

- @description Component xem và quản lý logs tấn công.
  Kết hợp LogFilter, LogTable và các điều khiển phân trang, xuất CSV.
  Cung cấp giao diện hoàn chỉnh để duyệt, lọc và xuất dữ liệu logs.
  @module LogViewer
- @description Component tổng hợp cho việc xem logs: lọc, phân trang, xuất file.
  @param {Object} props - Thuộc tính của component
  @param {Array} props.logs - Danh sách logs hiện tại
  @param {Object} props.pagination - Thông tin phân trang (page, pages, total)
  @param {Object} props.filters - Bộ lọc hiện tại (level, startDate, endDate, keyword, page, limit)
  @param {function} props.onFilterChange - Callback khi thay đổi filter (key, value)
  @param {function} props.onRefresh - Callback để tải lại dữ liệu logs
  @returns {JSX.Element} Log viewer component

## frontend/src/components/rules

### frontend/src/components/rules/RuleForm.jsx

- @description Component form tạo và chỉnh sửa Firewall Rule.
  Hỗ trợ cấu hình đầy đủ: chain, action, protocol, IP nguồn/đích, port, mô tả,
  trạng thái kích hoạt. Tự động điền dữ liệu khi ở chế độ chỉnh sửa.
  @module RuleForm
- @description Component form nhập liệu cho firewall rule.
  @param {Object} props - Thuộc tính của component
  @param {function} props.onSave - Callback khi người dùng lưu rule (nhận ruleData object)
  @param {Object|null} [props.initialData] - Dữ liệu rule ban đầu để chỉnh sửa (null nếu tạo mới)
  @param {number} [props.initialData.id] - ID của rule đang chỉnh sửa
  @returns {JSX.Element} Rule form component

### frontend/src/components/rules/RuleList.jsx

- @description Component hiển thị danh sách Firewall Rules dưới dạng bảng.
  Hỗ trợ tìm kiếm, lọc, sửa, xóa và bật/tắt rules. Hiển thị badge màu
  cho action và trạng thái hoạt động. Các nút thao tác ẩn/hiện khi hover.
  @module RuleList
- @description Component bảng danh sách rules với tìm kiếm và các thao tác CRUD.
  @param {Object} props - Thuộc tính của component
  @param {Array} props.rules - Danh sách rules cần hiển thị
  @param {function} props.onEdit - Callback khi người dùng chọn sửa rule (nhận rule object)
  @param {function} props.onDelete - Callback khi người dùng xóa rule (nhận id)
  @param {function} props.onToggle - Callback khi người dùng bật/tắt rule (nhận id, isActive)
  @param {function} [props.onRefresh] - Callback để tải lại danh sách sau thao tác
  @returns {JSX.Element} Bảng danh sách rules

## frontend/src/contexts

### frontend/src/contexts/AuthContext.jsx

- @description Context xác thực người dùng cho Firewall Monitor.
  Cung cấp trạng thái đăng nhập, token, thông tin người dùng và các hàm login/logout
  cho toàn bộ ứng dụng thông qua React Context API.
  @module AuthContext
- @description Provider quản lý trạng thái xác thực của ứng dụng.
  Khôi phục phiên đăng nhập từ localStorage khi khởi tạo component.
  @param {Object} props - Thuộc tính của component
  @param {React.ReactNode} props.children - Các component con được bao bọc bởi AuthProvider
  @returns {JSX.Element} Context Provider với các giá trị xác thực
- @deprecated Sử dụng useAuth từ hooks/useAuth.jsx thay thế.
  Hook truy xuất AuthContext từ bên trong cây component.
  @returns {Object} Đối tượng chứa user, token, loading, isAuthenticated, login, logout

### frontend/src/contexts/ToastContext.jsx

- @description Context quản lý thông báo toast cho ứng dụng Firewall Monitor.
  Cung cấp cơ chế hiển thị và quản lý các thông báo dạng popup (toast) với
  các loại: alert, success, error, info. Hỗ trợ tự động xóa sau thời gian chỉ định.
  @module ToastContext
- @description Provider quản lý trạng thái và vòng đời của toast notifications.
  Giới hạn tối đa 5 toast hiển thị cùng lúc, mỗi toast tự động biến mất sau duration.
  @param {Object} props - Thuộc tính của component
  @param {React.ReactNode} props.children - Các component con được bao bọc bởi ToastProvider
  @returns {JSX.Element} Context Provider với các phương thức quản lý toast
- @description Hook truy xuất ToastContext để sử dụng các chức năng thông báo.
  @throws {Error} Nếu sử dụng ngoài ToastProvider
  @returns {Object} Đối tượng chứa addToast, removeToast, toasts, alertInfo, setAlertInfo, clearAlert

## frontend/src/hooks

### frontend/src/hooks/useAuth.jsx

- @description Hook tùy chỉnh truy xuất trạng thái xác thực từ AuthContext.
  Đây là điểm truy cập chính thức cho các component cần thông tin đăng nhập.
  @module useAuth
  @returns {Object} Đối tượng chứa user, token, loading, isAuthenticated, login, logout
- @description Hook lấy thông tin xác thực người dùng hiện tại.
  @returns {Object} Trạng thái xác thực và các phương thức login/logout
  @returns {Object|null} .user - Thông tin người dùng hiện tại
  @returns {string|null} .token - JWT token xác thực
  @returns {boolean} .loading - Trạng thái đang khôi phục phiên
  @returns {boolean} .isAuthenticated - Người dùng đã đăng nhập hay chưa
  @returns {function} .login - Hàm đăng nhập (username, password) => Promise
  @returns {function} .logout - Hàm đăng xuất

### frontend/src/hooks/useRules.jsx

- @description Hook quản lý danh sách firewall rules.
  Cung cấp các thao tác CRUD (thêm, sửa, xóa, bật/tắt) rules và tự động tải dữ liệu khi mount.
  @module useRules
- @description Hook quản lý trạng thái và thao tác với firewall rules.
  Tự động fetch danh sách rules khi component được mount.
  @returns {Object} Trạng thái và các phương thức thao tác với rules
  @returns {Array} .rules - Danh sách rules hiện tại
  @returns {boolean} .loading - Trạng thái đang tải dữ liệu
  @returns {function} .fetchRules - Hàm tải lại danh sách rules từ API
  @returns {function} .addRule - Hàm thêm rule mới (ruleData) => Promise<rule>
  @returns {function} .editRule - Hàm cập nhật rule (id, ruleData) => Promise
  @returns {function} .deleteRule - Hàm xóa rule (id) => Promise
  @returns {function} .toggleRule - Hàm bật/tắt rule (id, isActive) => Promise

## frontend/src/pages

### frontend/src/pages/DashboardPage.jsx

- @description Trang tổng quan (Dashboard) của Firewall Monitor.
  Hiển thị các chỉ số thống kê chính, biểu đồ tấn công và danh sách IP tấn công hàng đầu.
  Tự động tải dữ liệu từ nhiều API endpoint khi component được mount.
  @module DashboardPage

### frontend/src/pages/GrafanaPage.jsx

- @description Trang nhúng Grafana Dashboard.
  Cho phép chọn giữa các dashboard Grafana được cấu hình sẵn và hiển thị
  qua iframe ở chế độ kiosk, tự động refresh mỗi 10 giây.
  @module GrafanaPage
- @description Danh sách các dashboard Grafana có sẵn để lựa chọn.
  @constant {Array<{uid: string, title: string, desc: string}>}
- @description Component trang Grafana, quản lý lựa chọn dashboard và nhúng iframe.
  Chuyển đổi giữa các dashboard và hỗ trợ reload thủ công.
  @returns {JSX.Element} Trang Grafana với iframe dashboard

### frontend/src/pages/LoginPage.jsx

- @description Trang đăng nhập và đăng ký của Firewall Monitor.
  Hỗ trợ cả hai chế độ: đăng nhập vào hệ thống và đăng ký tài khoản mới.
  Tự động chuyển hướng đến dashboard nếu người dùng đã xác thực.
  Giao diện thiết kế dạng form tập trung với nền gradient tối.
  @module LoginPage
- @description Component trang đăng nhập/đăng ký.
  Quản lý form state cho cả hai chế độ, xử lý validation và gọi API xác thực.
  @returns {JSX.Element|null} Form đăng nhập hoặc null nếu đã xác thực

### frontend/src/pages/MonitorPage.jsx

- @description Trang giám sát thời gian thực (Live Monitor).
  Nhúng iframe hiển thị logs từ Loki + Promtail, tự động refresh mỗi 10 giây.
  Dữ liệu bao gồm syslog và Docker container logs.
  @module MonitorPage
- @description Component trang giám sát, hiển thị live logs qua iframe.
  Sử dụng timestamp key để kích hoạt reload iframe khi người dùng nhấn "Tải lại".
  @returns {JSX.Element} Trang giám sát với iframe live logs

### frontend/src/pages/NotFoundPage.jsx

- @description Trang 404 - Không tìm thấy.
  Hiển thị khi người dùng truy cập vào route không tồn tại trong ứng dụng.
  Cung cấp liên kết quay về trang Dashboard.
  @module NotFoundPage
- @description Component hiển thị giao diện lỗi 404 với liên kết quay về dashboard.
  @returns {JSX.Element} Trang lỗi 404

## frontend/src/services

### frontend/src/services/api.jsx

- @description Module cấu hình và khởi tạo Axios instance cho giao tiếp API.
  Tự động gắn JWT token vào header Authorization và xử lý lỗi 401
  bằng cách chuyển hướng về trang đăng nhập.
  @module api
- @description Axios instance được cấu hình sẵn với baseURL, interceptor cho Authorization và xử lý lỗi 401.
  @type {import('axios').AxiosInstance}

### frontend/src/services/authService.jsx

- @description Module dịch vụ xác thực cho Firewall Monitor.
  Cung cấp các hàm gọi API đăng nhập, đăng ký và đổi mật khẩu.
  @module authService
- @description Gửi yêu cầu đăng nhập đến server.
  @param {string} username - Tên đăng nhập
  @param {string} password - Mật khẩu
  @returns {Promise<Object>} Kết quả chứa token và thông tin người dùng
- @description Gửi yêu cầu đăng ký tài khoản mới.
  @param {Object} userData - Dữ liệu đăng ký
  @param {string} userData.username - Tên đăng nhập
  @param {string} userData.password - Mật khẩu
  @param {string} userData.role - Vai trò người dùng (admin/monitor)
  @param {string} userData.masterPassword - Mật khẩu hệ thống
  @returns {Promise<Object>} Kết quả đăng ký
- @description Gửi yêu cầu đổi mật khẩu cho người dùng hiện tại.
  @param {string} oldPassword - Mật khẩu hiện tại
  @param {string} newPassword - Mật khẩu mới
  @returns {Promise<Object>} Kết quả đổi mật khẩu

### frontend/src/services/dashboardService.jsx

- @description Module dịch vụ cung cấp dữ liệu cho trang Dashboard.
  Tổng hợp dữ liệu từ nhiều API endpoint: tổng quan, thống kê, IP tấn công hàng đầu,
  và dữ liệu lưu lượng mạng.
  @module dashboardService
- @description Đối tượng dịch vụ dashboard, chứa các phương thức lấy dữ liệu tổng quan.
  @namespace dashboardService
- @description Lấy dữ liệu tổng quan hệ thống (rules, attacks, alerts, history).
  @returns {Promise<Object>} Dữ liệu tổng quan dashboard
- @description Lấy thống kê chi tiết về các cuộc tấn công.
  @returns {Promise<Object>} Dữ liệu thống kê tấn công
- @description Lấy danh sách các IP có số lượng tấn công cao nhất.
  @param {number} [limit=10] - Số lượng IP tối đa trả về
  @returns {Promise<Array>} Danh sách IP tấn công hàng đầu
- @description Lấy dữ liệu lưu lượng mạng trong khoảng thời gian chỉ định.
  @param {Object} [options] - Tùy chọn truy vấn
  @param {number} [options.hours=24] - Số giờ dữ liệu cần lấy
  @returns {Promise<Object>} Dữ liệu lưu lượng mạng

### frontend/src/services/logService.jsx

- @description Module dịch vụ quản lý logs tấn công.
  Cung cấp các hàm gọi API để truy xuất, thống kê và đồng bộ dữ liệu logs.
  @module logService
- @description Đối tượng dịch vụ logs, chứa các phương thức thao tác với dữ liệu logs.
  @namespace logService
- @description Lấy danh sách logs với bộ lọc và phân trang.
  @param {Object} [filters={}] - Tham số lọc
  @param {string} [filters.level] - Mức độ log
  @param {string} [filters.startDate] - Ngày bắt đầu
  @param {string} [filters.endDate] - Ngày kết thúc
  @param {string} [filters.keyword] - Từ khóa tìm kiếm
  @param {number} [filters.page] - Số trang
  @param {number} [filters.limit] - Số bản ghi mỗi trang
  @returns {Promise<{logs: Array, pagination: Object}>} Danh sách logs và thông tin phân trang
- @description Lấy danh sách logs tấn công với các tham số tùy chọn.
  @param {Object} [params={}] - Tham số truy vấn
  @returns {Promise<Object>} Dữ liệu logs tấn công
- @description Lấy thống kê về các cuộc tấn công.
  @returns {Promise<Object>} Dữ liệu thống kê tấn công
- @description Lấy danh sách các IP có số lượng tấn công cao nhất.
  @returns {Promise<Array>} Danh sách IP hàng đầu
- @description Kích hoạt đồng bộ logs từ nguồn dữ liệu bên ngoài.
  @returns {Promise<Object>} Kết quả đồng bộ

### frontend/src/services/ruleService.jsx

- @description Module dịch vụ quản lý firewall rules.
  Cung cấp các hàm gọi API CRUD cho rules và lấy rules trực tiếp từ iptables.
  @module ruleService
- @description Lấy danh sách tất cả firewall rules từ database.
  @returns {Promise<Array>} Danh sách rules
- @description Tạo một firewall rule mới.
  @param {Object} ruleData - Dữ liệu rule cần tạo
  @param {string} ruleData.chain - Chain iptables (INPUT/OUTPUT/FORWARD)
  @param {string} ruleData.source_ip - IP nguồn
  @param {string} ruleData.dest_ip - IP đích
  @param {string} ruleData.protocol - Giao thức (tcp/udp/icmp)
  @param {number} ruleData.port - Cổng
  @param {string} ruleData.action - Hành động (ACCEPT/DROP/REJECT)
  @param {string} ruleData.description - Mô tả
  @returns {Promise<Object>} Rule vừa được tạo
- @description Cập nhật thông tin một firewall rule.
  @param {number} id - ID của rule cần cập nhật
  @param {Object} ruleData - Dữ liệu cập nhật
  @returns {Promise<Object>} Rule sau khi cập nhật
- @description Xóa một firewall rule khỏi hệ thống.
  @param {number} id - ID của rule cần xóa
  @returns {Promise<void>}
- @description Bật hoặc tắt trạng thái kích hoạt của một rule.
  @param {number} id - ID của rule
  @param {boolean} status - Trạng thái kích hoạt (true: bật, false: tắt)
  @returns {Promise<Object>} Rule sau khi cập nhật trạng thái
- @description Lấy danh sách rules đang hoạt động trực tiếp từ iptables trên máy chủ.
  @returns {Promise<Array>} Danh sách chain và rules từ iptables

## frontend/src/utils

### frontend/src/utils/constants.jsx

- @description Module chứa các hằng số cấu hình cho ứng dụng Firewall Monitor.
  Tập trung các giá trị cấu hình môi trường và các hằng số dùng chung.
  @module constants
- @description URL gốc của API backend. Ưu tiên biến môi trường VITE_API_URL,
  mặc định là http://localhost:5000/api nếu không được cấu hình.
  @constant {string}

## mysql/init

### mysql/init/01-init.sql

- ==============================================================================
- 01-init.sql – Script khởi tạo cơ sở dữ liệu Firewall Monitor
- ==============================================================================
- Mục đích:
- Tự động chạy khi container MySQL khởi động lần đầu tiên.
- Tạo database, đặt timezone, và tạo tất cả các bảng cần thiết.
- Các bảng:
- users           – Tài khoản người dùng hệ thống
- firewall_rules  – Danh sách rules tường lửa
- history_changes – Lịch sử thay đổi cấu hình
- agents          – Thông tin máy agent được giám sát
- attack_logs     – Nhật ký tấn công từ log analysis
- ==============================================================================
- Đặt timezone Việt Nam (UTC+7)
- ==============================================================================
- Bảng users – Tài khoản người dùng
- Lưu thông tin đăng nhập: username, password hash, role (admin/monitor).
- email dùng để nhận thông báo (tùy chọn).
- last_login ghi nhận thời điểm đăng nhập gần nhất.
- ==============================================================================
- ==============================================================================
- Bảng firewall_rules – Danh sách quy tắc tường lửa
- Mỗi rule tương ứng với một dòng iptables.
- Hỗ trợ INPUT, OUTPUT, FORWARD chain; TCP, UDP, ICMP, all protocol.
- source_ip/dest_ip: hỗ trợ CIDR notation (vd: 192.168.1.0/24).
- is_active: cho phép bật/tắt rule mà không cần xóa hoàn toàn.
- position: thứ tự ưu tiên của rule trong chain.
- ==============================================================================
- ==============================================================================
- Bảng history_changes – Lịch sử thay đổi cấu hình
- Ghi nhận mọi thao tác ADD, DELETE, UPDATE, FLUSH trên firewall_rules.
- rule_details lưu JSON snapshot của rule tại thời điểm thay đổi.
- Liên kết với users qua foreign key (xóa user → xóa lịch sử).
- ==============================================================================
- ==============================================================================
- Bảng agents – Thông tin máy agent được giám sát
- Lưu hostname, IP, trạng thái online/offline của các máy agent.
- last_heartbeat dùng để phát hiện agent mất kết nối.
- ==============================================================================
- ==============================================================================
- Bảng attack_logs – Nhật ký tấn công
- Lưu thông tin các cuộc tấn công được phát hiện từ log analysis.
- Mỗi bản ghi đại diện cho một nguồn tấn công (group by source_ip + port).
- packet_count: số lượng gói tin tấn công đã ghi nhận.
- first_seen/last_seen: khoảng thời gian hoạt động của attacker.
- Index trên (source_ip, last_seen) để tối ưu truy vấn top IP.
- ==============================================================================

## promtail

### promtail/promtail-config.yaml

- ==============================================================================
- promtail-config.yaml – Cấu hình Promtail (Log Agent cho Grafana Loki)
- ==============================================================================
- Mục đích:
- Promtail là agent thu thập log từ nhiều nguồn và đẩy lên Loki.
- Cấu hình này định nghĩa 2 job thu thập log:
- 1. docker: log từ tất cả Docker containers
- 2. syslog: log hệ thống từ /var/log/syslog
- Dữ liệu được gửi đến Loki tại http://loki:3100.
- ==============================================================================
- ─── Cấu hình server Promtail ─────────────────────────────────────────────────
- ─── Vị trí lưu trạng thái đọc file (tránh đọc lại log cũ khi restart) ───────
- ─── Điểm đích gửi log (Loki) ─────────────────────────────────────────────────
- ─── Cấu hình thu thập log (scrape_configs) ───────────────────────────────────
- Job 1: Thu thập log từ tất cả Docker containers
- Đọc từ /var/lib/docker/containers/*/*.log (stdout/stderr của containers)
- Job 2: Thu thập syslog của máy host (kernel, systemd, auth, ...)
- Đọc từ /var/log/syslog (log hệ thống chính trên Ubuntu/Debian)
- Job 3: Kernel log (iptables LOG rule output)

## scripts

### scripts/fw-cli.py

- ─── helpers ────────────────────────────────────────────────────────────────
- ─── CLI group ──────────────────────────────────────────────────────────────
- ─── auth commands ──────────────────────────────────────────────────────────
- ─── rule commands ──────────────────────────────────────────────────────────
- ─── monitor commands ───────────────────────────────────────────────────────
- API health
- iptables status
- Rule count
- Summary
- Auth status
- ─── testing / simulation ──────────────────────────────────────────────────
- Try hping3 first, fall back to nc
- ─── entry ──────────────────────────────────────────────────────────────────

