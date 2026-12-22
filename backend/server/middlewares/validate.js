/**
 * Request body and parameter validation utilities
 */

function validateRegister(req, res, next) {
  const { fullName, email, username, password } = req.body;

  if (!fullName || !fullName.trim()) {
    return res.status(400).json({ success: false, message: 'Họ và tên là trường bắt buộc.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email.trim())) {
    return res.status(400).json({ success: false, message: 'Địa chỉ email không đúng định dạng.' });
  }

  if (!username || username.trim().length < 3) {
    return res.status(400).json({ success: false, message: 'Tên đăng nhập phải có tối thiểu 3 ký tự.' });
  }

  if (!password || password.length < 6) {
    return res.status(400).json({ success: false, message: 'Mật khẩu phải có tối thiểu 6 ký tự.' });
  }

  next();
}

function validateLogin(req, res, next) {
  const { identifier, password } = req.body;
  if (!identifier || !identifier.trim() || !password) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập tài khoản và mật khẩu.' });
  }
  next();
}

/* --------------------------------------------------------------------------
   Quên mật khẩu (dùng chung cho luồng liên kết email và luồng OTP)
   -------------------------------------------------------------------------- */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TOKEN_REGEX = /^[a-f0-9]{64}$/;
const PASSWORD_MIN_LENGTH = 6;
const PASSWORD_MAX_LENGTH = 72; // bcrypt chỉ xét 72 byte đầu tiên

function checkEmail(email) {
  const clean = String(email || '').trim();
  if (!clean) return 'Vui lòng nhập địa chỉ email.';
  if (clean.length > 150 || !EMAIL_REGEX.test(clean)) return 'Địa chỉ email không đúng định dạng.';
  return null;
}

function checkNewPassword(newPassword, confirmPassword) {
  if (typeof newPassword !== 'string' || newPassword.length < PASSWORD_MIN_LENGTH) {
    return `Mật khẩu mới phải có tối thiểu ${PASSWORD_MIN_LENGTH} ký tự.`;
  }
  if (Buffer.byteLength(newPassword, 'utf8') > PASSWORD_MAX_LENGTH) {
    return `Mật khẩu mới không được dài quá ${PASSWORD_MAX_LENGTH} ký tự.`;
  }
  if (confirmPassword !== undefined && confirmPassword !== newPassword) {
    return 'Xác nhận mật khẩu mới không trùng khớp.';
  }
  return null;
}

function badRequest(res, message) {
  return res.status(400).json({ success: false, message });
}

// POST /api/auth/forgot-password (OTP) và POST /api/auth/password-reset/request (liên kết)
function validateForgotPassword(req, res, next) {
  const error = checkEmail(req.body.email);
  if (error) return badRequest(res, error);
  next();
}

// POST /api/auth/reset-password (OTP)
function validateResetPassword(req, res, next) {
  const { email, otp, newPassword, confirmPassword } = req.body;

  const emailError = checkEmail(email);
  if (emailError) return badRequest(res, emailError);

  if (!/^\d{6}$/.test(String(otp || '').trim())) {
    return badRequest(res, 'Mã xác nhận OTP phải gồm đúng 6 chữ số.');
  }

  const passwordError = checkNewPassword(newPassword, confirmPassword);
  if (passwordError) return badRequest(res, passwordError);
  next();
}

// POST /api/auth/password-reset/verify
function validateResetToken(req, res, next) {
  if (!RESET_TOKEN_REGEX.test(String(req.body.token || ''))) {
    return badRequest(res, 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.');
  }
  next();
}

// POST /api/auth/password-reset/confirm
function validateConfirmPasswordReset(req, res, next) {
  const { newPassword, confirmPassword } = req.body;
  const passwordError = checkNewPassword(newPassword, confirmPassword === undefined ? '' : confirmPassword);
  if (passwordError) return badRequest(res, passwordError);
  return validateResetToken(req, res, next);
}

function validateOrder(req, res, next) {
  const { customerName, customerPhone, customerEmail, shippingAddress, items, paymentMethod } = req.body;

  if (!customerName || !customerName.trim()) {
    return res.status(400).json({ success: false, message: 'Vui lòng cung cấp họ tên người nhận hàng.' });
  }

  const phoneClean = (customerPhone || '').replace(/\s+/g, '');
  if (!phoneClean || !/^[0-9]{10,11}$/.test(phoneClean)) {
    return res.status(400).json({ success: false, message: 'Số điện thoại người nhận không hợp lệ (10 - 11 chữ số).' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!customerEmail || !emailRegex.test(customerEmail.trim())) {
    return res.status(400).json({ success: false, message: 'Địa chỉ email liên hệ không đúng định dạng.' });
  }

  if (!shippingAddress || !shippingAddress.trim()) {
    return res.status(400).json({ success: false, message: 'Vui lòng cung cấp địa chỉ nhận hàng cụ thể.' });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Giỏ hàng không có sản phẩm nào.' });
  }

  for (const item of items) {
    if (!item.productId || isNaN(item.quantity) || parseInt(item.quantity, 10) <= 0) {
      return res.status(400).json({ success: false, message: 'Dữ liệu sản phẩm trong đơn hàng không hợp lệ.' });
    }
  }

  if (paymentMethod && !['COD', 'VNPAY'].includes(paymentMethod)) {
    return res.status(400).json({ success: false, message: 'Phương thức thanh toán không được hỗ trợ.' });
  }

  next();
}

module.exports = {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateResetToken,
  validateConfirmPasswordReset,
  validateOrder
};
