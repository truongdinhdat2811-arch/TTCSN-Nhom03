/**
 * TechGear - Client Storage & Cart Service
 * Manages client UI states (Cart, temporary view preferences)
 * Real data is managed by the backend REST API.
 */

const STORAGE_KEYS = {
  CART: 'webbanmt_cart_v2'
};

const LOCAL_USERS_CACHE_KEY = 'webbanmt_users_cache';
const LOCAL_ORDERS_CACHE_KEY = 'webbanmt_orders_cache';
const LEGACY_CURRENT_USER_KEY = 'webbanmt_current_user';
const BUNDLED_DEMO_USER_EMAILS = new Set([
  'admin@webbanmt.vn',
  'khachhang@gmail.com',
  'tranbinh@gmail.com'
]);
const BUNDLED_DEMO_ORDER_CODES = new Set(['ord-8821', 'ord-8822', 'ord-8823']);

class StorageService {
  constructor() {
    this.initCart();
  }

  initCart() {
    try {
      if (!localStorage.getItem(STORAGE_KEYS.CART)) {
        localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify([]));
      }
    } catch (e) {}
  }

  getProductById(productId) {
    if (!productId) return null;
    const pid = String(productId).trim();
    const pidUpper = pid.toUpperCase();

    // 1. Check cached/current products
    const products = this.getProducts();
    let found = products.find(p =>
      String(p.id) === pid ||
      (p.sku && String(p.sku).toUpperCase() === pidUpper)
    );
    if (found) return found;

    // 2. Check window.DATA_PRODUCTS
    if (window.DATA_PRODUCTS && Array.isArray(window.DATA_PRODUCTS)) {
      found = window.DATA_PRODUCTS.find(p =>
        String(p.id) === pid ||
        (p.sku && String(p.sku).toUpperCase() === pidUpper)
      );
      if (found) return found;

      // Also handle prod-01 <=> index mapping
      if (pid.startsWith('prod-')) {
        const idx = parseInt(pid.replace('prod-', ''), 10) - 1;
        if (idx >= 0 && idx < window.DATA_PRODUCTS.length) {
          return window.DATA_PRODUCTS[idx];
        }
      }
      const num = parseInt(pid, 10);
      if (!isNaN(num) && num >= 1 && num <= window.DATA_PRODUCTS.length) {
        return window.DATA_PRODUCTS[num - 1];
      }
    }
    return null;
  }

  /* --------------------------------------------------------------------------
     CART (Client-side selection, verified by server upon checkout)
     -------------------------------------------------------------------------- */
  getCart() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CART);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  saveCart(cart) {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
    window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { cart } }));
  }

  async addToCart(productId, quantity = 1) {
    let product = null;

    // 1. Try to fetch fresh product info from backend API
    try {
      if (window.Api && window.Api.getProductById) {
        const res = await window.Api.getProductById(productId);
        if (res && res.product) {
          product = res.product;
        }
      }
    } catch (err) {
      console.warn('API getProductById failed, checking local database:', err);
    }

    // 2. Fallback to local store / window.DATA_PRODUCTS
    if (!product) {
      product = this.getProductById(productId);
    }

    if (!product) {
      throw new Error('Sản phẩm không tồn tại!');
    }

    const parsedQty = parseInt(quantity, 10);
    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      throw new Error('Số lượng sản phẩm phải lớn hơn 0.');
    }

    const isOutOfStock = product.inStock === false
      || (product.stockStatus && product.stockStatus.level === 'out_of_stock')
      || (product.stock !== undefined && product.stock !== null && Number(product.stock) <= 0);
    if (isOutOfStock) {
      throw new Error('Sản phẩm hiện đã hết hàng!');
    }

    const cart = this.getCart();
    const item = cart.find(i =>
      String(i.productId) === String(product.id) ||
      (product.sku && String(i.sku).toUpperCase() === String(product.sku).toUpperCase())
    );
    const targetQty = item ? (item.quantity + parsedQty) : parsedQty;

    // Luôn kiểm tra tồn kho thực tế ở server (không tin vào số liệu từ frontend)
    let serverStockStatus = product.stockStatus || null;
    let knownMaxStock = (product.availableQuantity !== undefined)
      ? product.availableQuantity
      : (product.stock !== undefined && product.stock !== null && Number(product.stock) <= 10 ? Number(product.stock) : null);

    if (window.Api && window.Api.checkProductStock) {
      const checkRes = await window.Api.checkProductStock(product.id, targetQty);
      if (checkRes) {
        if (checkRes.stockStatus) serverStockStatus = checkRes.stockStatus;
        if (checkRes.availableQuantity !== undefined) knownMaxStock = checkRes.availableQuantity;
      }
    } else if (knownMaxStock !== null && targetQty > knownMaxStock) {
      throw new Error(`Sản phẩm chỉ còn ${knownMaxStock} chiếc trong kho!`);
    }

    if (item) {
      item.quantity = targetQty;
      item.price = Number(product.price);
      item.subtotal = item.price * item.quantity;
      item.maxStock = knownMaxStock;
      item.stockStatus = serverStockStatus;
    } else {
      cart.push({
        productId: product.id,
        sku: product.sku || '',
        name: product.name,
        price: Number(product.price),
        image: product.image || product.fallbackImage || '',
        quantity: targetQty,
        subtotal: Number(product.price) * targetQty,
        maxStock: knownMaxStock,
        stockStatus: serverStockStatus
      });
    }

    this.saveCart(cart);
    return cart;
  }

  updateCartQty(productId, quantity, serverCheck = null) {
    const cart = this.getCart();
    const item = cart.find(i => String(i.productId) === String(productId));
    if (!item) return cart;

    const parsedQty = parseInt(quantity, 10);
    if (Number.isNaN(parsedQty)) {
      throw new Error('Số lượng không hợp lệ.');
    }

    if (parsedQty <= 0) {
      return this.removeFromCart(productId);
    }

    if (serverCheck) {
      if (serverCheck.stockStatus) item.stockStatus = serverCheck.stockStatus;
      if (serverCheck.availableQuantity !== undefined) item.maxStock = serverCheck.availableQuantity;
    }

    if (item.maxStock !== null && item.maxStock !== undefined && Number(item.maxStock) > 0 && parsedQty > Number(item.maxStock)) {
      throw new Error(`Sản phẩm chỉ còn ${item.maxStock} chiếc trong kho!`);
    }

    item.quantity = parsedQty;
    item.subtotal = item.price * parsedQty;
    this.saveCart(cart);
    return cart;
  }

  removeFromCart(productId) {
    let cart = this.getCart();
    cart = cart.filter(i => String(i.productId) !== String(productId));
    this.saveCart(cart);
    return cart;
  }

  clearCart() {
    this.saveCart([]);
  }

  getCartCount() {
    const cart = this.getCart();
    return cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
  }

  getCartSubtotal() {
    const cart = this.getCart();
    return cart.reduce((sum, item) => sum + (item.subtotal || item.price * item.quantity), 0);
  }

  /* --------------------------------------------------------------------------
     PRODUCTS (Client fallback & Local Cache)
     -------------------------------------------------------------------------- */
  getProducts() {
    try {
      const data = localStorage.getItem('webbanmt_products_cache');
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    if (window.DATA_PRODUCTS && Array.isArray(window.DATA_PRODUCTS)) {
      return [...window.DATA_PRODUCTS];
    }
    return [];
  }

  saveProduct(product) {
    let products = this.getProducts();
    if (!product.id) {
      product.id = 'prod_' + Date.now();
    }
    const idx = products.findIndex(p => String(p.id) === String(product.id) || (product.sku && String(p.sku).toUpperCase() === String(product.sku).toUpperCase()));
    if (idx !== -1) {
      products[idx] = { ...products[idx], ...product };
    } else {
      products.unshift(product);
    }
    try {
      localStorage.setItem('webbanmt_products_cache', JSON.stringify(products));
    } catch (e) {}
    if (window.DATA_PRODUCTS) {
      const gIdx = window.DATA_PRODUCTS.findIndex(p => String(p.id) === String(product.id));
      if (gIdx !== -1) {
        window.DATA_PRODUCTS[gIdx] = { ...window.DATA_PRODUCTS[gIdx], ...product };
      } else {
        window.DATA_PRODUCTS.unshift(product);
      }
    }
    return product;
  }

  deleteProduct(productId) {
    let products = this.getProducts();
    products = products.filter(p => String(p.id) !== String(productId) && String(p.sku) !== String(productId));
    try {
      localStorage.setItem('webbanmt_products_cache', JSON.stringify(products));
    } catch (e) {}
    if (window.DATA_PRODUCTS) {
      window.DATA_PRODUCTS = window.DATA_PRODUCTS.filter(p => String(p.id) !== String(productId) && String(p.sku) !== String(productId));
    }
    return true;
  }

  getCategories() {
    if (window.DATA_CATEGORIES) return window.DATA_CATEGORIES;
    return [
      { id: 'laptop-gaming', name: 'Laptop Gaming' },
      { id: 'laptop-van-phong', name: 'Laptop Văn Phòng' },
      { id: 'pc-gaming', name: 'PC Gaming' },
      { id: 'pc-van-phong', name: 'PC Văn Phòng' },
      { id: 'vga', name: 'Card Đồ Họa (VGA)' },
      { id: 'mainboard', name: 'Mainboard - Bo Mạch Chủ' },
      { id: 'cpu', name: 'CPU - Bộ Vi Xử Lý' },
      { id: 'ram', name: 'Bộ Nhớ RAM' },
      { id: 'ssd', name: 'Ổ Cứng SSD / HDD' },
      { id: 'man-hinh', name: 'Màn Hình Máy Tính' },
      { id: 'phu-kien', name: 'Bàn Phím & Chuột' }
    ];
  }

  /* --------------------------------------------------------------------------
     USERS (Client fallback & Local Cache)
     -------------------------------------------------------------------------- */
  readCachedArray(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  getCachedUsers() {
    return this.readCachedArray(LOCAL_USERS_CACHE_KEY) || [];
  }

  getLocalUsers() {
    const users = this.getCachedUsers();
    try {
      const raw = localStorage.getItem(LEGACY_CURRENT_USER_KEY);
      const currentUser = raw ? JSON.parse(raw) : null;
      if (currentUser && currentUser.email && !users.some(user =>
        String(user.email || '').toLowerCase() === String(currentUser.email).toLowerCase()
      )) {
        users.push(currentUser);
      }
    } catch (e) {}

    const seenEmails = new Set();
    return users.filter(user => user && typeof user === 'object' && String(user.role || '').toLowerCase() !== 'admin' && Number(user.role_id) !== 1).filter(user => {
      const email = String(user.email || '').trim().toLowerCase();
      if (!email || BUNDLED_DEMO_USER_EMAILS.has(email) || seenEmails.has(email)) return false;
      seenEmails.add(email);
      return true;
    });
  }

  getLegacyDataSnapshot() {
    const users = this.getLocalUsers().map(user => ({
      fullName: String(user.fullName || user.full_name || user.username || '').trim(),
      email: String(user.email || '').trim().toLowerCase(),
      username: String(user.username || '').trim(),
      phone: String(user.phone || '').trim(),
      address: String(user.address || '').trim()
    })).filter(user => user.fullName && user.email);

    const orders = this.getLocalOrders().map(order => ({
      order_code: String(order.order_code || order.orderCode || order.id || '').trim(),
      customer_name: String(order.customer_name || order.customerName || '').trim(),
      customer_phone: String(order.customer_phone || order.customerPhone || '').trim(),
      customer_email: String(order.customer_email || order.customerEmail || '').trim().toLowerCase(),
      shipping_address: String(order.shipping_address || order.shippingAddress || '').trim(),
      order_note: order.order_note || order.orderNote || null,
      payment_method: order.payment_method || order.paymentMethod || 'COD',
      payment_status: order.payment_status || order.paymentStatus || 'pending',
      order_status: order.order_status || order.orderStatus || 'cho_xac_nhan',
      subtotal: Number(order.subtotal ?? order.total ?? 0),
      shipping_fee: Number(order.shipping_fee ?? order.shippingFee ?? 0),
      total: Number(order.total ?? 0),
      created_at: order.created_at || order.createdAt || null,
      delivered_at: order.delivered_at || order.deliveredAt || null,
      items: (Array.isArray(order.items) ? order.items : []).filter(item => item && typeof item === 'object').map(item => ({
        productId: item.productId ?? item.product_id ?? null,
        sku: item.sku || item.product_sku || '',
        name: item.name || item.product_name || '',
        price: Number(item.price ?? item.product_price ?? 0),
        quantity: Number(item.quantity || 0),
        subtotal: Number(item.subtotal ?? 0),
        image: item.image || null
      }))
    })).filter(order => order.order_code);

    return {
      format: 'store-anh-legacy-data',
      version: 1,
      exportedAt: new Date().toISOString(),
      notes: [
        'Passwords, session tokens, and guest lookup tokens are intentionally excluded.',
        'Duplicate records are skipped during import; new imported users are locked until an administrator sets a password.',
        'Imported orders are historical and do not change product stock.'
      ],
      users,
      orders
    };
  }

  getUsers() {
    try {
      const data = localStorage.getItem(LOCAL_USERS_CACHE_KEY);
      if (data) return JSON.parse(data);
    } catch (e) {}
    if (window.DATA_USERS && Array.isArray(window.DATA_USERS)) {
      return [...window.DATA_USERS];
    }
    return [
      { id: 1, role: 'admin', fullName: 'Quản Trị Viên Hệ Thống', email: 'admin@webbanmt.vn', phone: '0988888888', status: 'active', createdAt: '2026-01-01T00:00:00Z' },
      { id: 2, role: 'customer', fullName: 'Nguyễn Văn Khách', email: 'khachhang@gmail.com', phone: '0912345678', status: 'active', createdAt: '2026-01-02T10:00:00Z' },
      { id: 3, role: 'customer', fullName: 'Trần Bình', email: 'tranbinh@gmail.com', phone: '0987654321', status: 'active', createdAt: '2026-01-03T14:30:00Z' }
    ];
  }

  getUserById(userId) {
    const users = this.getUsers();
    return users.find(u => String(u.id) === String(userId)) || null;
  }

  saveUser(user) {
    const users = this.getUsers();
    if (user.id) {
      const idx = users.findIndex(u => String(u.id) === String(user.id));
      if (idx !== -1) {
        users[idx] = { ...users[idx], ...user };
      } else {
        users.push(user);
      }
    } else {
      user.id = Date.now();
      user.status = user.status || 'active';
      user.createdAt = new Date().toISOString();
      users.push(user);
    }
    try {
      localStorage.setItem('webbanmt_users_cache', JSON.stringify(users));
    } catch (e) {}
    return user;
  }

  deleteUser(userId) {
    let users = this.getUsers();
    users = users.filter(u => String(u.id) !== String(userId));
    try {
      localStorage.setItem('webbanmt_users_cache', JSON.stringify(users));
    } catch (e) {}
    return true;
  }

  toggleUserStatus(userId) {
    const users = this.getUsers();
    const user = users.find(u => String(u.id) === String(userId));
    if (user) {
      user.status = user.status === 'locked' ? 'active' : 'locked';
      try {
        localStorage.setItem('webbanmt_users_cache', JSON.stringify(users));
      } catch (e) {}
    }
    return user;
  }

  /* --------------------------------------------------------------------------
     ORDERS (Client fallback & Local Cache)
     -------------------------------------------------------------------------- */
  getLocalOrders() {
    return this.getCachedOrders().filter(order => order && typeof order === 'object').filter(order => {
      const code = String(order.order_code || order.orderCode || order.id || '').toLowerCase();
      return code && !BUNDLED_DEMO_ORDER_CODES.has(code);
    });
  }

  getCachedOrders() {
    return this.readCachedArray(LOCAL_ORDERS_CACHE_KEY) || [];
  }

  getOrders() {
    try {
      const data = localStorage.getItem(LOCAL_ORDERS_CACHE_KEY);
      if (data) return JSON.parse(data);
    } catch (e) {}
    if (window.DATA_ORDERS && Array.isArray(window.DATA_ORDERS)) {
      return [...window.DATA_ORDERS];
    }
    return [];
  }

  getOrderById(orderId) {
    const orders = this.getOrders();
    return orders.find(o => String(o.id) === String(orderId) || o.order_code === orderId || o.orderCode === orderId) || null;
  }

  saveOrder(order) {
    const orders = this.getOrders();
    const idx = orders.findIndex(o => String(o.id) === String(order.id) || String(o.orderCode) === String(order.orderCode));
    if (idx !== -1) {
      orders[idx] = { ...orders[idx], ...order };
    } else {
      orders.unshift(order);
    }
    try {
      localStorage.setItem('webbanmt_orders_cache', JSON.stringify(orders));
    } catch (e) {}
    if (window.DATA_ORDERS && Array.isArray(window.DATA_ORDERS)) {
      window.DATA_ORDERS.unshift(order);
    }
    return order;
  }

  updateOrderStatus(orderId, status) {
    const orders = this.getOrders();
    const order = orders.find(o => String(o.id) === String(orderId) || o.order_code === orderId);
    if (order) {
      order.order_status = status;
      order.orderStatus = status;
      try {
        localStorage.setItem('webbanmt_orders_cache', JSON.stringify(orders));
      } catch (e) {}
    }
    return order;
  }
}

// Global Singleton Instance
window.db = new StorageService();
