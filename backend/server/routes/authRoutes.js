const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateToken } = require('../middlewares/auth');
const {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateResetToken,
  validateConfirmPasswordReset
} = require('../middlewares/validate');

router.post('/register', validateRegister, authController.register);
router.post('/login', validateLogin, authController.login);

// Quên mật khẩu - Cách 1: liên kết đặt lại mật khẩu gửi qua email
router.post('/password-reset/request', validateForgotPassword, authController.requestPasswordResetLink);
router.post('/password-reset/verify', validateResetToken, authController.verifyPasswordResetToken);
router.post('/password-reset/confirm', validateConfirmPasswordReset, authController.confirmPasswordReset);

// Quên mật khẩu - Cách 2: mã OTP 6 số gửi qua email
router.post('/forgot-password', validateForgotPassword, authController.forgotPassword);
router.post('/reset-password', validateResetPassword, authController.resetPassword);

router.post('/logout', authController.logout);
router.get('/me', authenticateToken, authController.me);
router.put('/profile', authenticateToken, authController.updateProfile);
router.put('/password', authenticateToken, authController.changePassword);

module.exports = router;
