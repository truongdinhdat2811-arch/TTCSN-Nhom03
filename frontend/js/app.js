/**
 * TechGear - Main Application Controller & Shared UI Utilities
 */

// Helper to generate SVG placeholder if offline (delegates to ProductVisuals when loaded)
function createTechPlaceholder(label, subtitle, color = '#2563EB') {
  if (typeof window !== 'undefined' && window.ProductVisuals && typeof window.ProductVisuals.createTechPlaceholder === 'function') {
    return window.ProductVisuals.createTechPlaceholder(label, subtitle, color);
  }
  const escapeSvgText = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[character]);
  const safeColor = /^#[0-9a-f]{6}$/i.test(color) ? color : '#2563EB';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
    <rect width="600" height="450" fill="#F8FAFC"/>
    <rect x="20" y="20" width="560" height="410" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <circle cx="300" cy="180" r="70" fill="${safeColor}" fill-opacity="0.1"/>
    <path d="M260 170 L340 170 L340 210 L260 210 Z M280 210 L280 230 L320 230 L320 210" stroke="${safeColor}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="300" y="280" font-family="sans-serif" font-size="20" font-weight="bold" fill="#0F172A" text-anchor="middle">${escapeSvgText(label)}</text>
    <text x="300" y="310" font-family="sans-serif" font-size="14" fill="#64748B" text-anchor="middle">${escapeSvgText(subtitle)}</text>
    <text x="300" y="390" font-family="sans-serif" font-size="12" font-weight="600" fill="${safeColor}" text-anchor="middle">TechGear GENUINE HARDWARE</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const App = {
  async init() {
    this.initToastContainer();
    if (window.auth && typeof window.auth.init === 'function') {
      await window.auth.init();
    }
    if (this.redirectAdminToDashboardIfNeeded()) {
      return;
    }
    this.updateHeaderAuth();
    this.addOrdersHeaderLink();
    this.updateCartBadge();
    this.initCategoryNavDraggable();
    this.bindGlobalEvents();
    this.setupImageErrorHandlers();
  },

  /**
   * Khi đang đăng nhập tài khoản Admin, tự động đưa thẳng vào trang Quản trị
   * thay vì trang cửa hàng (trừ khi Admin chủ động bấm "Xem trang bán hàng" ?view=store).
   */
  redirectAdminToDashboardIfNeeded() {
    if (typeof window === 'undefined' || !window.location || !window.auth || typeof window.auth.isAdmin !== 'function') {
      return false;
    }
    if (!window.auth.isAdmin()) return false;

    const pathname = String(window.location.pathname || '');
    if (/\/admin(?:\/|$)/i.test(pathname)) return false;

    try {
      if (typeof URLSearchParams !== 'undefined') {
        const params = new URLSearchParams(window.location.search || '');
        if (params.get('view') === 'store') {
          sessionStorage.setItem('webbanmt_admin_store_view', '1');
          return false;
        }
      }
      if (sessionStorage.getItem('webbanmt_admin_store_view') === '1') {
        return false;
      }
    } catch (_) {}

    const inSubdir = /\/payment(?:\/|$)/i.test(pathname);
    const adminUrl = inSubdir ? '../admin/index.html' : 'admin/index.html';
    if (typeof window.location.replace === 'function') {
      window.location.replace(adminUrl);
    } else {
      window.location.href = adminUrl;
    }
    return true;
  },

  /**
   * Category navigation: keep links native so navigation is never blocked by
   * horizontal scrolling controls or catalog filtering code.
   */
  initCategoryNavDraggable() {
    document.querySelectorAll('.category-navbar').forEach(navWrap => {
      const navList = navWrap.querySelector('.category-nav-list');
      if (!navList) return;

      let leftArrow = navWrap.querySelector('.category-nav-arrow-left');
      let rightArrow = navWrap.querySelector('.category-nav-arrow-right');

      if (!leftArrow) {
        leftArrow = document.createElement('button');
        leftArrow.type = 'button';
        leftArrow.className = 'category-nav-arrow category-nav-arrow-left';
        leftArrow.setAttribute('aria-label', 'Cuộn sang trái');
        leftArrow.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
        navWrap.appendChild(leftArrow);
      }

      if (!rightArrow) {
        rightArrow = document.createElement('button');
        rightArrow.type = 'button';
        rightArrow.className = 'category-nav-arrow category-nav-arrow-right';
        rightArrow.setAttribute('aria-label', 'Cuộn sang phải');
        rightArrow.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
        navWrap.appendChild(rightArrow);
      }

      const updateArrows = () => {
        const maxScroll = Math.max(0, navList.scrollWidth - navList.clientWidth);
        const canScroll = maxScroll > 5;
        const canLeft = canScroll && navList.scrollLeft > 5;
        const canRight = canScroll && navList.scrollLeft < maxScroll - 5;

        navWrap.classList.toggle('is-scrollable', canScroll);
        navWrap.classList.toggle('can-scroll-left', canLeft);
        navWrap.classList.toggle('can-scroll-right', canRight);

        leftArrow.hidden = !canScroll;
        rightArrow.hidden = !canScroll;
        leftArrow.disabled = !canLeft;
        rightArrow.disabled = !canRight;
      };

      leftArrow.addEventListener('click', () => {
        navList.scrollBy({ left: -260, behavior: 'smooth' });
      });
      rightArrow.addEventListener('click', () => {
        navList.scrollBy({ left: 260, behavior: 'smooth' });
      });
      navList.addEventListener('wheel', (e) => {
        if (navList.scrollWidth > navList.clientWidth + 5 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          navList.scrollLeft += e.deltaY;
        }
      }, { passive: false });
      navList.addEventListener('scroll', updateArrows, { passive: true });
      window.addEventListener('resize', updateArrows, { passive: true });
      requestAnimationFrame(updateArrows);

      const currentUrl = new URL(window.location.href);
      const currentPath = currentUrl.pathname;
      const isProductsPage = currentPath.endsWith('/products.html');
      const isHomePage = currentPath.endsWith('/index.html') || currentPath === '/' || currentPath.endsWith('/');
      const currentCategory = currentUrl.searchParams.get('cat') || '';
      const currentQuery = (currentUrl.searchParams.get('q') || '').trim().toLowerCase();

      let activeItem = null;
      navList.querySelectorAll('.category-nav-item').forEach(item => {
        const itemUrl = new URL(item.getAttribute('href') || '', currentUrl);
        const itemCategory = itemUrl.searchParams.get('cat') || '';
        const itemQuery = (itemUrl.searchParams.get('q') || '').trim().toLowerCase();
        const isCurrentCategory = isProductsPage
          && itemUrl.pathname === currentPath
          && itemCategory === currentCategory
          && itemQuery === currentQuery;
        const isHomeDefault = isHomePage
          && itemCategory === ''
          && itemQuery === ''
          && itemUrl.pathname.endsWith('/products.html');
        const isActive = isCurrentCategory || isHomeDefault;

        item.classList.toggle('active', isActive);
        if (isActive) {
          item.setAttribute('aria-current', 'page');
          activeItem = item;
        } else {
          item.removeAttribute('aria-current');
        }
      });

      if (activeItem) {
        requestAnimationFrame(() => {
          if (navList.scrollWidth > navList.clientWidth + 5) {
            navList.scrollLeft = Math.max(0, activeItem.offsetLeft - (navList.clientWidth - activeItem.offsetWidth) / 2);
            updateArrows();
          }
        });
      }

      if ('ResizeObserver' in window) {
        new ResizeObserver(updateArrows).observe(navList);
      }
    });
  },
  /**
   * Currency formatter in VND: e.g. 15.990.000 ₫
   */
  formatVND(amount) {
    if (isNaN(amount) || amount === null || amount === undefined) return '0 ₫';
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  },

  /** Escape untrusted values before inserting them into HTML templates. */
  escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  },

  /**
   * Date and Time formatter in Vietnamese locale
   */
  formatDateTime(isoString) {
    if (!isoString) return '--';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  },

  /**
   * Toast notification builder
   */
  initToastContainer() {
    if (!document.getElementById('toast-container')) {
      const container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
  },

  showToast(message, type = 'info', title = '') {
    this.initToastContainer();
    const container = document.getElementById('toast-container');

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let defaultTitle = 'Thông báo';
    let iconSvg = 'ℹ️';

    if (type === 'success') {
      defaultTitle = 'Thành công';
      iconSvg = '✅';
    } else if (type === 'danger' || type === 'error') {
      defaultTitle = 'Lỗi';
      iconSvg = '❌';
      toast.className = 'toast toast-danger';
    } else if (type === 'warning') {
      defaultTitle = 'Cảnh báo';
      iconSvg = '⚠️';
    }

    toast.innerHTML = `
      <div class="toast-icon">${iconSvg}</div>
      <div class="toast-content">
        <div class="toast-title"></div>
        <div class="toast-message"></div>
      </div>
      <button class="toast-close" aria-label="Đóng">&times;</button>
    `;
    toast.querySelector('.toast-title').textContent = title || defaultTitle;
    toast.querySelector('.toast-message').textContent = message;

    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
      toast.remove();
    });

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(40px)';
      setTimeout(() => toast.remove(), 250);
    }, 3500);
  },

  /**
   * Universal Modal Dialog Helper
   */
  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  confirmAction(message, onConfirm, title = 'Xác nhận hành động') {
    let confirmModal = document.getElementById('global-confirm-modal');
    if (!confirmModal) {
      confirmModal = document.createElement('div');
      confirmModal.id = 'global-confirm-modal';
      confirmModal.className = 'modal-overlay';
      confirmModal.innerHTML = `
        <div class="modal-box">
          <div class="modal-header">
            <h3 class="modal-title" id="confirm-modal-title">Xác nhận</h3>
            <button class="modal-close" id="confirm-modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <p id="confirm-modal-msg" style="font-size: 1rem; color: var(--text-body);"></p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" id="confirm-modal-cancel">Hủy bỏ</button>
            <button class="btn btn-primary" id="confirm-modal-ok">Đồng ý</button>
          </div>
        </div>
      `;
      document.body.appendChild(confirmModal);
    }

    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-msg').textContent = message;

    const okBtn = document.getElementById('confirm-modal-ok');
    const cancelBtn = document.getElementById('confirm-modal-cancel');
    const closeBtn = document.getElementById('confirm-modal-close');

    const cleanUp = () => {
      confirmModal.classList.remove('active');
      document.body.style.overflow = '';
      okBtn.replaceWith(okBtn.cloneNode(true));
      cancelBtn.replaceWith(cancelBtn.cloneNode(true));
      closeBtn.replaceWith(closeBtn.cloneNode(true));
    };

    document.getElementById('confirm-modal-cancel').onclick = cleanUp;
    document.getElementById('confirm-modal-close').onclick = cleanUp;
    document.getElementById('confirm-modal-ok').onclick = () => {
      cleanUp();
      if (typeof onConfirm === 'function') onConfirm();
    };

    confirmModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  /**
   * Synchronize Cart Counter Badge
   */
  updateCartBadge() {
    const badgeEls = document.querySelectorAll('.badge-cart-count');
    const count = window.db.getCartCount();
    badgeEls.forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  },

  addOrdersHeaderLink() {
    const cartButton = document.getElementById('header-cart-btn') ||
      document.querySelector('.header-actions a[href="cart.html"]');
    if (!cartButton || document.getElementById('header-orders-btn')) return;

    const isAdmin = window.auth && window.auth.isAdmin();
    const isAdminPage = /\/admin(?:\/|$)/i.test(window.location.pathname || '');
    const ordersButton = document.createElement('a');
    ordersButton.id = 'header-orders-btn';
    ordersButton.href = isAdmin ? (isAdminPage ? 'orders.html' : 'admin/orders.html') : 'orders.html';
    ordersButton.className = 'header-action-btn header-orders-action';
    ordersButton.setAttribute('aria-label', isAdmin ? 'Quản lý đơn hàng' : 'Đơn hàng của tôi');
    ordersButton.title = isAdmin ? 'Quản lý đơn hàng' : 'Đơn hàng của tôi';
    ordersButton.innerHTML = `
      <div class="header-action-icon" aria-hidden="true">📦</div>
      <div class="header-action-text">
        <span class="header-action-sub">${isAdmin ? 'Quản lý' : 'Đơn hàng'}</span>
        <span class="header-action-title">${isAdmin ? 'Đơn hàng' : 'của tôi'}</span>
      </div>
    `;
    cartButton.insertAdjacentElement('afterend', ordersButton);
  },

  /**
   * Synchronize Header Account Status
   */
  updateHeaderAuth() {
    const userWrap = document.getElementById('header-user-menu');
    if (!userWrap) return;

    const user = window.auth ? window.auth.getCurrentUser() : null;
    const isAdmin = window.auth ? window.auth.isAdmin() : false;

    if (user) {
      const escapedFullName = this.escapeHTML(user.fullName || '');
      const escapedEmail = this.escapeHTML(user.email || '');
      const firstInitial = this.escapeHTML(user.fullName ? user.fullName.charAt(0).toUpperCase() : 'U');
      const lastName = this.escapeHTML(user.fullName ? user.fullName.split(' ').pop() : '');
      userWrap.innerHTML = `
        <div class="user-menu-wrap">
          <a href="profile.html" class="header-action-btn">
            <div class="header-action-icon" style="background: var(--accent); color: #fff;">
              ${firstInitial}
            </div>
            <div class="header-action-text">
              <span class="header-action-sub">Xin chào,</span>
              <span class="header-action-title">${lastName} ▾</span>
            </div>
          </a>
          <div class="user-dropdown">
            <div style="padding: 0.5rem 0.75rem; border-bottom: 1px solid var(--border-color); margin-bottom: 0.25rem;">
              <strong style="display:block; font-size: 0.9rem;">${escapedFullName}</strong>
              <small style="color: var(--text-muted);">${escapedEmail}</small>
            </div>
            <a href="profile.html">👤 Thông tin tài khoản</a>
            <a href="orders.html">📦 Đơn hàng của tôi</a>
            ${isAdmin ? `<a href="admin/index.html" style="color: var(--accent); font-weight: 600;">⚡ Trang Quản Trị (Admin)</a>` : ''}
            <div class="user-dropdown-divider"></div>
            <button type="button" id="btn-header-logout" style="color: var(--danger);">🚪 Đăng xuất</button>
          </div>
        </div>
      `;

      const logoutBtn = document.getElementById('btn-header-logout');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          App.confirmAction('Bạn có chắc chắn muốn đăng xuất?', async () => {
            await window.auth.logout();
          }, 'Đăng xuất');
        });
      }
    } else {
      userWrap.innerHTML = `
        <a href="login.html" class="header-action-btn">
          <div class="header-action-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </div>
          <div class="header-action-text">
            <span class="header-action-sub">Tài khoản</span>
            <span class="header-action-title">Đăng nhập</span>
          </div>
        </a>
      `;
    }
  },

  /**
   * Bind global header search & cart events
   */
  bindGlobalEvents() {
    window.addEventListener('cartUpdated', () => {
      this.updateCartBadge();
    });

    const searchForm = document.getElementById('global-search-form');
    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = searchForm.querySelector('input[name="q"]');
        const q = (input ? input.value : '').trim();
        const currentPath = window.location.pathname;
        const targetPage = currentPath.includes('/admin/') ? '../products.html' : 'products.html';
        window.location.href = `${targetPage}?q=${encodeURIComponent(q)}`;
      });
    }

    document.addEventListener('click', (e) => {
      const addCartButton = e.target.closest && e.target.closest('[data-add-cart]');
      if (addCartButton) {
        this.handleAddToCart(addCartButton.dataset.addCart);
      }
      if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  },

  /**
   * Image Fallback Handler for missing or broken CDN images
   */
  setupImageErrorHandlers() {
    document.addEventListener('error', (e) => {
      if (e.target.tagName === 'IMG' && !e.target.dataset.hasFailed) {
        const src = e.target.getAttribute('src') || '';
        if (src.startsWith('/assets/') && !e.target.dataset.triedRelativeAsset) {
          e.target.dataset.triedRelativeAsset = 'true';
          const inSubdir = typeof window !== 'undefined' && window.location &&
            /\/(admin|payment)(?:\/|$)/i.test(window.location.pathname || '');
          e.target.src = `${inSubdir ? '..' : '.'}${src}`;
          return;
        }
        e.target.dataset.hasFailed = 'true';
        const label = e.target.alt || 'Sản phẩm TechGear';
        const products = Array.isArray(window.DATA_PRODUCTS) ? window.DATA_PRODUCTS : [];
        const matched = products.find(p =>
          (p.sku && (
            src.toLowerCase().includes(`${p.sku.toLowerCase()}.jpg`) ||
            src.toLowerCase().includes(`${p.sku.toLowerCase()}.svg`)
          )) ||
          (p.name && p.name === label)
        );
        e.target.src = (matched && matched.fallbackImage)
          ? matched.fallbackImage
          : createTechPlaceholder(label, 'Chính Hãng • Giá Tốt');
      }
    }, true);
  },

  /**
   * Shared Product Card HTML generator
   */
  renderProductCard(product) {
    const stockLevel = product.stockStatus && product.stockStatus.level
      ? product.stockStatus.level
      : (typeof product.inStock === 'boolean'
        ? (product.inStock ? 'in_stock' : 'out_of_stock')
        : ((product.stock || 0) <= 0 ? 'out_of_stock' : (product.stock <= 10 ? 'low_stock' : 'in_stock')));
    const isOutOfStock = stockLevel === 'out_of_stock';
    const isLowStock = stockLevel === 'low_stock';
    const productId = this.escapeHTML(product.id);
    const productUrl = `product-detail.html?id=${encodeURIComponent(String(product.id ?? ''))}`;
    const imageUrl = this.escapeHTML(product.image || product.fallbackImage || '');
    const productName = this.escapeHTML(product.name);
    const categoryName = this.escapeHTML(product.categoryName);
    const brand = this.escapeHTML(product.brand);
    const discountBadge = product.discountPercent ? `<span class="product-badge-discount">-${product.discountPercent}%</span>` : '';
    const stockBadge = isOutOfStock
      ? `<span class="product-badge-stock" style="background:#EF4444;">Hết hàng</span>`
      : isLowStock
        ? `<span class="product-badge-stock" style="background:#D97706;">Sắp hết hàng</span>`
        : `<span class="product-badge-stock">Còn hàng</span>`;

    const oldPriceHtml = product.originalPrice
      ? `<span class="product-price-old">${this.formatVND(product.originalPrice)}</span>`
      : '';

    let specPills = '';
    if (product.specs) {
      const keys = Object.keys(product.specs).slice(0, 3);
      specPills = keys.map(k => {
        const val = product.specs[k];
        const shortVal = String(val).split('(')[0].replace(/Intel Core |NVIDIA GeForce /g, '').substring(0, 25);
        return `<span class="spec-pill">${this.escapeHTML(shortVal)}</span>`;
      }).join('');
    }

    return `
      <div class="product-card" data-id="${productId}">
        ${discountBadge}
        ${stockBadge}
        <a href="${productUrl}" class="product-thumb-wrap">
          <img src="${imageUrl}" alt="${productName}" loading="lazy">
        </a>
        <div class="product-info">
          <div class="product-category-brand">
            <span>${categoryName}</span>
            <span style="color: var(--accent);">${brand}</span>
          </div>
          <a href="${productUrl}" class="product-name" title="${productName}">
            ${productName}
          </a>
          <div class="product-specs-pills">
            ${specPills}
          </div>
          <div class="product-price-row">
            <span class="product-price-current">${this.formatVND(product.price)}</span>
            ${oldPriceHtml}
          </div>
        </div>
        <div class="product-card-footer">
          <a href="${productUrl}" class="btn btn-outline btn-sm" style="padding: 0.45rem 0.6rem;" title="Xem chi tiết">
            👁️
          </a>
          <button type="button" class="btn btn-primary btn-add-cart btn-sm" data-add-cart="${productId}" ${isOutOfStock ? 'disabled' : ''}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
            ${isOutOfStock ? 'Hết hàng' : 'Thêm giỏ'}
          </button>
        </div>
      </div>
    `;
  },

  /**
   * Central Add to Cart handler
   */
  async handleAddToCart(productId, quantity = 1) {
    try {
      await window.db.addToCart(productId, quantity);
      this.showToast('Đã thêm sản phẩm vào giỏ hàng thành công!', 'success', 'Giỏ hàng');
      this.updateCartBadge();
    } catch (err) {
      this.showToast(err.message, 'danger', 'Không thể thêm');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

window.App = App;
