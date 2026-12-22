/**
 * TechGear - Mailer (nodemailer)
 *
 * Cấu hình qua biến môi trường (.env):
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM
 *
 * Khi chưa cấu hình SMTP_HOST:
 *   - Môi trường dev/test: không gửi thật, chỉ in nội dung email (kèm link/mã) ra console server.
 *   - Môi trường production: ghi log lỗi và ném lỗi để người vận hành phát hiện.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
const nodemailer = require('nodemailer');

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST);
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const port = parseInt(process.env.SMTP_PORT, 10) || 587;
  const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;

  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
      : undefined
  });
  return cachedTransporter;
}

function getFromAddress() {
  return process.env.MAIL_FROM || process.env.SMTP_USER || 'TechGear <no-reply@techgear.local>';
}

/**
 * Gửi email.
 * @param {{ to: string, subject: string, text: string, html?: string }} message
 */
async function sendMail(message) {
  const payload = { from: getFromAddress(), ...message };

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[Mailer] Chưa cấu hình SMTP_HOST - không thể gửi email trong môi trường production.');
    }
    // Dev fallback: hiển thị email trên console để kiểm thử mà không cần SMTP.
    console.log('\n================ [Mailer - DEV] Email không được gửi thật ================');
    console.log(`Tới     : ${payload.to}`);
    console.log(`Tiêu đề : ${payload.subject}`);
    console.log('--------------------------------------------------------------------------');
    console.log(payload.text);
    console.log('==========================================================================\n');
    return { dev: true };
  }

  return getTransporter().sendMail(payload);
}

/**
 * Kiểm tra kết nối SMTP (dùng khi khởi động hoặc debug).
 */
async function verifyConnection() {
  if (!isSmtpConfigured()) return false;
  await getTransporter().verify();
  return true;
}

module.exports = {
  sendMail,
  verifyConnection,
  isSmtpConfigured
};
