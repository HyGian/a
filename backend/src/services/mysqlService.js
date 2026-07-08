import { pool } from '../config/database.js';
import bcrypt from 'bcryptjs';
import { signToken } from '../config/jwt.js';

const BCRYPT_SALT = 10;

export async function register({ username, password, email, role = 'admin' }) {
  const passwordHash = bcrypt.hashSync(password, BCRYPT_SALT);
  const [result] = await pool.query(
    'INSERT INTO users (username, password_hash, role, email) VALUES (?, ?, ?, ?)',
    [username, passwordHash, role, email]
  );
  return result.insertId;
}

export async function login(username, password) {
  const [rows] = await pool.query('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
  const user = rows[0];
  if (!user) throw new Error('Invalid username or password');
  const match = bcrypt.compareSync(password, user.password_hash);
  if (!match) throw new Error('Invalid username or password');
  await pool.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
  const token = signToken({ id: user.id, username: user.username, role: user.role });
  const { password_hash, ...safeUser } = user;
  return { token, user: safeUser };
}

export async function changePassword(userId, oldPassword, newPassword) {
  const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!rows[0]) throw new Error('Không tìm thấy người dùng');
  const match = bcrypt.compareSync(oldPassword, rows[0].password_hash);
  if (!match) throw new Error('Mật khẩu cũ không đúng');
  const newHash = bcrypt.hashSync(newPassword, BCRYPT_SALT);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);
  return true;
}
