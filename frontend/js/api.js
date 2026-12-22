/**
 * TechGear - Unified REST API Client
 * Replaces LocalStorage data storage with real backend API requests.
 */

const API_BASES = (() => {
  if (typeof window === 'undefined') return [''];

  // Allow an explicit override for deployments where the API is on another host.
  const configuredBase = window.WEBBANMT_API_BASE ||
    document.querySelector('meta[name="webbanmt-api-base"]')?.content;
  if (configuredBase) return [configuredBase.replace(/\/$/, '')];

  const { protocol, hostname, port } = window.location;
  if (protocol === 'file:') return ['http://localhost:3000', 'http://localhost:5000'];

  // The checked-in .env commonly runs Express on 3000; README setups may use 5000.
  // Try the current origin first when the site itself is on either backend port.
  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(hostname);
  const pagePort = port || (protocol === 'https:' ? '443' : '80');
  if (isLocalHost) {
    const apiHost = hostname.includes(':') ? `[${hostname}]` : hostname;
    const port3000 = `http://${apiHost}:3000`;
    const port5000 = `http://${apiHost}:5000`;
    if (pagePort === '3000') return ['', port5000];
    if (pagePort === '5000') return ['', port3000];
    return [port3000, port5000];
  }

  return [''];
})();

const Api = {
  /**
   * Generic request wrapper handling JSON and credentials
   */
  async request(endpoint, options = {}) {
    const config = {
      headers: {
        'Accept': 'application/json',
        ...(options.headers || {})
      },
      credentials: 'include', // Sends httpOnly session cookie
      ...options
    };

    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(config.body);
    }

    // Attach Authorization header if stored in localStorage or sessionStorage as fallback
    const fallbackToken = localStorage.getItem('webbanmt_token') || sessionStorage.getItem('webbanmt_token');
    if (fallbackToken && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${fallbackToken}`;
    }

    try {
      let response;
      let lastNetworkError;
      for (let index = 0; index < API_BASES.length; index++) {
        try {
          response = await fetch(`${API_BASES[index]}${endpoint}`, config);
          const responseType = response.headers.get('content-type') || '';
          // A static dev server may answer with its own HTML 404 page. In that
          // case try the other local backend port; preserve real API responses.
          if (response.status === 404 && !responseType.includes('application/json') && index < API_BASES.length - 1) {
            response = null;
            continue;
          }
          break;
        } catch (err) {
          lastNetworkError = err;
        }
      }
      if (!response) throw lastNetworkError || new Error('Không thể kết nối máy chủ API.');

      if (response.status === 204) {
        return null;
      }

      const contentType = response.headers.get('content-type') || '';
      let data;
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        const errorMsg = (data && data.message) ? data.message : `Lỗi máy chủ (${response.status})`;
        const err = new Error(errorMsg);
        err.status = response.status;
        err.data = data;
        throw err;
      }

      return data;
    } catch (err) {
      console.error(`[API Error] ${options.method || 'GET'} ${endpoint}:`, err);
      throw err;
    }
  },

  get(endpoint, headers = {}) {
    return this.request(endpoint, { method: 'GET', headers });
  },

  post(endpoint, body, headers = {}) {
    return this.request(endpoint, { method: 'POST', body, headers });
  },

  put(endpoint, body, headers = {}) {
    return this.request(endpoint, { method: 'PUT', body, headers });
  },

  delete(endpoint, headers = {}) {
    return this.request(endpoint, { method: 'DELETE', headers });
  },

  /* --------------------------------------------------------------------------
     AUTH API
     -------------------------------------------------------------------------- */
  async login(identifier, password) {
    const data = await this.post('/api/auth/login', { identifier, password });
    if (data.token) {
      sessionStorage.setItem('webbanmt_token', data.token);
      localStorage.setItem('webbanmt_token', data.token);
    }
    return data.user;
  },

  async register(userData) {
    const data = await this.post('/api/auth/register', userData);
    if (data.token) {
      sessionStorage.setItem('webbanmt_token', data.token);
      localStorage.setItem('webbanmt_token', data.token);
    }
    return data.user;
  },

  async logout() {
    sessionStorage.removeItem('webbanmt_token');
    localStorage.removeItem('webbanmt_token');
    return this.post('/api/auth/logout');
  },

  async getMe() {
    try {
      const res = await this.get('/api/auth/me');
      return res.user || null;
    } catch (e) {
      return null;
    }
  },

  async updateProfile(profileData) {
    const res = await this.put('/api/auth/profile', profileData);
    return res.user;
  },

  async changePassword(oldPassword, newPassword) {
    return this.put('/api/auth/password', { oldPassword, newPassword });
  },

  // Quên mật khẩu - liên kết qua email
  async requestPasswordResetLink(email) {
    return this.post('/api/auth/password-reset/request', { email });
  },

  async verifyPasswordResetToken(token) {
    return this.post('/api/auth/password-reset/verify', { token });
  },

  async confirmPasswordReset(token, newPassword, confirmPassword) {
    return this.post('/api/auth/password-reset/confirm', { token, newPassword, confirmPassword });
  },

  // Quên mật khẩu - mã OTP qua email
  async forgotPassword(email) {
    return this.post('/api/auth/forgot-password', { email });
  },

  async resetPassword(email, otp, newPassword, confirmPassword) {
    return this.post('/api/auth/reset-password', { email, otp, newPassword, confirmPassword });
  },

  /* --------------------------------------------------------------------------
     PRODUCTS API
     -------------------------------------------------------------------------- */
  async getProducts(params = {}) {
    const searchParams = new URLSearchParams();
    Object.keys(params).forEach(k => {
      if (params[k] !== null && params[k] !== undefined && params[k] !== '') {
        searchParams.append(k, params[k]);
      }
    });
    const qs = searchParams.toString();
    const endpoint = `/api/products${qs ? '?' + qs : ''}`;
    const res = await this.get(endpoint);
    return res;
  },

  async getProductById(id) {
    return this.get(`/api/products/${encodeURIComponent(id)}`);
  },

  async checkProductStock(id, quantity) {
    return this.post(`/api/products/${encodeURIComponent(id)}/check-stock`, { quantity });
  },

  async getCategories() {
    const res = await this.get('/api/products/categories');
    return res.data || [];
  },

  /* --------------------------------------------------------------------------
     AI CHATBOT API
     -------------------------------------------------------------------------- */
  async askChatbot(payload) {
    return this.post('/api/chat', payload);
  },

  /* --------------------------------------------------------------------------
     ORDERS API
     -------------------------------------------------------------------------- */
  async createOrder(orderPayload) {
    return this.post('/api/orders', orderPayload);
  },

  async getOrders(params = {}) {
    const qs = new URLSearchParams(params).toString();
    const res = await this.get(`/api/orders${qs ? '?' + qs : ''}`);
    return res.orders || [];
  },

  async getOrderById(id, token = '') {
    const url = `/api/orders/${encodeURIComponent(id)}${token ? '?token=' + encodeURIComponent(token) : ''}`;
    const res = await this.get(url);
    return res.order;
  },

  async cancelOrder(id, token = '') {
    const url = `/api/orders/${encodeURIComponent(id)}/cancel${token ? '?token=' + encodeURIComponent(token) : ''}`;
    return this.post(url);
  },

  /* --------------------------------------------------------------------------
     PAYMENT API
     -------------------------------------------------------------------------- */
  async createVnpayUrl(orderCode, guestLookupToken = '') {
    return this.post('/api/payments/create-vnpay-url', { orderCode, guestLookupToken });
  },

  async verifyVnpayReturn(queryString) {
    return this.get(`/api/payments/vnpay-return${queryString}`);
  },

  async simulateSandboxCheckout(orderCode, scenario, bankCode = 'NCB', guestLookupToken = '') {
    return this.post('/api/payments/sandbox-checkout', { orderCode, scenario, bankCode, guestLookupToken });
  },

  /* --------------------------------------------------------------------------
     ADMIN API
     -------------------------------------------------------------------------- */
  async getAdminMetrics() {
    const res = await this.get('/api/admin/metrics');
    return res.data;
  },

  async getAdminProducts(params = {}) {
    const queryParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );
    const qs = new URLSearchParams(queryParams).toString();
    const res = await this.get(`/api/admin/products${qs ? '?' + qs : ''}`);
    return res.data || [];
  },

  async createAdminProduct(productData) {
    return this.post('/api/admin/products', productData);
  },

  async updateAdminProduct(id, productData) {
    return this.put(`/api/admin/products/${encodeURIComponent(id)}`, productData);
  },

  async deleteAdminProduct(id) {
    return this.delete(`/api/admin/products/${encodeURIComponent(id)}`);
  },

  async bulkDiscountAdminProducts(payload) {
    return this.put('/api/admin/products/bulk-discount', payload);
  },

  async getAdminOrders(params = {}) {
    const qs = new URLSearchParams(params).toString();
    const res = await this.get(`/api/admin/orders${qs ? '?' + qs : ''}`);
    return res.data || [];
  },

  async importAdminOrders(orders) {
    return this.post('/api/admin/orders/import-local', { orders });
  },

  async updateAdminOrderStatus(orderId, status) {
    return this.put(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, { status });
  },

  async getAdminUsers(params = {}) {
    const qs = new URLSearchParams(params).toString();
    const res = await this.get(`/api/admin/users${qs ? '?' + qs : ''}`);
    return res.data || [];
  },

  async createAdminUser(userData) {
    return this.post('/api/admin/users', userData);
  },

  async importAdminUsers(users) {
    return this.post('/api/admin/users/import-local', { users });
  },

  async updateAdminUser(userId, userData) {
    return this.put(`/api/admin/users/${encodeURIComponent(userId)}`, userData);
  },

  async deleteAdminUser(userId) {
    return this.delete(`/api/admin/users/${encodeURIComponent(userId)}`);
  },

  async toggleAdminUserLock(userId) {
    return this.put(`/api/admin/users/${encodeURIComponent(userId)}/toggle-lock`);
  },

  async getAdminReports() {
    const res = await this.get('/api/admin/reports');
    return res.data;
  },

  async getRevenueStatistics(params = {}) {
    const queryParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );
    const qs = new URLSearchParams(queryParams).toString();
    const res = await this.request(`/api/admin/statistics/revenue${qs ? '?' + qs : ''}`, {
      method: 'GET',
      cache: 'no-store'
    });
    return res.data;
  },

  async downloadRevenueExcel(params = {}) {
    const queryParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );
    queryParams._t = String(Date.now());
    const qs = new URLSearchParams(queryParams).toString();
    const endpoint = `/api/admin/statistics/revenue/export${qs ? '?' + qs : ''}`;
    const headers = {};
    const fallbackToken = localStorage.getItem('webbanmt_token') || sessionStorage.getItem('webbanmt_token');
    if (fallbackToken) {
      headers['Authorization'] = `Bearer ${fallbackToken}`;
    }

    let response;
    let lastNetworkError;
    for (let index = 0; index < API_BASES.length; index++) {
      try {
        response = await fetch(`${API_BASES[index]}${endpoint}`, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
          headers
        });
        const responseType = response.headers.get('content-type') || '';
        if (response.status === 404 && !responseType.includes('application/json') && !responseType.includes('spreadsheetml') && index < API_BASES.length - 1) {
          response = null;
          continue;
        }
        break;
      } catch (err) {
        lastNetworkError = err;
      }
    }
    if (!response) throw lastNetworkError || new Error('Không thể kết nối máy chủ API.');

    if (!response.ok) {
      let errorMsg = `Lỗi xuất Excel (${response.status})`;
      try {
        const errData = await response.json();
        if (errData && errData.message) errorMsg = errData.message;
      } catch (_) {}
      const err = new Error(errorMsg);
      err.status = response.status;
      throw err;
    }

    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : `bao-cao-doanh-thu-${params.type || 'month'}.xlsx`;
    const blob = await response.blob();
    return { blob, filename };
  }
};

window.Api = Api;
