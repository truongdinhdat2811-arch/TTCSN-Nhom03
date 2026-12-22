const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const mailer = require('../config/mailer');
const { JWT_SECRET } = require('../middlewares/auth');

/* ==========================================================================
   PASSWORD RESET CONFIG
   ========================================================================== */
const PASSWORD_RESET_TTL_MINUTES = parseInt(process.env.PASSWORD_RESET_TTL_MINUTES, 10) || 15;
const RESET_REQUEST_COOLDOWN_SECONDS = 60; // Chống spam email cho cùng một tài khoản
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;

const GENERIC_LINK_MESSAGE = 'Nếu email này đã được đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (kể cả mục Thư rác).';
const GENERIC_OTP_MESSAGE = 'Nếu email này đã được đăng ký, chúng tôi đã gửi mã xác nhận gồm 6 chữ số. Vui lòng kiểm tra hộp thư (kể cả mục Thư rác).';
const INVALID_TOKEN_MESSAGE = 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.';
const INVALID_OTP_MESSAGE = 'Mã xác nhận không hợp lệ hoặc đã hết hạn. Vui lòng kiểm tra lại hoặc yêu cầu mã mới.';

let passwordResetTablesReady = null;

/**
 * Tự tạo bảng nếu DB cũ chưa chạy migration (giữ cách làm sẵn có của dự án).
 */
