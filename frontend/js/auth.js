/**
 * TechGear - Authentication Service
 * Communicates with backend REST API and handles session state.
 */

const AUTH_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AuthService = {
  currentUser: null,
  isInitialized: false,
  initializationPromise: null,

  /**
   * Initialize and restore current session from backend API
   */
  async init() {
    if (this.isInitialized) return this.currentUser;
    if (this.initializationPromise) return this.initializationPromise;

    this.initializationPromise = (async () => {
      let user = null;
      try {
        user = await window.Api.getMe();
      } catch (e) {
        user = null;
      }

      // A concurrent login/register/logout may complete while /me is pending.
      // Keep that newer session instead of overwriting it with a stale response.
      if (!this.isInitialized) this.currentUser = user;
      this.isInitialized = true;
      return this.currentUser;
    })();

    try {
      return await this.initializationPromise;
    } finally {
      this.initializationPromise = null;
    }
  },

  /**
   * Log in user with username/email and password via API
   */
  async login(identifier, password) {
    if (!identifier || !password) {
      throw new Error('Vui lòng nhập đầy đủ tài khoản và mật khẩu!');
    }

    const user = await window.Api.login(identifier, password);

    this.currentUser = user;
    try {
      localStorage.setItem('webbanmt_current_user', JSON.stringify(user));
      sessionStorage.removeItem('webbanmt_admin_store_view');
    } catch (e) {}
    this.isInitialized = true;
    return user;
  },

  /**
   * Register a new customer via API
   */
  async register(userData) {
    const { fullName, email, username, phone, password, confirmPassword } = userData;

    if (!fullName || !email || !password) {
      throw new Error('Vui lòng điền đầy đủ các thông tin bắt buộc (*)');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error('Địa chỉ email không đúng định dạng!');
    }

    if (password.length < 6) {
      throw new Error('Mật khẩu phải có độ dài tối thiểu 6 ký tự!');
    }

    if (password !== confirmPassword) {
      throw new Error('Xác nhận mật khẩu không trùng khớp!');
    }

    const user = await window.Api.register(userData);
    this.currentUser = user;
    this.isInitialized = true;
    return user;
  },

  /**
   * Logout user
   */
  async logout() {
    try {
      await window.Api.logout();
    } catch (e) {}
    try {
      localStorage.removeItem('webbanmt_current_user');
      sessionStorage.removeItem('webbanmt_token');
      sessionStorage.removeItem('webbanmt_admin_store_view');
    } catch (e) {}
    this.currentUser = null;
    this.isInitialized = true;
    window.location.reload();
  },

  getCurrentUser() {
    return this.currentUser;
  },

  isAuthenticated() {
    return !!this.currentUser;
  },

  isAdmin() {
    return this.currentUser && this.currentUser.role === 'admin';
  },

  /**
   * Route Guard: Require login
   */
  async requireAuth(redirectTo = 'login.html') {
    await this.init();
    if (!this.isAuthenticated()) {
      const currentUrl = encodeURIComponent(window.location.href);
      window.location.href = `${redirectTo}?redirect=${currentUrl}`;
      return false;
    }
    return true;
  },

  /**
   * Route Guard: Require Admin access
   */
  async requireAdmin(redirectTo = '../login.html') {
    await this.init();
    if (!this.isAdmin()) {
      alert('Khu vực dành riêng cho Quản trị viên! Vui lòng đăng nhập bằng tài khoản có quyền quản trị.');
      const currentUrl = encodeURIComponent(window.location.href);
      window.location.href = `${redirectTo}?redirect=${currentUrl}`;
      return false;
    }
    return true;
  },

  /**
   * Update Profile Information via API
   */
  async updateProfile({ fullName, phone, address }) {
    if (!fullName || fullName.trim().length === 0) {
      throw new Error('Họ và tên không được để trống!');
    }

    const user = await window.Api.updateProfile({ fullName, phone, address });
    this.currentUser = user;
    return user;
  },

  /**
   * Change Password via API
   */
  async changePassword(oldPassword, newPassword, confirmNewPassword) {
    if (!oldPassword || !newPassword) {
      throw new Error('Vui lòng nhập đầy đủ mật khẩu cũ và mới!');
    }

    if (newPassword.length < 6) {
      throw new Error('Mật khẩu mới phải có tối thiểu 6 ký tự!');
    }

    if (newPassword !== confirmNewPassword) {
      throw new Error('Xác nhận mật khẩu mới không khớp!');
    }

    return window.Api.changePassword(oldPassword, newPassword);
  },

  /**
   * Quên mật khẩu - yêu cầu gửi liên kết đặt lại qua email
   */
  async requestPasswordResetLink(email) {
    const cleanEmail = String(email || '').trim();
    if (!AUTH_EMAIL_REGEX.test(cleanEmail)) {
      throw new Error('Địa chỉ email không đúng định dạng!');
    }
    return window.Api.requestPasswordResetLink(cleanEmail);
  },

  /**
   * Kiểm tra liên kết đặt lại mật khẩu còn hiệu lực
   */
  async verifyPasswordResetToken(token) {
    return window.Api.verifyPasswordResetToken(String(token || ''));
  },

  /**
   * Đặt mật khẩu mới bằng liên kết trong email
   */
  async confirmPasswordReset({ token, newPassword, confirmPassword }) {
    authValidateNewPassword(newPassword, confirmPassword);
    return window.Api.confirmPasswordReset(String(token || ''), newPassword, confirmPassword);
  },

  /**
   * Quên mật khẩu - yêu cầu gửi mã OTP 6 số qua email
   */
  async requestPasswordReset(email) {
    const cleanEmail = String(email || '').trim();
    if (!AUTH_EMAIL_REGEX.test(cleanEmail)) {
      throw new Error('Địa chỉ email không đúng định dạng!');
    }
    return window.Api.forgotPassword(cleanEmail);
  },

  /**
   * Xác nhận OTP và đặt mật khẩu mới
   */
  async resetPassword({ email, otp, newPassword, confirmPassword }) {
    const cleanEmail = String(email || '').trim();
    const cleanOtp = String(otp || '').trim();

    if (!AUTH_EMAIL_REGEX.test(cleanEmail)) {
      throw new Error('Thiếu hoặc sai định dạng email!');
    }

    if (!/^\d{6}$/.test(cleanOtp)) {
      throw new Error('Mã xác nhận OTP phải gồm đúng 6 chữ số!');
    }

    authValidateNewPassword(newPassword, confirmPassword);
    return window.Api.resetPassword(cleanEmail, cleanOtp, newPassword, confirmPassword);
  }
};

function authValidateNewPassword(newPassword, confirmPassword) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Mật khẩu mới phải có tối thiểu 6 ký tự!');
  }
  if (newPassword !== confirmPassword) {
    throw new Error('Xác nhận mật khẩu mới không trùng khớp!');
  }
}

window.auth = AuthService;
