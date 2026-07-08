
CREATE DATABASE IF NOT EXISTS firewall_monitor;
USE firewall_monitor;

SET GLOBAL time_zone = '+07:00';

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'monitor') DEFAULT 'admin',
  email VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP NULL
);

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

CREATE TABLE IF NOT EXISTS history_changes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  action_type ENUM('ADD', 'DELETE', 'UPDATE', 'FLUSH') NOT NULL,
  rule_details JSON NOT NULL,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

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