async function ensurePasswordResetTables() {
  if (!passwordResetTablesReady) {
    passwordResetTablesReady = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS password_resets (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          otp_hash VARCHAR(255) NOT NULL,
          expires_at DATETIME NOT NULL,
          attempts INT NOT NULL DEFAULT 0,
          used_at DATETIME NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
          INDEX idx_password_resets_user_active (user_id, used_at, expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await db.query(`
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          token_hash CHAR(64) NOT NULL,
          expires_at DATETIME NOT NULL,
          used_at DATETIME NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_password_reset_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
          UNIQUE KEY uq_password_reset_tokens_hash (token_hash),
          INDEX idx_password_reset_tokens_user (user_id, used_at, expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    })().catch((err) => {
      passwordResetTablesReady = null;
      throw err;
    });
  }
  return passwordResetTablesReady;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function maskEmail(email) {
  const [localPart = '', domain = ''] = String(email || '').split('@');
  if (!domain) return email;
  if (localPart.length <= 2) return `${localPart[0] || '*'}***@${domain}`;
  return `${localPart.slice(0, 2)}***@${domain}`;
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function findUserByEmail(email) {
  const rows = await db.query(`
    SELECT id, full_name, email, username, status
    FROM users
    WHERE LOWER(email) = ?
    LIMIT 1
  `, [normalizeEmail(email)]);
  return rows[0] || null;
}

/**
 * URL gốc dùng để tạo link trong email.
 * Bắt buộc APP_URL ở production để tránh tấn công giả mạo Host header (reset link poisoning).
 */
function getAppBaseUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Thiếu biến môi trường APP_URL - không thể tạo liên kết đặt lại mật khẩu.');
  }
  return `${req.protocol}://${req.get('host')}`;
}

/**
 * Gửi email ở nền: không làm chậm phản hồi và không để lỗi SMTP lộ ra phía client
 * (giúp thời gian phản hồi giống nhau dù email có tồn tại hay không).
 */
function sendMailInBackground(message) {
  Promise.resolve()
    .then(() => mailer.sendMail(message))
    .catch((err) => {
      console.error('[Mailer] Gửi email thất bại:', err && err.message ? err.message : err);
    });
}

function emailLayout(title, bodyHtml) {
  return `
  <div style="background:#f1f5f9;padding:32px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="background:#2563eb;padding:20px 28px;">
        <span style="font-size:22px;font-weight:700;color:#ffffff;">Tech</span><span style="font-size:22px;font-weight:700;color:#bfdbfe;">Gear</span>
      </div>
      <div style="padding:28px;">
        <h2 style="margin:0 0 16px;font-size:20px;color:#0f172a;">${title}</h2>
        ${bodyHtml}
      </div>
      <div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        Email này được gửi tự động từ TechGear. Vui lòng không trả lời email này.
      </div>
    </div>
  </div>`;
}

function buildResetLinkEmail(user, resetUrl) {
  const name = escapeHtml(user.full_name || user.username);
  const safeUrl = escapeHtml(resetUrl);
  return {
    to: user.email,
    subject: 'TechGear - Đặt lại mật khẩu tài khoản',
    text: [
      `Xin chào ${user.full_name || user.username},`,
      '',
      'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản TechGear của bạn.',
      `Mở liên kết sau để đặt mật khẩu mới (hiệu lực trong ${PASSWORD_RESET_TTL_MINUTES} phút, chỉ dùng được một lần):`,
      '',
      resetUrl,
      '',
      'Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu hiện tại của bạn vẫn giữ nguyên.'
    ].join('\n'),
    html: emailLayout('Đặt lại mật khẩu', `
      <p style="margin:0 0 12px;line-height:1.6;">Xin chào <strong>${name}</strong>,</p>
      <p style="margin:0 0 20px;line-height:1.6;">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản TechGear của bạn. Nhấn nút bên dưới để tạo mật khẩu mới.</p>
      <p style="margin:0 0 24px;text-align:center;">
        <a href="${safeUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 28px;border-radius:10px;">Đặt lại mật khẩu</a>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#475569;line-height:1.6;">Liên kết có hiệu lực trong <strong>${PASSWORD_RESET_TTL_MINUTES} phút</strong> và chỉ sử dụng được <strong>một lần</strong>.</p>
      <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.6;">Nếu nút không hoạt động, hãy sao chép liên kết sau vào trình duyệt:<br><span style="word-break:break-all;color:#2563eb;">${safeUrl}</span></p>
      <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.</p>
    `)
  };
}

function buildOtpEmail(user, otp) {
  const name = escapeHtml(user.full_name || user.username);
  return {
    to: user.email,
    subject: `TechGear - Mã xác nhận đặt lại mật khẩu: ${otp}`,
    text: [
      `Xin chào ${user.full_name || user.username},`,
      '',
      `Mã xác nhận đặt lại mật khẩu TechGear của bạn là: ${otp}`,
      `Mã có hiệu lực trong ${PASSWORD_RESET_TTL_MINUTES} phút. Không chia sẻ mã này với bất kỳ ai.`,
      '',
      'Nếu bạn không yêu cầu, hãy bỏ qua email này.'
    ].join('\n'),
    html: emailLayout('Mã xác nhận đặt lại mật khẩu', `
      <p style="margin:0 0 12px;line-height:1.6;">Xin chào <strong>${name}</strong>,</p>
      <p style="margin:0 0 16px;line-height:1.6;">Mã xác nhận đặt lại mật khẩu của bạn là:</p>
      <p style="margin:0 0 20px;text-align:center;">
        <span style="display:inline-block;font-family:'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#2563eb;background:#eff6ff;border:1px dashed #93c5fd;border-radius:12px;padding:12px 22px;">${otp}</span>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#475569;line-height:1.6;">Mã có hiệu lực trong <strong>${PASSWORD_RESET_TTL_MINUTES} phút</strong>. Không chia sẻ mã này với bất kỳ ai, kể cả nhân viên TechGear.</p>
      <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.</p>
    `)
  };
}

function buildPasswordChangedEmail(user) {
  const name = escapeHtml(user.full_name || user.username);
  return {
    to: user.email,
    subject: 'TechGear - Mật khẩu của bạn vừa được thay đổi',
    text: [
      `Xin chào ${user.full_name || user.username},`,
      '',
      'Mật khẩu tài khoản TechGear của bạn vừa được đặt lại thành công.',
      'Nếu không phải bạn thực hiện, hãy liên hệ bộ phận hỗ trợ TechGear ngay lập tức.'
    ].join('\n'),
    html: emailLayout('Mật khẩu đã được thay đổi', `
      <p style="margin:0 0 12px;line-height:1.6;">Xin chào <strong>${name}</strong>,</p>
      <p style="margin:0 0 12px;line-height:1.6;">Mật khẩu tài khoản TechGear của bạn vừa được đặt lại thành công.</p>
      <p style="margin:0;font-size:13px;color:#b91c1c;line-height:1.6;">Nếu không phải bạn thực hiện, hãy liên hệ bộ phận hỗ trợ TechGear ngay lập tức.</p>
    `)
  };
}

/**
 * Trả về true nếu tài khoản vừa yêu cầu gần đây (trong thời gian chờ) ở bảng chỉ định.
 */
async function isInCooldown(table, userId) {
  const rows = await db.query(
    `SELECT id FROM ${table}
     WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? SECOND)
     LIMIT 1`,
    [userId, RESET_REQUEST_COOLDOWN_SECONDS]
  );
  return rows.length > 0;
}

/* ==========================================================================
   SESSION / JWT
   ========================================================================== */
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
};

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      username: user.username
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * Register a new customer
 */
async function register(req, res, next) {
  try {
    const { fullName, email, username, phone, address, password } = req.body;

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();

    // Check if email or username already exists
    const existing = await db.query(
      'SELECT id, email, username FROM users WHERE email = ? OR username = ? LIMIT 1',
      [cleanEmail, cleanUsername]
    );

    if (existing.length > 0) {
      if (existing[0].email.toLowerCase() === cleanEmail) {
        return res.status(409).json({ success: false, message: 'Địa chỉ email này đã được sử dụng.' });
      }
      return res.status(409).json({ success: false, message: 'Tên đăng nhập này đã có người sử dụng.' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Insert new customer (role_id = 2)
    const result = await db.query(`
      INSERT INTO users (role_id, full_name, email, username, phone, address, password_hash, status)
      VALUES (2, ?, ?, ?, ?, ?, ?, 'active')
    `, [fullName.trim(), cleanEmail, cleanUsername, phone ? phone.trim() : null, address ? address.trim() : null, passwordHash]);

    const newUser = {
      id: result.insertId,
      role: 'customer',
      role_id: 2,
      fullName: fullName.trim(),
      email: cleanEmail,
      username: cleanUsername,
      phone: phone ? phone.trim() : '',
      address: address ? address.trim() : '',
      status: 'active'
    };

    const token = generateToken(newUser);
    res.cookie('token', token, COOKIE_OPTIONS);

    res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công!',
      user: newUser,
      token
    });
  } catch (error) {
    next(error);
  }
}

/**
 * User login
 */
async function login(req, res, next) {
  try {
    const { identifier, password } = req.body;
    const cleanId = identifier.trim().toLowerCase();

    const users = await db.query(`
      SELECT u.id, u.role_id, r.name AS role, u.full_name, u.email, u.username, u.phone, u.address, u.password_hash, u.status
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE LOWER(u.email) = ? OR LOWER(u.username) = ?
      LIMIT 1
    `, [cleanId, cleanId]);

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác.'
      });
    }

    const user = users[0];

    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên. Vui lòng liên hệ tổng đài hỗ trợ.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác.'
      });
    }

    const safeUser = {
      id: user.id,
      role: user.role,
      role_id: user.role_id,
      fullName: user.full_name,
      email: user.email,
      username: user.username,
      phone: user.phone || '',
      address: user.address || '',
      status: user.status
    };

    const token = generateToken(safeUser);
    res.cookie('token', token, COOKIE_OPTIONS);

    res.json({
      success: true,
      message: 'Đăng nhập thành công!',
      user: safeUser,
      token
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Logout
 */
function logout(req, res) {
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax' });
  res.json({
    success: true,
    message: 'Đăng xuất tài khoản thành công.'
  });
}

/**
 * Get current authenticated user profile
 */
async function me(req, res) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập.' });
  }
  res.json({
    success: true,
    user: {
      id: req.user.id,
      role: req.user.role,
      role_id: req.user.role_id,
      fullName: req.user.full_name,
      email: req.user.email,
      username: req.user.username,
      phone: req.user.phone || '',
      address: req.user.address || '',
      status: req.user.status
    }
  });
}

