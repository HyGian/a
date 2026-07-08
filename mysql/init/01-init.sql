-- ==============================================================================
-- 01-init.sql – Script khởi tạo cơ sở dữ liệu Firewall Monitor
-- ==============================================================================
-- Mục đích:
--   Tự động chạy khi container MySQL khởi động lần đầu tiên.
--   Tạo database, đặt timezone, và tạo tất cả các bảng cần thiết.
--
-- Các bảng:
--   users           – Tài khoản người dùng hệ thống
--   firewall_rules  – Danh sách rules tường lửa
--   history_changes – Lịch sử thay đổi cấu hình
--   agents          – Thông tin máy agent được giám sát
--   attack_logs     – Nhật ký tấn công từ log analysis
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS firewall_monitor;
USE firewall_monitor;

-- Đặt timezone Việt Nam (UTC+7)
SET GLOBAL time_zone = '+07:00';

-- ==============================================================================
-- Bảng users – Tài khoản người dùng
--   Lưu thông tin đăng nhập: username, password hash, role (admin/monitor).
--   email dùng để nhận thông báo (tùy chọn).
--   last_login ghi nhận thời điểm đăng nhập gần nhất.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'monitor') DEFAULT 'admin',
  email VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP NULL
);

-- ==============================================================================
-- Bảng firewall_rules – Danh sách quy tắc tường lửa
--   Mỗi rule tương ứng với một dòng iptables.
--   Hỗ trợ INPUT, OUTPUT, FORWARD chain; TCP, UDP, ICMP, all protocol.
--   source_ip/dest_ip: hỗ trợ CIDR notation (vd: 192.168.1.0/24).
--   is_active: cho phép bật/tắt rule mà không cần xóa hoàn toàn.
--   position: thứ tự ưu tiên của rule trong chain.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS firewall_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL DEFAULT 1,
  chain ENUM('INPUT', 'OUTPUT', 'FORWARD') NOT NULL,
  source_ip VARCHAR(45) DEFAULT '0.0.0.0/0',
  dest_ip VARCHAR(45) DEFAULT '0.0.0.0/0',
  protocol ENUM('tcp', 'udp', 'icmp', 'all') DEFAULT 'all',
  port INT DEFAULT NULL,
  action ENUM('ACCEPT', 'DROP', 'REJECT') NOT NULL DEFAULT 'ACCEPT',
  position INT DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id)
);

-- ==============================================================================
-- Bảng history_changes – Lịch sử thay đổi cấu hình
--   Ghi nhận mọi thao tác ADD, DELETE, UPDATE, FLUSH trên firewall_rules.
--   rule_details lưu JSON snapshot của rule tại thời điểm thay đổi.
--   Liên kết với users qua foreign key (xóa user → xóa lịch sử).
-- ==============================================================================
CREATE TABLE IF NOT EXISTS history_changes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  action_type ENUM('ADD', 'DELETE', 'UPDATE', 'FLUSH') NOT NULL,
  rule_details JSON NOT NULL,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ==============================================================================
-- Bảng agents – Thông tin máy agent được giám sát
--   Lưu hostname, IP, trạng thái online/offline của các máy agent.
--   last_heartbeat dùng để phát hiện agent mất kết nối.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS agents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hostname VARCHAR(100) NOT NULL,
  ip VARCHAR(45),
  user_id INT NOT NULL,
  status ENUM('online','offline') DEFAULT 'online',
  last_heartbeat TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ==============================================================================
-- Bảng attack_logs – Nhật ký tấn công
--   Lưu thông tin các cuộc tấn công được phát hiện từ log analysis.
--   Mỗi bản ghi đại diện cho một nguồn tấn công (group by source_ip + port).
--   packet_count: số lượng gói tin tấn công đã ghi nhận.
--   first_seen/last_seen: khoảng thời gian hoạt động của attacker.
--   Index trên (source_ip, last_seen) để tối ưu truy vấn top IP.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS attack_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  source_ip VARCHAR(45) NOT NULL,
  dest_ip VARCHAR(45) DEFAULT '0.0.0.0/0',
  port INT DEFAULT NULL,
  protocol VARCHAR(10) DEFAULT 'tcp',
  attack_type VARCHAR(50) NOT NULL,
  packet_count INT DEFAULT 1,
  first_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_source_ip_last_seen (source_ip, last_seen)
);
