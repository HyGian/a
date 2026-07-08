import { register, login, changePassword } from '../services/mysqlService.js';
import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';

function getHostUsers() {
  const passwdPath = '/host-passwd';
  if (!existsSync(passwdPath)) return [];
  try {
    const passwd = readFileSync(passwdPath, 'utf8');
    const users = [];
    for (const line of passwd.split('\n')) {
      const fields = line.split(':');
      if (fields.length < 7) continue;
      const uid = parseInt(fields[2]);
      if (uid >= 1000 && uid < 65534) {
        users.push(fields[0]);
      }
    }
    return users;
  } catch { return []; }
}

function verifyYescrypt(password, hash) {
  try {
    const result = execSync(
      `python3 -c "
import ctypes, sys
lib = ctypes.CDLL('/usr/local/lib/libcrypt.so.2')
lib.crypt.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
lib.crypt.restype = ctypes.c_char_p
h = sys.stdin.readline().rstrip('\\n').encode()
p = sys.stdin.readline().rstrip('\\n').encode()
r = lib.crypt(p, h)
sys.stdout.write('MATCH' if r and r.decode() == h.decode() else 'NOMATCH')
"`,
      {
        timeout: 10000,
        encoding: 'utf8',
        input: hash + '\n' + password + '\n',
        stdio: ['pipe', 'pipe', 'pipe']
      }
    ).trim();
    return result === 'MATCH';
  } catch {
    return false;
  }
}

function verifyHostPassword(password) {
  const shadowPath = '/host-shadow';
  if (!existsSync(shadowPath)) return false;

  const realUsers = getHostUsers();
  if (realUsers.length === 0) return false;

  try {
    const shadow = readFileSync(shadowPath, 'utf8');
    const shadowLines = shadow.split('\n');

    for (const line of shadowLines) {
      const [user, hash] = line.split(':');
      if (!realUsers.includes(user)) continue;
      if (!hash || hash === 'x' || hash === '!' || hash === '*') continue;

      const parts = hash.split('$');
      if (parts.length < 4) continue;

      const hashType = parts[1];
      let mode;

      if (hashType === 'y') {
        if (verifyYescrypt(password, hash)) return true;
        continue;
      }

      if (hashType === '6') mode = 'sha512';
      else if (hashType === '5') mode = 'sha256';
      else if (hashType === '1') mode = 'md5';
      else if (hashType === '2a' || hashType === '2b' || hashType === '2y') {
        continue;
      }
      else continue;

      const rawSalt = parts[2];

      try {
        const generated = execSync(
          `mkpasswd -m ${mode} -S '${rawSalt}' -P 0`,
          {
            timeout: 5000,
            encoding: 'utf8',
            input: password + '\n',
            stdio: ['pipe', 'pipe', 'ignore']
          }
        ).trim();

        if (generated === hash) return true;
      } catch {}
    }
    return false;
  } catch (e) {
    console.warn('verifyHostPassword error:', e.message?.slice(0, 80));
    return false;
  }
}

export async function registerController(req, res) {
  try {
    const { username, password, email, role, masterPassword } = req.body;

    if (!masterPassword) {
      return res.status(403).json({ message: 'Yêu cầu mật khẩu máy Linux' });
    }
    if (!verifyHostPassword(masterPassword)) {
      return res.status(403).json({ message: 'Mật khẩu máy Linux không đúng' });
    }

    const userId = await register({ username, password, email, role });
    res.status(201).json({ message: 'Đăng ký thành công', userId });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
}

export async function loginController(req, res) {
  try {
    const { username, password } = req.body;
    const result = await login(username, password);
    res.json({ token: result.token, user: result.user });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
}

export async function changePasswordController(req, res) {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) return res.status(400).json({ message: 'Vui lòng nhập đầy đủ mật khẩu cũ và mới' });
    if (newPassword.length < 4) return res.status(400).json({ message: 'Mật khẩu mới phải ít nhất 4 ký tự' });
    await changePassword(req.user.id, oldPassword, newPassword);
    res.json({ message: 'Đổi mật khẩu thành công' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}