/**
 * Update personal profile
 */
async function updateProfile(req, res, next) {
  try {
    const { fullName, phone, address } = req.body;

    if (!fullName || !fullName.trim()) {
      return res.status(400).json({ success: false, message: 'Họ và tên không được để trống.' });
    }

    await db.query(`
      UPDATE users
      SET full_name = ?, phone = ?, address = ?
      WHERE id = ?
    `, [fullName.trim(), phone ? phone.trim() : null, address ? address.trim() : null, req.user.id]);

    const updatedUsers = await db.query(`
      SELECT u.id, u.role_id, r.name AS role, u.full_name, u.email, u.username, u.phone, u.address, u.status
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = ?
    `, [req.user.id]);

    const safeUser = updatedUsers[0];

    res.json({
      success: true,
      message: 'Cập nhật thông tin thành công!',
      user: {
        id: safeUser.id,
        role: safeUser.role,
        fullName: safeUser.full_name,
        email: safeUser.email,
        username: safeUser.username,
        phone: safeUser.phone || '',
        address: safeUser.address || '',
        status: safeUser.status
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Change account password
 */
async function changePassword(req, res, next) {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp mật khẩu cũ và mật khẩu mới.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
    }

    const rows = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    const isMatch = await bcrypt.compare(oldPassword, rows[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác.' });
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    res.json({
      success: true,
      message: 'Đổi mật khẩu thành công!'
    });
  } catch (error) {
    next(error);
  }
}

/* ==========================================================================
   QUÊN MẬT KHẨU - CÁCH 1: LIÊN KẾT QUA EMAIL
   ========================================================================== */

/**
 * POST /api/auth/password-reset/request  { email }
 * Luôn trả về cùng một thông báo, không tiết lộ email có tồn tại hay không.
 */
async function requestPasswordResetLink(req, res, next) {
  try {
    await ensurePasswordResetTables();

    const user = await findUserByEmail(req.body.email);

    if (user && user.status === 'active' && !(await isInCooldown('password_reset_tokens', user.id))) {
      // Token ngẫu nhiên 256-bit; DB chỉ lưu SHA-256 của token.
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashResetToken(rawToken);

      await db.transaction(async (conn) => {
        // Vô hiệu hóa các link cũ chưa dùng, dọn token đã hết hạn quá 1 ngày.
        await conn.query(
          'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
          [user.id]
        );
        await conn.query(
          'DELETE FROM password_reset_tokens WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)'
        );
        await conn.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
           VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
          [user.id, tokenHash, PASSWORD_RESET_TTL_MINUTES]
        );
      });

      const resetUrl = `${getAppBaseUrl(req)}/reset-password.html?token=${rawToken}`;
      sendMailInBackground(buildResetLinkEmail(user, resetUrl));
    }

    res.json({
      success: true,
      message: GENERIC_LINK_MESSAGE,
      expiresInMinutes: PASSWORD_RESET_TTL_MINUTES
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Tìm token còn hiệu lực (chưa dùng, chưa hết hạn, tài khoản đang hoạt động).
 */
async function findActiveResetToken(rawToken, conn = null) {
  const sql = `
    SELECT t.id, t.user_id, t.expires_at, u.email, u.full_name, u.username, u.status
    FROM password_reset_tokens t
    JOIN users u ON u.id = t.user_id
    WHERE t.token_hash = ? AND t.used_at IS NULL AND t.expires_at > NOW()
    LIMIT 1
    ${conn ? 'FOR UPDATE' : ''}
  `;
  const params = [hashResetToken(rawToken)];
  const rows = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
  const record = rows[0];
  if (!record || record.status !== 'active') return null;
  return record;
}

/**
 * POST /api/auth/password-reset/verify  { token }
 * Kiểm tra link trước khi hiển thị form đặt mật khẩu mới.
 */
async function verifyPasswordResetToken(req, res, next) {
  try {
    await ensurePasswordResetTables();

    const record = await findActiveResetToken(req.body.token);
    if (!record) {
      return res.status(400).json({ success: false, valid: false, message: INVALID_TOKEN_MESSAGE });
    }

    res.json({
      success: true,
      valid: true,
      maskedEmail: maskEmail(record.email),
      expiresAt: new Date(record.expires_at).toISOString()
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/password-reset/confirm  { token, newPassword, confirmPassword }
 */
async function confirmPasswordReset(req, res, next) {
  try {
    await ensurePasswordResetTables();

    const { token, newPassword } = req.body;

    // Kiểm tra nhanh trước khi tốn CPU cho bcrypt.
    if (!(await findActiveResetToken(token))) {
      return res.status(400).json({ success: false, message: INVALID_TOKEN_MESSAGE });
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    // Khóa bản ghi token trong transaction để đảm bảo chỉ dùng được một lần.
    const updatedUser = await db.transaction(async (conn) => {
      const record = await findActiveResetToken(token, conn);
      if (!record) return null;

      await conn.query(
        'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [record.user_id]
      );
      await conn.query(
        'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [record.user_id]
      );
      await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, record.user_id]);
      return record;
    });

    if (!updatedUser) {
      return res.status(400).json({ success: false, message: INVALID_TOKEN_MESSAGE });
    }

    sendMailInBackground(buildPasswordChangedEmail(updatedUser));

    res.json({
      success: true,
      message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.'
    });
  } catch (error) {
    next(error);
  }
}

/* ==========================================================================
   QUÊN MẬT KHẨU - CÁCH 2: MÃ OTP 6 SỐ QUA EMAIL
   ========================================================================== */

/**
 * POST /api/auth/forgot-password  { email }
 * Gửi mã OTP 6 số qua email. Luôn trả về cùng một thông báo.
 */
async function forgotPassword(req, res, next) {
  try {
    await ensurePasswordResetTables();

    const user = await findUserByEmail(req.body.email);

    if (user && user.status === 'active' && !(await isInCooldown('password_resets', user.id))) {
      const otp = crypto.randomInt(100000, 1000000).toString();
      const otpHash = await bcrypt.hash(otp, BCRYPT_ROUNDS);

      await db.transaction(async (conn) => {
        await conn.query(
          'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
          [user.id]
        );
        await conn.query(
          `INSERT INTO password_resets (user_id, otp_hash, expires_at)
           VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
          [user.id, otpHash, PASSWORD_RESET_TTL_MINUTES]
        );
      });

      sendMailInBackground(buildOtpEmail(user, otp));
    }

    res.json({
      success: true,
      message: GENERIC_OTP_MESSAGE,
      expiresInMinutes: PASSWORD_RESET_TTL_MINUTES
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/reset-password  { email, otp, newPassword, confirmPassword }
 * Mọi trường hợp thất bại đều trả về cùng một thông báo để không lộ thông tin tài khoản.
 */
async function resetPassword(req, res, next) {
  try {
    await ensurePasswordResetTables();

    const { email, otp, newPassword } = req.body;
    const cleanOtp = String(otp).trim();
    const invalid = () => res.status(400).json({ success: false, message: INVALID_OTP_MESSAGE });

    const user = await findUserByEmail(email);
    if (!user || user.status !== 'active') return invalid();

    const resets = await db.query(`
      SELECT id, otp_hash, attempts
      FROM password_resets
      WHERE user_id = ? AND used_at IS NULL AND expires_at > NOW()
      ORDER BY id DESC
      LIMIT 1
    `, [user.id]);

    if (resets.length === 0) return invalid();

    const resetRecord = resets[0];
    if (resetRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await db.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [resetRecord.id]);
      return invalid();
    }

    const isMatch = await bcrypt.compare(cleanOtp, resetRecord.otp_hash);
    if (!isMatch) {
      const nextAttempts = resetRecord.attempts + 1;
      const exhausted = nextAttempts >= MAX_OTP_ATTEMPTS;
      await db.query(
        'UPDATE password_resets SET attempts = ?, used_at = CASE WHEN ? THEN NOW() ELSE used_at END WHERE id = ?',
        [nextAttempts, exhausted ? 1 : 0, resetRecord.id]
      );
      return invalid();
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const updated = await db.transaction(async (conn) => {
      const [claimResult] = await conn.query(
        'UPDATE password_resets SET used_at = NOW() WHERE id = ? AND used_at IS NULL AND expires_at > NOW()',
        [resetRecord.id]
      );
      if (!claimResult || claimResult.affectedRows !== 1) {
        return false;
      }
      await conn.query(
        'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [user.id]
      );
      await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
      return true;
    });

    if (!updated) return invalid();

    sendMailInBackground(buildPasswordChangedEmail(user));

    res.json({
      success: true,
      message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  updateProfile,
  changePassword,
  requestPasswordResetLink,
  verifyPasswordResetToken,
  confirmPasswordReset,
  forgotPassword,
  resetPassword,
  // Xuất để phục vụ kiểm thử
  _internals: { hashResetToken, PASSWORD_RESET_TTL_MINUTES }
};
