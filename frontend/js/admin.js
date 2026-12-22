/**
 * TechGear - Admin Area Controller
 * Manages Dashboard metrics, Product CRUD, User CRUD, and Order status updates.
 * Connected to the backend REST API for persistent admin data.
 */

const AdminController = {
  activeEditProductId: null,
  activeEditUserId: null,
  activeCategoryFilter: '',
  activeClusterId: '',
  cachedProducts: [],
  cachedCategories: [],
  selectedProductIds: new Set(),
  cachedOrders: [],
  cachedUsers: [],
  serverOrders: [],
  serverUsers: [],
  ordersRefreshTimer: null,
  usersRefreshTimer: null,

  PRODUCT_CLUSTERS: [
    {
      id: 'laptop',
      name: 'Laptop',
      icon: 'fa-laptop',
      categories: [
        { id: 'laptop-gaming', name: 'Laptop Gaming' },
        { id: 'laptop-van-phong', name: 'Laptop Văn Phòng' }
      ]
    },
    {
      id: 'pc',
      name: 'PC - Máy bộ',
      icon: 'fa-computer',
      categories: [
        { id: 'pc-gaming', name: 'PC Gaming' },
        { id: 'pc-van-phong', name: 'PC Văn Phòng' }
      ]
    },
    {
      id: 'linh-kien',
      name: 'CPU, Main & VGA',
      icon: 'fa-microchip',
      categories: [
        { id: 'cpu', name: 'CPU - Bộ vi xử lý' },
        { id: 'mainboard', name: 'Mainboard - Bo mạch' },
        { id: 'vga', name: 'Card đồ họa (VGA)' }
      ]
    },
    {
      id: 'luu-tru',
      name: 'RAM & Ổ cứng',
      icon: 'fa-memory',
      categories: [
        { id: 'ram', name: 'Bộ nhớ RAM' },
        { id: 'ssd', name: 'Ổ cứng SSD / HDD' }
      ]
    },
    {
      id: 'ngoai-vi',
      name: 'Màn hình & Phụ kiện',
      icon: 'fa-desktop',
      categories: [
        { id: 'man-hinh', name: 'Màn hình máy tính' },
        { id: 'phu-kien', name: 'Bàn phím & Chuột' }
      ]
    }
  ],

  /* --------------------------------------------------------------------------
     1. DASHBOARD OVERVIEW
     -------------------------------------------------------------------------- */
  async initDashboard() {
    if (!await window.auth.requireAdmin()) return;

    try {
      if (window.Api && window.Api.getAdminMetrics) {
        const metrics = await window.Api.getAdminMetrics();

        const revEl = document.getElementById('metric-total-revenue');
        const ordEl = document.getElementById('metric-total-orders');
        const prodEl = document.getElementById('metric-total-products');
        const custEl = document.getElementById('metric-total-customers');

        if (revEl) revEl.textContent = App.formatVND(metrics.totalRevenue || 0);
        if (ordEl) ordEl.textContent = metrics.totalOrders ?? metrics.totalOrdersCount ?? 0;
        if (prodEl) prodEl.textContent = metrics.totalProducts ?? metrics.totalProductsCount ?? 0;
        if (custEl) custEl.textContent = metrics.totalCustomers ?? metrics.totalCustomersCount ?? 0;

        // Render Recent Orders table
        this.renderRecentOrders(metrics.recentOrders || []);

        // Render Top Selling Products
        this.renderTopProducts(metrics.topProducts || []);

        // Render Revenue Visualization Chart
        this.renderRevenueChart(metrics);
        return;
      }
    } catch (err) {
      console.warn('API error in initDashboard, falling back to local data:', err);
    }

    const content = document.querySelector('.admin-content');
    if (content && !document.getElementById('dashboard-data-warning')) {
      const warning = document.createElement('div');
      warning.id = 'dashboard-data-warning';
      warning.textContent = 'Không tải được số liệu từ máy chủ. Số liệu dự phòng có thể thiếu và chỉ phản ánh dữ liệu cục bộ.';
      warning.style.cssText = 'background:#FEF2F2;color:#991B1B;padding:.75rem 1rem;border-radius:8px;margin-bottom:1rem;';
      content.prepend(warning);
    }

    // Fallback if API fails
    const metrics = this.getFallbackMetrics();
    const revEl = document.getElementById('metric-total-revenue');
    const ordEl = document.getElementById('metric-total-orders');
    const prodEl = document.getElementById('metric-total-products');
    const custEl = document.getElementById('metric-total-customers');

    if (revEl) revEl.textContent = App.formatVND(metrics.totalRevenue);
    if (ordEl) ordEl.textContent = metrics.totalOrdersCount;
    if (prodEl) prodEl.textContent = metrics.totalProductsCount;
    if (custEl) custEl.textContent = metrics.totalCustomersCount;

    this.renderRecentOrders(metrics.recentOrders);
    this.renderTopProducts(metrics.topProducts);
    this.renderRevenueChart(metrics);
  },

  getFallbackMetrics() {
    const orders = (window.db && window.db.getLocalOrders) ? window.db.getLocalOrders() : [];
    const products = (window.db && window.db.getProducts) ? window.db.getProducts() : [];
    const users = (window.db && window.db.getLocalUsers) ? window.db.getLocalUsers() : [];

    const eligibleOrders = orders.filter(o =>
      (o.order_status || o.orderStatus) !== 'da_huy' &&
      ((o.order_status || o.orderStatus) === 'da_giao' || ((o.payment_method || o.paymentMethod) === 'VNPAY' && (o.payment_status || o.paymentStatus) === 'paid'))
    );

    const totalRevenue = eligibleOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const totalOrdersCount = orders.length;
    const totalProductsCount = products.length;
    const totalCustomersCount = users.filter(u => u.role === 'customer').length;

    const statusCounts = {
      cho_xac_nhan: orders.filter(o => (o.order_status || o.orderStatus) === 'cho_xac_nhan').length,
      dang_giao: orders.filter(o => (o.order_status || o.orderStatus) === 'dang_giao').length,
      da_giao: orders.filter(o => (o.order_status || o.orderStatus) === 'da_giao').length,
      da_huy: orders.filter(o => (o.order_status || o.orderStatus) === 'da_huy').length
    };

    return {
      totalRevenue,
      totalOrdersCount,
      totalProductsCount,
      totalCustomersCount,
      statusCounts,
      recentOrders: orders.slice(0, 5),
      topProducts: products.slice(0, 5)
    };
  },

  renderRecentOrders(orders = []) {
    const wrap = document.getElementById('dashboard-recent-orders');
    if (!wrap) return;

    if (orders.length === 0) {
      wrap.innerHTML = '<tr><td colspan="6" class="text-center" style="padding: 2rem;">Chưa có đơn hàng nào</td></tr>';
      return;
    }

    wrap.innerHTML = orders.map(o => {
      const orderCode = o.order_code || o.orderCode || o.id;
      const custName = o.customer_name || o.customerName || 'N/A';
      const custPhone = o.customer_phone || o.customerPhone || '';
      const orderDate = o.created_at || o.createdAt;
      const orderTotal = o.total || 0;
      const pMethod = o.payment_method || o.paymentMethod || 'COD';
      const oStatus = o.order_status || o.orderStatus || 'cho_xac_nhan';

      return `
        <tr>
          <td><strong>#${App.escapeHTML(orderCode)}</strong></td>
          <td>
            <div style="font-weight: 600;">${App.escapeHTML(custName)}</div>
            <small style="color: var(--text-muted);">${App.escapeHTML(custPhone)}</small>
          </td>
          <td>${App.escapeHTML(App.formatDateTime(orderDate))}</td>
          <td style="font-weight: 700; color: #EF4444;">${App.formatVND(orderTotal)}</td>
          <td>
            <span class="badge ${pMethod === 'VNPAY' ? 'badge-primary' : 'badge-secondary'}">${App.escapeHTML(pMethod)}</span>
          </td>
          <td>${OrdersPage.getStatusBadge ? OrdersPage.getStatusBadge(oStatus) : App.escapeHTML(oStatus)}</td>
        </tr>
      `;
    }).join('');
  },

  renderTopProducts(top = []) {
    const wrap = document.getElementById('dashboard-top-products');
    if (!wrap) return;

    if (top.length === 0) {
      wrap.innerHTML = '<div style="padding: 1.5rem; text-align: center; color: var(--text-muted);">Chưa có dữ liệu</div>';
      return;
    }

    wrap.innerHTML = top.map((p, idx) => `
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.75rem 0; border-bottom: 1px solid var(--border-color);">
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <span style="font-weight: 800; color: var(--accent); font-size: 0.95rem; width: 20px;">#${idx + 1}</span>
          <img src="${App.escapeHTML(p.image || p.fallback_image || p.fallbackImage)}" alt="${App.escapeHTML(p.name)}" style="width: 38px; height: 38px; object-fit: contain; border-radius: 4px; border: 1px solid var(--border-color); padding: 2px;">
          <div>
            <div style="font-size: 0.85rem; font-weight: 600; line-height: 1.2;" class="line-clamp-1">${App.escapeHTML(p.name)}</div>
            <small style="color: var(--text-muted);">${App.escapeHTML(p.brand)} • Tồn: ${App.escapeHTML(p.stock)}</small>
          </div>
        </div>
        <div style="font-weight: 700; font-size: 0.875rem; color: #EF4444; white-space: nowrap;">
          ${App.formatVND(p.price)}
        </div>
      </div>
    `).join('');
  },

  renderRevenueChart(metrics) {
    const chartWrap = document.getElementById('dashboard-chart-container');
    if (!chartWrap) return;

    const counts = metrics.statusCounts || {
      cho_xac_nhan: 0,
      dang_giao: 0,
      da_giao: 0,
      da_huy: 0
    };

    chartWrap.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 1rem;">
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.75rem; text-align: center;">
          <div style="background: #FFFBEB; padding: 0.75rem; border-radius: 8px;">
            <div style="font-size: 0.75rem; color: #92400E; font-weight: 600;">Chờ xác nhận</div>
            <div style="font-size: 1.3rem; font-weight: 800; color: #B45309;">${counts.cho_xac_nhan || 0}</div>
          </div>
          <div style="background: #EFF6FF; padding: 0.75rem; border-radius: 8px;">
            <div style="font-size: 0.75rem; color: #1E40AF; font-weight: 600;">Đang giao</div>
            <div style="font-size: 1.3rem; font-weight: 800; color: #2563EB;">${counts.dang_giao || 0}</div>
          </div>
          <div style="background: #ECFDF5; padding: 0.75rem; border-radius: 8px;">
            <div style="font-size: 0.75rem; color: #065F46; font-weight: 600;">Đã giao</div>
            <div style="font-size: 1.3rem; font-weight: 800; color: #059669;">${counts.da_giao || 0}</div>
          </div>
          <div style="background: #FEF2F2; padding: 0.75rem; border-radius: 8px;">
            <div style="font-size: 0.75rem; color: #991B1B; font-weight: 600;">Đã hủy</div>
            <div style="font-size: 1.3rem; font-weight: 800; color: #DC2626;">${counts.da_huy || 0}</div>
          </div>
        </div>
      </div>
    `;
  },

  /* --------------------------------------------------------------------------
     2. PRODUCT MANAGEMENT (CRUD) & SIDEBAR PRODUCT CLUSTERS
     -------------------------------------------------------------------------- */
  getClusterCatsString(cluster) {
    return (cluster && Array.isArray(cluster.categories))
      ? cluster.categories.map(c => c.id).join(',')
      : '';
  },

  findClusterById(clusterId) {
    if (!clusterId) return null;
    return this.PRODUCT_CLUSTERS.find(c => c.id === clusterId) || null;
  },

  findClusterByCatsValue(catValue) {
    if (!catValue) return null;
    return this.PRODUCT_CLUSTERS.find(c => this.getClusterCatsString(c) === catValue) || null;
  },

  findParentClusterForCategory(catId) {
    if (!catId || String(catId).includes(',')) return null;
    return this.PRODUCT_CLUSTERS.find(c => c.categories.some(sub => sub.id === catId)) || null;
  },

  parseProductFilterFromUrl() {
    try {
      if (typeof window === 'undefined' || !window.location || typeof URLSearchParams === 'undefined') {
        return { cat: '', clusterId: '' };
      }
      const params = new URLSearchParams(window.location.search || '');
      const groupParam = (params.get('group') || '').trim();
      const catParam = (params.get('cat') || '').trim();

      if (groupParam) {
        const cluster = this.findClusterById(groupParam);
        if (cluster) {
          return { cat: this.getClusterCatsString(cluster), clusterId: cluster.id };
        }
      }
      if (catParam) {
        const matchedCluster = this.findClusterByCatsValue(catParam);
        return { cat: catParam, clusterId: matchedCluster ? matchedCluster.id : '' };
      }
    } catch (_) {}
    return { cat: '', clusterId: '' };
  },

  syncProductUrlQuery(catValue = '', clusterId = '', push = false) {
    try {
      if (typeof window === 'undefined' || !window.history || !window.location || typeof URLSearchParams === 'undefined') {
        return;
      }
      const params = new URLSearchParams(window.location.search || '');
      params.delete('group');
      params.delete('cat');
      if (clusterId) {
        params.set('group', clusterId);
      } else if (catValue) {
        params.set('cat', catValue);
      }
      const qs = params.toString();
      const newUrl = `${window.location.pathname}${qs ? '?' + qs : ''}${window.location.hash || ''}`;
      if (push && typeof window.history.pushState === 'function') {
        window.history.pushState({ cat: catValue, clusterId }, '', newUrl);
      } else if (typeof window.history.replaceState === 'function') {
        window.history.replaceState({ cat: catValue, clusterId }, '', newUrl);
      }
    } catch (_) {}
  },

  syncSidebarProductFilterUI() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    const isProductsPage = Boolean(document.getElementById('admin-products-table-body'));
    const allLink = document.querySelector('#admin-sidebar-product-clusters [data-all-products]');
    const clusterLinks = document.querySelectorAll('#admin-sidebar-product-clusters .admin-cluster-link');
    const subcatLinks = document.querySelectorAll('#admin-sidebar-product-clusters .admin-subcat-link');

    if (!isProductsPage) {
      if (allLink) allLink.classList.remove('active');
      clusterLinks.forEach(el => el.classList.remove('active', 'has-active-child'));
      subcatLinks.forEach(el => el.classList.remove('active'));
      return;
    }

    const activeCat = this.activeCategoryFilter || '';
    const activeCluster = this.activeClusterId || '';

    if (allLink) {
      allLink.classList.toggle('active', !activeCat && !activeCluster);
    }

    clusterLinks.forEach(link => {
      const cid = link.dataset.clusterFilter || '';
      const isClusterActive = Boolean(activeCluster && cid === activeCluster);
      link.classList.toggle('active', isClusterActive);
      link.classList.remove('has-active-child');
      if (isClusterActive) {
        const grp = link.closest('.admin-cluster-group');
        if (grp) {
          grp.classList.add('open');
          const toggleBtn = grp.querySelector('.admin-cluster-toggle');
          if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
        }
      }
    });

    subcatLinks.forEach(link => {
      const catId = link.dataset.catFilter || '';
      const isSubActive = Boolean(!activeCluster && activeCat && catId === activeCat);
      link.classList.toggle('active', isSubActive);
      if (isSubActive) {
        const grp = link.closest('.admin-cluster-group');
        if (grp) {
          grp.classList.add('open');
          const toggleBtn = grp.querySelector('.admin-cluster-toggle');
          if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
          const parentLink = grp.querySelector('.admin-cluster-link');
          if (parentLink) parentLink.classList.add('has-active-child');
        }
      }
    });
  },

  async refreshSidebarCategoryCounts(forceFetch = false) {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    const container = document.getElementById('admin-sidebar-product-clusters');
    if (!container) return;

    let categories = (!forceFetch && this.cachedCategories && this.cachedCategories.length > 0)
      ? this.cachedCategories
      : [];

    if (categories.length === 0) {
      try {
        if (window.Api && window.Api.getCategories) {
          categories = await window.Api.getCategories();
        }
      } catch (_) {}
    }

    if (categories.length === 0 && window.db && window.db.getCategories) {
      categories = window.db.getCategories();
    }

    if (categories.length > 0) {
      this.cachedCategories = categories;
    }

    const hasServerCounts = categories.some(c => c.productCount !== undefined && c.productCount !== null);
    if (!hasServerCounts) return;

    const countMap = {};
    let totalCount = 0;
    categories.forEach(c => {
      const n = Number(c.productCount || 0);
      countMap[c.id] = n;
      totalCount += n;
    });

    const totalEl = container.querySelector('[data-total-products-count]');
    if (totalEl) totalEl.textContent = String(totalCount);

    container.querySelectorAll('[data-cat-count]').forEach(el => {
      const cid = el.dataset.catCount;
      if (cid && Object.prototype.hasOwnProperty.call(countMap, cid)) {
        el.textContent = String(countMap[cid]);
      }
    });

    this.PRODUCT_CLUSTERS.forEach(cluster => {
      const sum = cluster.categories.reduce((acc, sub) => acc + (countMap[sub.id] || 0), 0);
      const badge = container.querySelector(`[data-cluster-count="${cluster.id}"]`);
      if (badge) badge.textContent = String(sum);
    });
  },

  async applySidebarProductFilter({ cat = '', clusterId = '', pushHistory = true } = {}) {
    this.activeCategoryFilter = cat;
    this.activeClusterId = clusterId;

    const catFilter = document.getElementById('admin-prod-category-filter');
    if (catFilter) {
      catFilter.value = cat;
    }

    const searchInput = document.getElementById('admin-prod-search');
    const searchQ = searchInput ? searchInput.value.trim() : '';

    this.syncProductUrlQuery(cat, clusterId, pushHistory);
    this.syncSidebarProductFilterUI();

    if (typeof document.querySelector === 'function') {
      document.querySelector('.admin-sidebar')?.classList.remove('open');
    }

    await this.renderProductsTable(cat, searchQ);
  },

  initSidebarProductClusters() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    const navGroup = document.getElementById('admin-nav-products-group');
    if (!navGroup || navGroup.dataset.clustersBound === 'true') return;
    navGroup.dataset.clustersBound = 'true';

    const mainToggle = navGroup.querySelector('.admin-nav-group-toggle');
    if (mainToggle) {
      mainToggle.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const isOpen = navGroup.classList.toggle('open');
        mainToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    navGroup.querySelectorAll('.admin-cluster-toggle').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const clusterGrp = btn.closest('.admin-cluster-group');
        if (!clusterGrp) return;
        const isOpen = clusterGrp.classList.toggle('open');
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    });

    const isPlainLeftClick = (e) => !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && (e.button === undefined || e.button === 0);

    navGroup.addEventListener('click', (event) => {
      if (!document.getElementById('admin-products-table-body')) return;
      if (!isPlainLeftClick(event)) return;

      const mainProductsLink = event.target.closest('#admin-nav-products-link');
      if (mainProductsLink) {
        event.preventDefault();
        navGroup.classList.add('open');
        if (mainToggle) mainToggle.setAttribute('aria-expanded', 'true');
        this.applySidebarProductFilter({ cat: '', clusterId: '', pushHistory: true });
        return;
      }

      const allLink = event.target.closest('[data-all-products]');
      if (allLink) {
        event.preventDefault();
        this.applySidebarProductFilter({ cat: '', clusterId: '', pushHistory: true });
        return;
      }

      const clusterLink = event.target.closest('.admin-cluster-link');
      if (clusterLink) {
        event.preventDefault();
        const clusterId = clusterLink.dataset.clusterFilter || '';
        const clusterCats = clusterLink.dataset.clusterCats || '';
        const clusterGrp = clusterLink.closest('.admin-cluster-group');
        if (clusterGrp) {
          const wasAlreadyActive = this.activeClusterId === clusterId;
          const nextOpen = wasAlreadyActive ? !clusterGrp.classList.contains('open') : true;
          clusterGrp.classList.toggle('open', nextOpen);
          const toggleBtn = clusterGrp.querySelector('.admin-cluster-toggle');
          if (toggleBtn) toggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        }
        this.applySidebarProductFilter({ cat: clusterCats, clusterId, pushHistory: true });
        return;
      }

      const subcatLink = event.target.closest('.admin-subcat-link');
      if (subcatLink) {
        event.preventDefault();
        const catId = subcatLink.dataset.catFilter || '';
        this.applySidebarProductFilter({ cat: catId, clusterId: '', pushHistory: true });
      }
    });

    this.refreshSidebarCategoryCounts();
  },

  async initProducts() {
    if (!await window.auth.requireAdmin()) return;
    this.initSidebarProductClusters();
    const initial = this.parseProductFilterFromUrl();
    this.activeCategoryFilter = initial.cat;
    this.activeClusterId = initial.clusterId;
    this.syncSidebarProductFilterUI();

    await this.renderProductsTable(this.activeCategoryFilter, '');
    this.bindProductEvents();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !this._popstateProductsBound) {
      this._popstateProductsBound = true;
      window.addEventListener('popstate', () => {
        if (!document.getElementById('admin-products-table-body')) return;
        const parsed = this.parseProductFilterFromUrl();
        this.applySidebarProductFilter({ cat: parsed.cat, clusterId: parsed.clusterId, pushHistory: false });
      });
    }
  },

  async renderProductsTable(filterCat = '', searchQ = '') {
    const tbody = document.getElementById('admin-products-table-body');
    if (!tbody) return;

    let products = [];
    let apiError = null;
    try {
      if (!window.Api || !window.Api.getAdminProducts) throw new Error('Không kết nối được API quản trị sản phẩm.');
      const filters = {};
      if (filterCat) filters.cat = filterCat;
      if (searchQ) filters.q = searchQ;
      products = await window.Api.getAdminProducts(filters);
    } catch (err) {
      apiError = err;
    }

    this.cachedProducts = products;

    if (apiError) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center" style="padding:2.5rem;color:var(--danger);">Không tải được danh sách sản phẩm từ máy chủ. Dữ liệu cache không được xem là dữ liệu quản trị hiện tại.</td></tr>';
      return;
    }

    if (products.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center" style="padding: 2.5rem;">Không tìm thấy sản phẩm nào</td></tr>';
      this.syncBulkSelectionUI();
      return;
    }

    tbody.innerHTML = products.map(p => {
      const idStr = String(p.id);
      const isChecked = this.selectedProductIds.has(idStr);
      const origPrice = Number(p.originalPrice || p.original_price || 0);
      const salePrice = Number(p.price || 0);
      const discountPct = Number(p.discountPercent || p.discount_percent || 0);
      const hasDiscount = origPrice > salePrice && discountPct > 0;

      return `
      <tr>
        <td style="text-align: center;">
          <input type="checkbox" class="admin-prod-checkbox" value="${App.escapeHTML(idStr)}" ${isChecked ? 'checked' : ''} aria-label="Chọn ${App.escapeHTML(p.name)}">
        </td>
        <td>
          <img src="${App.escapeHTML(p.image || p.fallbackImage)}" alt="${App.escapeHTML(p.name)}" class="table-product-thumb">
        </td>
        <td><code>${App.escapeHTML(p.sku)}</code></td>
        <td>
          <div style="font-weight: 600; max-width: 280px;" class="line-clamp-2">${App.escapeHTML(p.name)}</div>
        </td>
        <td><span class="badge badge-primary">${App.escapeHTML(p.categoryName || p.category_name || p.category)}</span></td>
        <td class="prod-price-cell">
          <div style="font-weight: 700; color: #EF4444;">${App.formatVND(salePrice)}</div>
          ${hasDiscount ? `
            <div class="prod-price-orig-row">
              <span class="prod-price-orig">${App.formatVND(origPrice)}</span>
              <span class="badge badge-danger" style="font-size: 0.7rem; padding: 0.1rem 0.35rem;">-${discountPct}%</span>
            </div>
          ` : ''}
        </td>
        <td>
          ${p.stock > 0
            ? `<span class="badge badge-success">${p.stock} cái</span>`
            : `<span class="badge badge-danger">Hết hàng</span>`}
        </td>
        <td>
          <div class="table-actions">
            <button type="button" class="btn-action" title="Chỉnh sửa" data-product-action="edit" data-product-id="${App.escapeHTML(p.id)}">✏️</button>
            <button type="button" class="btn-action btn-action-delete" title="Xóa sản phẩm" data-product-action="delete" data-product-id="${App.escapeHTML(p.id)}">🗑️</button>
          </div>
        </td>
      </tr>
    `;
    }).join('');

    this.syncBulkSelectionUI();
  },

  bindProductEvents() {
    const searchInput = document.getElementById('admin-prod-search');
    const catFilter = document.getElementById('admin-prod-category-filter');
    const productsTable = document.getElementById('admin-products-table-body');

    if (productsTable && !productsTable.dataset.actionsBound) {
      productsTable.dataset.actionsBound = 'true';
      productsTable.addEventListener('click', event => {
        const button = event.target.closest('[data-product-action]');
        if (!button) return;
        const productId = button.dataset.productId;
        if (button.dataset.productAction === 'edit') this.openEditProductModal(productId);
        if (button.dataset.productAction === 'delete') this.deleteProduct(productId);
      });

      productsTable.addEventListener('change', event => {
        const cb = event.target.closest('.admin-prod-checkbox');
        if (!cb) return;
        if (cb.checked) this.selectedProductIds.add(String(cb.value));
        else this.selectedProductIds.delete(String(cb.value));
        this.syncBulkSelectionUI();
      });
    }

    const selectAllCb = document.getElementById('admin-prod-select-all');
    if (selectAllCb && !selectAllCb.dataset.bound) {
      selectAllCb.dataset.bound = 'true';
      selectAllCb.addEventListener('change', () => {
        const checkboxes = document.querySelectorAll('#admin-products-table-body .admin-prod-checkbox');
        checkboxes.forEach(cb => {
          cb.checked = selectAllCb.checked;
          if (selectAllCb.checked) this.selectedProductIds.add(String(cb.value));
          else this.selectedProductIds.delete(String(cb.value));
        });
        this.syncBulkSelectionUI();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const effectiveCat = this.activeCategoryFilter || (catFilter ? catFilter.value : '');
        this.renderProductsTable(effectiveCat, searchInput.value.trim());
      });
    }

    if (catFilter) {
      (async () => {
        let categories = [];
        try {
          if (window.Api && window.Api.getCategories) {
            categories = await window.Api.getCategories();
          }
        } catch (e) {}

        if (categories.length === 0 && window.db && window.db.getCategories) {
          categories = window.db.getCategories();
        }

        this.cachedCategories = categories;

        catFilter.innerHTML = '<option value="">-- Tất cả danh mục --</option>';
        const bulkCatSelect = document.getElementById('bulk-discount-category');
        if (bulkCatSelect) {
          bulkCatSelect.innerHTML = '<option value="">-- Chọn danh mục / cụm sản phẩm --</option>';
        }

        const clusterOptGroup = document.createElement('optgroup');
        clusterOptGroup.label = 'Theo cụm sản phẩm cùng loại';
        const bulkClusterOptGroup = bulkCatSelect ? document.createElement('optgroup') : null;
        if (bulkClusterOptGroup) bulkClusterOptGroup.label = 'Theo cụm sản phẩm cùng loại';

        this.PRODUCT_CLUSTERS.forEach(cluster => {
          const catsVal = this.getClusterCatsString(cluster);
          const opt = document.createElement('option');
          opt.value = catsVal;
          opt.textContent = `Cụm: ${cluster.name}`;
          clusterOptGroup.appendChild(opt);

          if (bulkClusterOptGroup) {
            const opt2 = document.createElement('option');
            opt2.value = catsVal;
            opt2.textContent = `Cụm: ${cluster.name}`;
            bulkClusterOptGroup.appendChild(opt2);
          }
        });
        catFilter.appendChild(clusterOptGroup);
        if (bulkCatSelect && bulkClusterOptGroup) {
          bulkCatSelect.appendChild(bulkClusterOptGroup);
        }

        const catOptGroup = document.createElement('optgroup');
        catOptGroup.label = 'Danh mục chi tiết';
        const bulkCatOptGroup = bulkCatSelect ? document.createElement('optgroup') : null;
        if (bulkCatOptGroup) bulkCatOptGroup.label = 'Danh mục chi tiết';

        categories.forEach(cat => {
          const opt = document.createElement('option');
          opt.value = cat.id;
          opt.textContent = cat.name;
          catOptGroup.appendChild(opt);

          if (bulkCatOptGroup) {
            const opt2 = document.createElement('option');
            opt2.value = cat.id;
            opt2.textContent = cat.name;
            bulkCatOptGroup.appendChild(opt2);
          }
        });
        catFilter.appendChild(catOptGroup);
        if (bulkCatSelect && bulkCatOptGroup) {
          bulkCatSelect.appendChild(bulkCatOptGroup);
        }

        if (this.activeCategoryFilter) {
          catFilter.value = this.activeCategoryFilter;
        }
        this.refreshSidebarCategoryCounts();
      })();

      catFilter.addEventListener('change', () => {
        const val = catFilter.value || '';
        const matchedCluster = this.findClusterByCatsValue(val);
        this.activeCategoryFilter = val;
        this.activeClusterId = matchedCluster ? matchedCluster.id : '';
        this.syncProductUrlQuery(this.activeCategoryFilter, this.activeClusterId, true);
        this.syncSidebarProductFilterUI();
        this.renderProductsTable(val, searchInput ? searchInput.value.trim() : '');
      });
    }

    const form = document.getElementById('product-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveProductForm();
      });
    }

    // Bulk Discount modal events
    const bulkForm = document.getElementById('bulk-discount-form');
    if (bulkForm && !bulkForm.dataset.bound) {
      bulkForm.dataset.bound = 'true';
      const scopeSel = document.getElementById('bulk-discount-scope');
      const catSel = document.getElementById('bulk-discount-category');
      const typeSel = document.getElementById('bulk-discount-type');
      const valInput = document.getElementById('bulk-discount-value');

      scopeSel?.addEventListener('change', () => this.updateBulkDiscountFormUI());
      catSel?.addEventListener('change', () => this.updateBulkDiscountFormUI());
      typeSel?.addEventListener('change', () => this.updateBulkDiscountFormUI());
      valInput?.addEventListener('input', () => this.updateBulkDiscountFormUI());

      document.querySelectorAll('#bulk-quick-percent-pills [data-quick-pct]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (typeSel) typeSel.value = 'percent';
          if (valInput) valInput.value = btn.dataset.quickPct;
          this.updateBulkDiscountFormUI();
        });
      });

      bulkForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitBulkDiscountForm();
      });
    }
  },

  syncBulkSelectionUI() {
    const count = this.selectedProductIds.size;
    const bar = document.getElementById('bulk-selection-bar');
    const countEl = document.getElementById('bulk-selected-count');
    const selectAllCb = document.getElementById('admin-prod-select-all');
    const visibleCbs = Array.from(document.querySelectorAll('#admin-products-table-body .admin-prod-checkbox'));

    if (bar) bar.style.display = count > 0 ? 'flex' : 'none';
    if (countEl) countEl.textContent = String(count);

    if (selectAllCb) {
      const checkedVisible = visibleCbs.filter(cb => cb.checked).length;
      selectAllCb.checked = visibleCbs.length > 0 && checkedVisible === visibleCbs.length;
      selectAllCb.indeterminate = checkedVisible > 0 && checkedVisible < visibleCbs.length;
    }
  },

  clearSelectedProducts() {
    this.selectedProductIds.clear();
    document.querySelectorAll('#admin-products-table-body .admin-prod-checkbox').forEach(cb => {
      cb.checked = false;
    });
    this.syncBulkSelectionUI();
  },

  openBulkDiscountModal(preferredScope = '') {
    const scopeSel = document.getElementById('bulk-discount-scope');
    const catFilter = document.getElementById('admin-prod-category-filter');
    const bulkCatSel = document.getElementById('bulk-discount-category');
    const selectedCount = this.selectedProductIds.size;

    if (scopeSel) {
      const firstOpt = scopeSel.querySelector('option[value="selected"]');
      if (firstOpt) {
        firstOpt.textContent = `Các sản phẩm đã tick chọn trong bảng (${selectedCount} sản phẩm)`;
      }
      if (preferredScope) {
        scopeSel.value = preferredScope;
      } else if (selectedCount > 0) {
        scopeSel.value = 'selected';
      } else if (catFilter && catFilter.value) {
        scopeSel.value = 'category';
      } else {
        scopeSel.value = 'category';
      }
    }

    if (bulkCatSel && catFilter && catFilter.value && !bulkCatSel.value) {
      bulkCatSel.value = catFilter.value;
    }

    this.updateBulkDiscountFormUI();
    App.openModal('modal-bulk-discount');
  },

  updateBulkDiscountFormUI() {
    const scope = document.getElementById('bulk-discount-scope')?.value || 'selected';
    const catWrap = document.getElementById('bulk-discount-category-wrap');
    const catSel = document.getElementById('bulk-discount-category');
    const type = document.getElementById('bulk-discount-type')?.value || 'percent';
    const valWrap = document.getElementById('bulk-discount-value-wrap');
    const valLabel = document.getElementById('bulk-discount-value-label');
    const valInput = document.getElementById('bulk-discount-value');
    const pillsWrap = document.getElementById('bulk-quick-percent-pills');
    const hintEl = document.getElementById('bulk-discount-hint');
    const previewEl = document.getElementById('bulk-discount-preview');

    if (catWrap) catWrap.style.display = scope === 'category' ? 'block' : 'none';
    if (valWrap) valWrap.style.display = type === 'clear' ? 'none' : 'block';

    if (type === 'percent') {
      if (valLabel) valLabel.innerHTML = 'Mức giảm (%) <span class="required">*</span>';
      if (valInput) {
        valInput.min = '1';
        valInput.max = '90';
        valInput.step = '1';
        valInput.placeholder = 'Ví dụ: 15';
        if (Number(valInput.value) > 90) valInput.value = '15';
      }
      if (pillsWrap) pillsWrap.style.display = 'flex';
      if (hintEl) hintEl.textContent = 'Tính trên giá gốc niêm yết, giá sau giảm tự làm tròn hàng nghìn VND.';
    } else if (type === 'fixed') {
      if (valLabel) valLabel.innerHTML = 'Số tiền giảm (VND) <span class="required">*</span>';
      if (valInput) {
        valInput.min = '1000';
        valInput.removeAttribute('max');
        valInput.step = '10000';
        valInput.placeholder = 'Ví dụ: 500000';
        if (Number(valInput.value) > 0 && Number(valInput.value) < 1000) valInput.value = '500000';
      }
      if (pillsWrap) pillsWrap.style.display = 'none';
      if (hintEl) hintEl.textContent = 'Trừ trực tiếp vào giá gốc niêm yết (giá sau giảm tối thiểu 1.000 ₫).';
    }

    if (previewEl) {
      let scopeText = '';
      if (scope === 'selected') {
        const cnt = this.selectedProductIds.size;
        scopeText = cnt > 0
          ? `<strong>${cnt} sản phẩm</strong> đã chọn`
          : '<span style="color: #DC2626;">chưa có sản phẩm nào được tick chọn</span>';
      } else if (scope === 'category') {
        const selectedOpt = catSel && catSel.selectedOptions[0];
        scopeText = catSel && catSel.value
          ? `toàn bộ danh mục <strong>${App.escapeHTML(selectedOpt ? selectedOpt.textContent : catSel.value)}</strong>`
          : '<span style="color: #DC2626;">chưa chọn danh mục</span>';
      } else {
        scopeText = '<strong>toàn bộ sản phẩm</strong> trên cửa hàng';
      }

      const val = Number(valInput?.value || 0);
      let actionText = '';
      if (type === 'clear') {
        actionText = 'Gỡ toàn bộ khuyến mãi và <strong>khôi phục giá gốc</strong> cho';
      } else if (type === 'percent') {
        actionText = `Giảm đồng thời <strong>${val > 0 ? val : 0}%</strong> cho`;
      } else {
        actionText = `Giảm trực tiếp <strong>${App.formatVND(val > 0 ? val : 0)}</strong> cho`;
      }

      previewEl.innerHTML = `<i class="fa-solid fa-circle-info" style="color: #2563EB;" aria-hidden="true"></i> <span>${actionText} ${scopeText}.</span>`;
    }
  },

  async submitBulkDiscountForm() {
    const scope = document.getElementById('bulk-discount-scope')?.value || 'selected';
    const categoryId = document.getElementById('bulk-discount-category')?.value || '';
    const discountType = document.getElementById('bulk-discount-type')?.value || 'percent';
    const discountValue = Number(document.getElementById('bulk-discount-value')?.value || 0);
    const productIds = Array.from(this.selectedProductIds).map(id => parseInt(id, 10)).filter(id => Number.isInteger(id));

    if (scope === 'selected' && productIds.length === 0) {
      App.showToast('Vui lòng tick chọn ít nhất 1 sản phẩm trong bảng trước.', 'warning', 'Giảm giá hàng loạt');
      return;
    }
    if (scope === 'category' && !categoryId) {
      App.showToast('Vui lòng chọn danh mục áp dụng.', 'warning', 'Giảm giá hàng loạt');
      return;
    }
    if (discountType === 'percent' && (discountValue < 1 || discountValue > 90)) {
      App.showToast('Mức giảm phần trăm phải từ 1% đến 90%.', 'warning', 'Giảm giá hàng loạt');
      return;
    }
    if (discountType === 'fixed' && discountValue <= 0) {
      App.showToast('Số tiền giảm phải lớn hơn 0 VND.', 'warning', 'Giảm giá hàng loạt');
      return;
    }

    const submitBtn = document.getElementById('btn-bulk-discount-submit');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.dataset.origHtml = submitBtn.dataset.origHtml || submitBtn.innerHTML;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang áp dụng...';
    }

    try {
      const res = await window.Api.bulkDiscountAdminProducts({
        scope,
        productIds,
        categoryId,
        discountType,
        discountValue
      });

      App.closeModal('modal-bulk-discount');
      this.clearSelectedProducts();
      const catFilter = this.activeCategoryFilter || document.getElementById('admin-prod-category-filter')?.value || '';
      const searchQ = document.getElementById('admin-prod-search')?.value.trim() || '';
      await this.renderProductsTable(catFilter, searchQ);
      App.showToast(res.message || 'Cập nhật giảm giá đồng thời thành công!', 'success', 'Giảm giá hàng loạt');
    } catch (err) {
      App.showToast(err.message || 'Không thể áp dụng giảm giá hàng loạt.', 'danger', 'Lỗi');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        if (submitBtn.dataset.origHtml) submitBtn.innerHTML = submitBtn.dataset.origHtml;
      }
    }
  },

  openAddProductModal() {
    this.activeEditProductId = null;
    const form = document.getElementById('product-form');
    if (form) form.reset();
    document.getElementById('modal-product-title').textContent = 'Thêm sản phẩm mới';
    const skuInput = document.getElementById('prod-sku');
    if (skuInput) {
      skuInput.value = `SP-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    App.openModal('modal-product-form');
  },

  async openEditProductModal(productId) {
    let product = this.cachedProducts.find(p => String(p.id) === String(productId));
    if (!product && window.Api) {
      try {
        const res = await window.Api.getProductById(productId);
        product = res.product;
      } catch (err) {
        App.showToast(err.message || 'Không tải được sản phẩm từ máy chủ.', 'danger');
        return;
      }
    }
    if (!product) {
      App.showToast('Không tìm thấy sản phẩm trên máy chủ.', 'warning');
      return;
    }

    this.activeEditProductId = product.id;
    document.getElementById('modal-product-title').textContent = `Chỉnh sửa: ${product.name}`;

    document.getElementById('prod-name').value = product.name || '';
    document.getElementById('prod-sku').value = product.sku || '';
    document.getElementById('prod-brand').value = product.brand || '';
    document.getElementById('prod-category').value = product.category || product.category_id || '';
    document.getElementById('prod-price').value = product.price || '';
    document.getElementById('prod-original-price').value = product.originalPrice || product.original_price || '';
    document.getElementById('prod-stock').value = product.stock || 0;
    document.getElementById('prod-image').value = product.image || '';
    document.getElementById('prod-desc').value = product.description || '';

    App.openModal('modal-product-form');
  },

  async saveProductForm() {
    const name = document.getElementById('prod-name').value.trim();
    const sku = document.getElementById('prod-sku').value.trim();
    const brand = document.getElementById('prod-brand').value.trim();
    const category = document.getElementById('prod-category').value;
    const price = parseInt(document.getElementById('prod-price').value, 10);
    const originalPrice = parseInt(document.getElementById('prod-original-price').value, 10) || null;
    const stock = parseInt(document.getElementById('prod-stock').value, 10) || 0;
    const image = document.getElementById('prod-image').value.trim();
    const desc = document.getElementById('prod-desc').value.trim();

    if (!name || !sku || !brand || isNaN(price) || price <= 0) {
      App.showToast('Vui lòng điền đầy đủ tên, mã SKU, thương hiệu và giá hợp lệ!', 'warning');
      return;
    }

    const payload = {
      name,
      sku: sku.toUpperCase(),
      brand,
      category,
      price,
      originalPrice,
      stock,
      image: image || createTechPlaceholder(name, brand),
      fallbackImage: createTechPlaceholder(name, brand),
      description: desc || 'Mô tả đang được cập nhật.',
      specs: {
        'Thương hiệu': brand,
        'Mã sản phẩm': sku,
        'Bảo hành': '24-36 tháng chính hãng'
      }
    };

    try {
      if (this.activeEditProductId) {
        if (!window.Api || !window.Api.updateAdminProduct) throw new Error('Không kết nối được API quản trị sản phẩm.');
        await window.Api.updateAdminProduct(this.activeEditProductId, payload);
      } else {
        if (!window.Api || !window.Api.createAdminProduct) throw new Error('Không kết nối được API quản trị sản phẩm.');
        await window.Api.createAdminProduct(payload);
      }
    } catch (err) {
      const message = err.status === 401 || err.status === 403
        ? 'Phiên quản trị không hợp lệ. Hãy đăng nhập lại; sản phẩm chưa được lưu.'
        : (err.message || 'Không thể lưu sản phẩm trên máy chủ. Sản phẩm chưa được lưu.');
      App.showToast(message, 'danger', 'Lưu sản phẩm thất bại');
      return;
    }

    App.showToast(this.activeEditProductId ? 'Cập nhật sản phẩm thành công!' : 'Thêm sản phẩm mới thành công!', 'success');
    App.closeModal('modal-product-form');
    const currentSearch = document.getElementById('admin-prod-search')?.value?.trim() || '';
    await this.renderProductsTable(this.activeCategoryFilter || '', currentSearch);
    this.refreshSidebarCategoryCounts(true);
  },

  async deleteProduct(productId) {
    const p = this.cachedProducts.find(item => String(item.id) === String(productId));
    const prodName = p ? p.name : productId;

    App.confirmAction(`Bạn có chắc chắn muốn xóa vĩnh viễn sản phẩm "${prodName}"?`, async () => {
      try {
        if (!window.Api || !window.Api.deleteAdminProduct) throw new Error('Không kết nối được API quản trị sản phẩm.');
        await window.Api.deleteAdminProduct(productId);
      } catch (err) {
        App.showToast(err.message || 'Không thể xóa sản phẩm trên máy chủ.', 'danger', 'Xóa sản phẩm thất bại');
        return;
      }
      App.showToast('Đã xóa sản phẩm thành công', 'info');
      const currentSearch = document.getElementById('admin-prod-search')?.value?.trim() || '';
      await this.renderProductsTable(this.activeCategoryFilter || '', currentSearch);
      this.refreshSidebarCategoryCounts(true);
    }, 'Xóa sản phẩm');
  },

  /* --------------------------------------------------------------------------
     3. ORDER MANAGEMENT
     -------------------------------------------------------------------------- */
  async initOrders() {
    if (!await window.auth.requireAdmin()) return;
    await this.renderOrdersTable();
    this.bindOrderEvents();
    this.startOrdersAutoRefresh();
  },

  startOrdersAutoRefresh() {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      const statusFilter = document.getElementById('admin-order-status-filter');
      const searchInput = document.getElementById('admin-order-search');
      this.renderOrdersTable(statusFilter?.value || '', searchInput?.value.trim() || '');
    };

    if (this.ordersRefreshTimer) clearInterval(this.ordersRefreshTimer);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    this.ordersRefreshTimer = setInterval(refresh, 15000);
  },

  async renderOrdersTable(filterStatus = '', searchQ = '') {
    const tbody = document.getElementById('admin-orders-table-body');
    if (!tbody) return;

    let orders = [];
    let apiError = null;
    try {
      if (!window.Api || !window.Api.getAdminOrders) throw new Error('Admin orders API is unavailable');
      // Fetch unfiltered rows first so cached copies cannot reappear merely
      // because the matching server row was excluded by a filter.
      orders = await window.Api.getAdminOrders();
    } catch (err) {
      console.error('API getAdminOrders error:', err);
      apiError = err;
    }

    this.serverOrders = orders;

    // Merge real browser cache entries only. Storage's demo fixtures are not
    // customer data and must never be presented as records to import.
    if (window.db && window.db.getLocalOrders) {
      const serverOrderCodes = new Set(orders.map(order => String(order.order_code || order.orderCode || '').toLowerCase()).filter(Boolean));
      let localOrders = window.db.getLocalOrders()
        .filter(order => !serverOrderCodes.has(String(order.order_code || order.orderCode || order.id || '').toLowerCase()))
        .map(order => ({ ...order, _localOnly: true }));
      orders = [...orders, ...localOrders];
    }

    if (filterStatus) orders = orders.filter(o => (o.order_status || o.orderStatus) === filterStatus);
    if (searchQ) {
      const q = searchQ.toLowerCase();
      orders = orders.filter(o =>
        String(o.order_code || o.orderCode || o.id || '').toLowerCase().includes(q) ||
        String(o.customer_name || o.customerName || '').toLowerCase().includes(q) ||
        String(o.customer_phone || o.customerPhone || '').includes(q)
      );
    }
    orders.sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0));

    this.cachedOrders = orders;

    if (orders.length === 0) {
      tbody.innerHTML = apiError
        ? '<tr><td colspan="7" class="text-center" style="padding: 2.5rem;">Không kết nối được máy chủ; hiện cũng không có đơn hàng lưu trên trình duyệt.</td></tr>'
        : '<tr><td colspan="7" class="text-center" style="padding: 2.5rem;">Không tìm thấy đơn hàng nào</td></tr>';
      return;
    }

    const apiNotice = apiError
      ? '<tr><td colspan="7" style="background:#FEF2F2;color:#991B1B;padding:.75rem 1rem;">Không tải được danh sách từ máy chủ. Các dòng hiện ra chỉ là bản lưu cục bộ và chưa xác nhận trạng thái trên máy chủ.</td></tr>'
      : '';
    const localNotice = orders.some(o => o._localOnly)
      ? '<tr><td colspan="7" style="background:#FFF7ED;color:#9A3412;padding:.75rem 1rem;">Một số dữ liệu dưới đây chỉ lưu trên trình duyệt. Có thể tải bản sao JSON hoặc đồng bộ an toàn; dữ liệu gốc trên trình duyệt sẽ được giữ lại. <button type="button" class="btn btn-outline btn-sm" onclick="AdminController.exportLegacyData()">Tải bản sao JSON</button> <button type="button" class="btn btn-outline btn-sm" onclick="AdminController.syncLocalOrders()">Đồng bộ lên máy chủ</button></td></tr>'
      : '';

    tbody.innerHTML = apiNotice + localNotice + orders.map(o => {
      const orderId = o.id || o.order_code || o.orderCode;
      const orderCode = o.order_code || o.orderCode || o.id;
      const custName = o.customer_name || o.customerName || 'N/A';
      const custPhone = o.customer_phone || o.customerPhone || '';
      const orderDate = o.created_at || o.createdAt;
      const totalAmount = o.total || 0;
      const pMethod = o.payment_method || o.paymentMethod || 'COD';
      const pStatus = o.payment_status || o.paymentStatus || 'pending';
      const oStatus = o.order_status || o.orderStatus || 'cho_xac_nhan';
      const escapedOrderId = App.escapeHTML(orderId);

      return `
        <tr>
          <td><strong>#${App.escapeHTML(orderCode)}</strong>${o._localOnly ? '<br><small style="color:#9A3412;">Lưu trên trình duyệt</small>' : ''}</td>
          <td>
            <div style="font-weight: 600;">${App.escapeHTML(custName)}</div>
            <small style="color: var(--text-muted);">${App.escapeHTML(custPhone)}</small>
          </td>
          <td>${App.escapeHTML(App.formatDateTime(orderDate))}</td>
          <td style="font-weight: 700; color: #EF4444;">${App.formatVND(totalAmount)}</td>
          <td>
            <span class="badge ${pMethod === 'VNPAY' ? 'badge-primary' : 'badge-secondary'}">${App.escapeHTML(pMethod)}</span>
            <br><small style="color: ${pStatus === 'paid' ? 'var(--success)' : 'var(--warning)'};">${pStatus === 'paid' ? 'Đã TT' : 'Chưa TT'}</small>
          </td>
          <td>${OrdersPage.getStatusBadge ? OrdersPage.getStatusBadge(oStatus) : App.escapeHTML(oStatus)}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-outline btn-sm" data-order-action="view" data-order-id="${escapedOrderId}">${o._localOnly ? 'Xem' : 'Xem & Sửa'}</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  bindOrderEvents() {
    const searchInput = document.getElementById('admin-order-search');
    const statusFilter = document.getElementById('admin-order-status-filter');
    const ordersTable = document.getElementById('admin-orders-table-body');

    if (ordersTable && !ordersTable.dataset.actionsBound) {
      ordersTable.dataset.actionsBound = 'true';
      ordersTable.addEventListener('click', event => {
        const button = event.target.closest('[data-order-action="view"]');
        if (button) this.openViewOrderModal(button.dataset.orderId);
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        this.renderOrdersTable(statusFilter ? statusFilter.value : '', searchInput.value.trim());
      });
    }

    if (statusFilter) {
      statusFilter.addEventListener('change', () => {
        this.renderOrdersTable(statusFilter.value, searchInput ? searchInput.value.trim() : '');
      });
    }
  },

  async openViewOrderModal(orderId) {
    let order = this.cachedOrders.find(o =>
      [o.id, o.order_code, o.orderCode].some(value => value !== undefined && String(value) === String(orderId))
    );
    if (!order && window.Api) {
      try {
        order = await window.Api.getOrderById(orderId);
      } catch (e) {}
    }
    if (!order) return;

    const modalBody = document.getElementById('modal-order-body');
    if (!modalBody) return;

    const orderCode = order.order_code || order.orderCode || order.id;
    const custName = order.customer_name || order.customerName;
    const custPhone = order.customer_phone || order.customerPhone;
    const custEmail = order.customer_email || order.customerEmail;
    const address = order.shipping_address || order.shippingAddress;
    const currentStatus = order.order_status || order.orderStatus;
    const totalAmount = order.total || 0;
    const items = order.items || [];

    document.getElementById('modal-order-title').textContent = `Quản lý đơn hàng #${orderCode}`;

    modalBody.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem; background: #F8FAFC; padding: 1rem; border-radius: 8px;">
        <div>
          <div style="font-size: 0.8rem; color: #64748B;">Khách hàng:</div>
          <strong style="display:block;">${App.escapeHTML(custName)}</strong>
          <div>${App.escapeHTML(custPhone)} | ${App.escapeHTML(custEmail)}</div>
        </div>
        <div>
          <div style="font-size: 0.8rem; color: #64748B;">Địa chỉ nhận hàng:</div>
          <div>${App.escapeHTML(address)}</div>
        </div>
      </div>

      <div style="margin-bottom: 1.25rem;">
        <label class="form-label">${order._localOnly ? 'Trạng thái lưu trên trình duyệt (chỉ đọc):' : 'Cập nhật trạng thái xử lý đơn hàng:'}</label>
        <select id="modal-order-status-select" class="form-control" style="font-weight: 600;" ${order._localOnly ? 'disabled' : ''}>
          <option value="cho_xac_nhan" ${currentStatus === 'cho_xac_nhan' ? 'selected' : ''}>⏳ Chờ xác nhận</option>
          <option value="dang_giao" ${currentStatus === 'dang_giao' ? 'selected' : ''}>🚚 Đang giao hàng</option>
          <option value="da_giao" ${currentStatus === 'da_giao' ? 'selected' : ''}>✅ Đã giao thành công</option>
          <option value="da_huy" ${currentStatus === 'da_huy' ? 'selected' : ''}>❌ Hủy đơn hàng</option>
        </select>
      </div>

      <div style="max-height: 220px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 6px; padding: 0.5rem; margin-bottom: 1rem;">
        ${items.map(i => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.4rem 0; border-bottom: 1px dashed var(--border-color); font-size: 0.85rem;">
            <span>${App.escapeHTML(i.product_name || i.name)} (x${App.escapeHTML(i.quantity)})</span>
            <strong>${App.formatVND(i.subtotal || i.price * i.quantity)}</strong>
          </div>
        `).join('')}
      </div>

      <div style="display: flex; justify-content: space-between; font-size: 1.1rem; font-weight: 800;">
        <span>Tổng thanh toán:</span>
        <span style="color: #EF4444;">${App.formatVND(totalAmount)}</span>
      </div>
    `;

    document.getElementById('btn-save-order-status').onclick = () => {
      const newStatus = document.getElementById('modal-order-status-select').value;
      App.confirmAction(`Bạn có chắc chắn muốn đổi trạng thái đơn hàng #${orderCode} sang "${newStatus}"?`, async () => {
        try {
          if (order._localOnly) {
            App.showToast('Đơn này chỉ lưu trên trình duyệt và đang ở chế độ chỉ đọc. Hãy đồng bộ trước khi thay đổi trạng thái.', 'warning');
            return;
          }
          if (window.Api && window.Api.updateAdminOrderStatus) {
            await window.Api.updateAdminOrderStatus(order.id, newStatus);
          } else {
            throw new Error('Không kết nối được API quản trị đơn hàng.');
          }
          App.closeModal('modal-order-detail');
          App.showToast(`Đã cập nhật trạng thái đơn #${orderCode}`, 'success');
          await this.renderOrdersTable();
        } catch (err) {
          App.showToast(err.message || 'Lỗi cập nhật trạng thái đơn', 'danger');
        }
      }, 'Cập nhật trạng thái đơn');
    };

    App.openModal('modal-order-detail');
  },

  async syncLocalOrders() {
    const serverCodes = new Set((this.serverOrders || []).map(order =>
      String(order.order_code || order.orderCode || '').toLowerCase()
    ).filter(Boolean));
    const localOrders = window.db && window.db.getLocalOrders
      ? window.db.getLocalOrders().filter(order => !serverCodes.has(String(order.order_code || order.orderCode || order.id || '').toLowerCase()))
      : [];
    if (!localOrders.length) {
      App.showToast('Không có đơn cục bộ nào cần đồng bộ.', 'info');
      return;
    }

    App.confirmAction(
      `Đồng bộ ${localOrders.length} đơn cũ lên máy chủ? Đơn trùng mã sẽ được bỏ qua và tồn kho không bị trừ lại.`,
      async () => {
        try {
          const localCodes = new Set(localOrders.map(order => String(order.order_code || order.orderCode || order.id || '').toLowerCase()));
          const payload = window.db.getLegacyDataSnapshot().orders.filter(order => localCodes.has(order.order_code.toLowerCase()));
          const result = await window.Api.importAdminOrders(payload);
          App.showToast(result.message || 'Đã đồng bộ đơn cũ.', result.failed ? 'warning' : 'success');
          await this.renderOrdersTable();
        } catch (err) {
          App.showToast(err.message || 'Không thể đồng bộ đơn hàng lên máy chủ.', 'danger');
        }
      },
      'Đồng bộ đơn hàng cũ'
    );
  },

  /* --------------------------------------------------------------------------
     4. USER MANAGEMENT (CRUD)
     -------------------------------------------------------------------------- */
  async initUsers() {
    if (!await window.auth.requireAdmin()) return;
    await this.renderUsersTable();
    this.bindUserEvents();
    this.startUsersAutoRefresh();
  },

  startUsersAutoRefresh() {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      const searchInput = document.getElementById('admin-user-search');
      this.renderUsersTable(searchInput?.value.trim() || '');
    };

    if (this.usersRefreshTimer) clearInterval(this.usersRefreshTimer);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    this.usersRefreshTimer = setInterval(refresh, 15000);
  },

  async syncLocalUsers() {
    const serverEmails = new Set((this.serverUsers || []).map(user => String(user.email || '').toLowerCase()));
    const localUsers = window.db && window.db.getLocalUsers
      ? window.db.getLocalUsers().filter(user => !serverEmails.has(String(user.email || '').toLowerCase()))
      : [];
    if (!localUsers.length) {
      App.showToast('Không có tài khoản cục bộ nào cần đồng bộ.', 'info');
      return;
    }

    App.confirmAction(
      `Đồng bộ ${localUsers.length} hồ sơ cũ lên máy chủ? Hồ sơ trùng email sẽ được bỏ qua. Không gửi mật khẩu lưu trên trình duyệt; tài khoản nhập mới sẽ khóa cho đến khi bạn đặt mật khẩu.`,
      async () => {
        try {
          const localEmails = new Set(localUsers.map(user => String(user.email || '').toLowerCase()));
          const payload = window.db.getLegacyDataSnapshot().users.filter(user => localEmails.has(user.email.toLowerCase()));
          const result = await window.Api.importAdminUsers(payload);
          App.showToast(result.message || 'Đã đồng bộ tài khoản cũ.', 'success');
          await this.renderUsersTable();
        } catch (err) {
          App.showToast(err.message || 'Không thể đồng bộ tài khoản lên máy chủ.', 'danger');
        }
      },
      'Đồng bộ tài khoản cũ'
    );
  },

  exportLegacyData() {
    if (!window.db || !window.db.getLegacyDataSnapshot) {
      App.showToast('Không thể đọc bộ nhớ cục bộ trên trình duyệt này.', 'danger');
      return;
    }

    const snapshot = window.db.getLegacyDataSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `techgear-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    App.showToast(`Đã tải bản sao JSON: ${snapshot.users.length} hồ sơ, ${snapshot.orders.length} đơn. Mật khẩu và token đã được loại bỏ.`, 'success');
  },

  async renderUsersTable(searchQ = '') {
    const tbody = document.getElementById('admin-users-table-body');
    if (!tbody) return;

    let users = [];
    let apiError = null;
    try {
      if (!window.Api || !window.Api.getAdminUsers) throw new Error('Admin users API is unavailable');
      // Fetch the complete server list so a searched local profile cannot
      // masquerade as unsynced when its server record has a newer name.
      users = await window.Api.getAdminUsers();
    } catch (err) {
      console.error('API getAdminUsers error:', err);
      apiError = err;
    }

    this.serverUsers = users;

    // Use cached profile records only. Storage's demo fixtures are not users
    // to import into the database.
    if (window.db && window.db.getLocalUsers) {
      const serverEmails = new Set(users.map(user => String(user.email || '').toLowerCase()).filter(Boolean));
      const localUsers = window.db.getLocalUsers()
        .filter(user => !serverEmails.has(String(user.email || '').toLowerCase()))
        .map(user => ({ ...user, _localOnly: true }));
      users = [...users, ...localUsers];
    }

    if (searchQ) {
      const q = searchQ.toLowerCase();
      users = users.filter(u =>
        String(u.fullName || u.full_name || u.username || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').includes(q)
      );
    }

    this.cachedUsers = users;
    const currentUser = window.auth ? window.auth.getCurrentUser() : null;

    if (users.length === 0) {
      tbody.innerHTML = apiError
        ? '<tr><td colspan="6" class="text-center" style="padding: 2.5rem;">Không kết nối được máy chủ; hiện cũng không có tài khoản lưu trên trình duyệt.</td></tr>'
        : '<tr><td colspan="6" class="text-center" style="padding: 2.5rem;">Không tìm thấy tài khoản người dùng nào</td></tr>';
      return;
    }

    const apiNotice = apiError
      ? '<tr><td colspan="6" style="background:#FEF2F2;color:#991B1B;padding:.75rem 1rem;">Không tải được danh sách từ máy chủ. Các dòng hiện ra chỉ là bản lưu cục bộ và chưa xác nhận trên máy chủ.</td></tr>'
      : '';
    const localNotice = users.some(u => u._localOnly)
      ? '<tr><td colspan="6" style="background:#FFF7ED;color:#9A3412;padding:.75rem 1rem;">Một số hồ sơ chỉ lưu trên trình duyệt. Có thể tải bản sao JSON hoặc đồng bộ an toàn; dữ liệu gốc được giữ lại. Tài khoản nhập mới sẽ bị khóa cho đến khi Admin đặt mật khẩu. <button type="button" class="btn btn-outline btn-sm" onclick="AdminController.exportLegacyData()">Tải bản sao JSON</button> <button type="button" class="btn btn-outline btn-sm" onclick="AdminController.syncLocalUsers()">Đồng bộ lên máy chủ</button></td></tr>'
      : '';

    tbody.innerHTML = apiNotice + localNotice + users.map(u => {
      const isSelf = currentUser && (String(currentUser.id) === String(u.id) || currentUser.email === u.email);
      const isLocked = u.status === 'locked';
      const roleName = u.role === 'admin' ? '⚡ Quản Trị Viên' : 'Khách Hàng';
      const uName = u.fullName || u.full_name || u.username;
      const uDate = u.createdAt || u.created_at;
      const escapedUserId = App.escapeHTML(u.id);

      return `
        <tr>
          <td>
            <div style="font-weight: 600;">${App.escapeHTML(uName)}</div>
            <small style="color: var(--text-muted);">${App.escapeHTML(u.email)}</small>
            ${u._localOnly ? '<br><small style="color:#9A3412;">Lưu trên trình duyệt</small>' : ''}
          </td>
          <td>${App.escapeHTML(u.phone || 'Chưa cập nhật')}</td>
          <td>
            <span class="badge ${u.role === 'admin' ? 'badge-primary' : 'badge-secondary'}">
              ${roleName}
            </span>
          </td>
          <td>
            <span class="badge ${isLocked ? 'badge-danger' : 'badge-success'}">
              ${isLocked ? 'Đã khóa' : 'Hoạt động'}
            </span>
          </td>
          <td>${App.escapeHTML(App.formatDateTime(uDate))}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn-action" title="Chỉnh sửa tài khoản" data-user-action="edit" data-user-id="${escapedUserId}">✏️</button>
              ${isSelf ? `
                <small style="color: var(--text-muted);">Tài khoản hiện tại</small>
              ` : `
                <button type="button" class="btn-action ${isLocked ? 'text-success' : 'text-warning'}" title="${isLocked ? 'Mở khóa' : 'Khóa tài khoản'}" data-user-action="toggle-lock" data-user-id="${escapedUserId}">
                  ${isLocked ? '🔓' : '🔒'}
                </button>
                ${u.role !== 'admin' ? `
                  <button type="button" class="btn-action btn-action-delete" title="Xóa tài khoản" data-user-action="delete" data-user-id="${escapedUserId}">🗑️</button>
                ` : ''}
              `}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  bindUserEvents() {
    const searchInput = document.getElementById('admin-user-search');
    const usersTable = document.getElementById('admin-users-table-body');

    if (usersTable && !usersTable.dataset.actionsBound) {
      usersTable.dataset.actionsBound = 'true';
      usersTable.addEventListener('click', event => {
        const button = event.target.closest('[data-user-action]');
        if (!button) return;
        const userId = button.dataset.userId;
        if (button.dataset.userAction === 'edit') this.openEditUserModal(userId);
        if (button.dataset.userAction === 'toggle-lock') this.toggleLockUser(userId);
        if (button.dataset.userAction === 'delete') this.deleteUser(userId);
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        this.renderUsersTable(searchInput.value.trim());
      });
    }

    const form = document.getElementById('user-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveUserForm();
      });
    }
  },

  openAddUserModal() {
    this.activeEditUserId = null;
    const form = document.getElementById('user-form');
    if (form) form.reset();
    document.getElementById('modal-user-title').textContent = 'Thêm tài khoản người dùng mới';
    const pwdReq = document.getElementById('user-password-required');
    if (pwdReq) pwdReq.style.display = 'inline';
    const pwdInput = document.getElementById('user-password');
    if (pwdInput) {
      pwdInput.required = true;
      pwdInput.value = '123456';
    }
    App.openModal('modal-user-form');
  },

  async openEditUserModal(userId) {
    let user = this.cachedUsers.find(u => String(u.id) === String(userId));
    if (!user && window.db && window.db.getUserById) {
      user = window.db.getUserById(userId);
    }
    if (!user) return;

    this.activeEditUserId = user.id;
    document.getElementById('modal-user-title').textContent = `Chỉnh sửa: ${user.fullName || user.full_name || user.email}`;

    document.getElementById('user-fullname').value = user.fullName || user.full_name || '';
    document.getElementById('user-email').value = user.email || '';
    document.getElementById('user-phone').value = user.phone || '';
    document.getElementById('user-role').value = user.role || 'customer';
    document.getElementById('user-status').value = user.status || 'active';
    document.getElementById('user-address').value = user.address || '';

    const pwdInput = document.getElementById('user-password');
    if (pwdInput) {
      pwdInput.value = '';
      pwdInput.required = false;
    }
    const pwdReq = document.getElementById('user-password-required');
    if (pwdReq) pwdReq.style.display = 'none';

    App.openModal('modal-user-form');
  },

  async saveUserForm() {
    const fullName = document.getElementById('user-fullname').value.trim();
    const email = document.getElementById('user-email').value.trim();
    const phone = document.getElementById('user-phone').value.trim();
    const role = document.getElementById('user-role').value;
    const status = document.getElementById('user-status').value;
    const password = document.getElementById('user-password').value;
    const address = document.getElementById('user-address').value.trim();

    if (!fullName || !email) {
      App.showToast('Vui lòng điền họ tên và email hợp lệ!', 'warning');
      return;
    }

    if (!this.activeEditUserId && (!password || password.length < 6)) {
      App.showToast('Vui lòng nhập mật khẩu tối thiểu 6 ký tự cho tài khoản mới!', 'warning');
      return;
    }

    const payload = {
      fullName,
      email,
      phone,
      role,
      status,
      address,
      password: password || undefined
    };

    const editingLocalUser = this.activeEditUserId && this.cachedUsers.some(
      user => String(user.id) === String(this.activeEditUserId) && user._localOnly
    );
    if (editingLocalUser) {
      App.showToast('Tài khoản này chưa có trên máy chủ. Hãy đồng bộ dữ liệu cũ trước khi chỉnh sửa.', 'warning');
      return;
    }
    if (!window.Api) {
      App.showToast('Không kết nối được máy chủ; tài khoản chưa được lưu.', 'danger');
      return;
    }

    try {
      if (this.activeEditUserId) {
        await window.Api.updateAdminUser(this.activeEditUserId, payload);
      } else {
        await window.Api.createAdminUser(payload);
      }
    } catch (err) {
      const message = err.status === 401 || err.status === 403
        ? 'Phiên quản trị chưa được máy chủ xác thực. Hãy đăng nhập lại; tài khoản chưa được lưu.'
        : (err.message || 'Không thể lưu tài khoản vào máy chủ. Tài khoản chưa được lưu.');
      App.showToast(message, 'danger', 'Lưu tài khoản thất bại');
      return;
    }

    App.showToast(this.activeEditUserId ? 'Cập nhật tài khoản thành công!' : 'Tạo mới tài khoản thành công!', 'success');
    App.closeModal('modal-user-form');
    await this.renderUsersTable();
  },

  async deleteUser(userId) {
    const user = this.cachedUsers.find(u => String(u.id) === String(userId));
    const userName = user ? (user.fullName || user.full_name || user.email) : userId;

    App.confirmAction(`Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản "${userName}"?`, async () => {
      if (user && user._localOnly) {
        App.showToast('Tài khoản chỉ lưu trên trình duyệt chưa được xóa. Hãy xuất bản sao hoặc đồng bộ trước.', 'warning');
        return;
      }
      try {
        if (!window.Api) throw new Error('Không kết nối được máy chủ quản trị.');
        await window.Api.deleteAdminUser(userId);
      } catch (err) {
        App.showToast(err.message || 'Không thể xóa tài khoản.', 'danger');
        return;
      }
      App.showToast('Đã xóa tài khoản thành công', 'info');
      await this.renderUsersTable();
    }, 'Xóa tài khoản');
  },

  async toggleLockUser(userId) {
    App.confirmAction(`Bạn có chắc muốn thay đổi trạng thái khóa của tài khoản ID #${userId}?`, async () => {
      const user = this.cachedUsers.find(u => String(u.id) === String(userId));
      if (user && user._localOnly) {
        App.showToast('Tài khoản chỉ lưu trên trình duyệt chưa được sửa. Hãy đồng bộ trước khi thay đổi trạng thái.', 'warning');
        return;
      }
      try {
        if (!window.Api) throw new Error('Không kết nối được máy chủ quản trị.');
        const res = await window.Api.toggleAdminUserLock(userId);
        App.showToast(res.message || 'Thay đổi trạng thái tài khoản thành công!', 'success');
      } catch (err) {
        App.showToast(err.message || 'Lỗi thao tác tài khoản', 'danger');
      }
      await this.renderUsersTable();
    }, 'Cập nhật tài khoản');
  }
};

window.AdminController = AdminController;

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => AdminController.initSidebarProductClusters());
  } else {
    AdminController.initSidebarProductClusters();
  }
}
