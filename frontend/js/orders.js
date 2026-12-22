/**
 * TechGear - Orders & Order Tracking Controller
 */

function normalizeOrder(o) {
  if (!o) return null;
  return {
    ...o,
    id: o.order_code || o.orderCode || o.id,
    orderCode: o.order_code || o.orderCode || o.id,
    orderStatus: o.order_status || o.orderStatus,
    paymentMethod: o.payment_method || o.paymentMethod,
    paymentStatus: o.payment_status || o.paymentStatus,
    customerName: o.customer_name || o.customerName,
    customerPhone: o.customer_phone || o.customerPhone,
    customerEmail: o.customer_email || o.customerEmail,
    shippingAddress: o.shipping_address || o.shippingAddress,
    orderNote: o.order_note || o.orderNote,
    subtotal: Number(o.subtotal || 0),
    shippingFee: Number(o.shipping_fee || 0),
    total: Number(o.total || 0),
    createdAt: o.created_at || o.createdAt,
    items: (o.items || []).map(i => ({
      ...i,
      name: i.product_name || i.name,
      price: Number(i.product_price || i.price),
      quantity: Number(i.quantity),
      subtotal: Number(i.subtotal || (i.price * i.quantity)),
      image: i.image || (window.createTechPlaceholder ? window.createTechPlaceholder(i.product_name || i.name) : '')
    }))
  };
}

const OrdersPage = {
  currentFilterStatus: 'all',
  searchQuery: '',

  async init() {
    if (window.auth && typeof window.auth.init === 'function') {
      await window.auth.init();
    }
    await this.renderOrders();
    this.bindEvents();
    this.checkNewOrderToast();
  },

  checkNewOrderToast() {
    const params = new URLSearchParams(window.location.search);
    const newOrderId = params.get('newOrder');
    if (newOrderId) {
      App.showToast(`Chúc mừng bạn đã đặt thành công đơn hàng #${newOrderId}!`, 'success', 'Đặt hàng thành công');
      // Clean query string
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  },

  bindEvents() {
    // Filter status tabs
    const tabBtns = document.querySelectorAll('.order-filter-tab');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentFilterStatus = btn.dataset.status || 'all';
        this.renderOrders();
      });
    });

    // Search order by ID
    const searchInput = document.getElementById('order-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderOrders();
      });
    }

    const listWrap = document.getElementById('orders-list-wrap');
    if (listWrap && !listWrap.dataset.cancelActionBound) {
      listWrap.dataset.cancelActionBound = 'true';
      listWrap.addEventListener('click', event => {
        const button = event.target.closest('[data-cancel-order]');
        if (button) this.cancelOrder(button.dataset.cancelOrder);
      });
    }
  },

  getStatusBadge(status) {
    switch (status) {
      case 'cho_xac_nhan':
        return '<span class="badge badge-warning">⏳ Chờ xác nhận</span>';
      case 'dang_giao':
        return '<span class="badge badge-info">🚚 Đang giao hàng</span>';
      case 'da_giao':
        return '<span class="badge badge-success">✅ Đã giao thành công</span>';
      case 'da_huy':
        return '<span class="badge badge-danger">❌ Đã hủy</span>';
      default:
        return `<span class="badge badge-secondary">${App.escapeHTML(status)}</span>`;
    }
  },

  async renderOrders() {
    const listWrap = document.getElementById('orders-list-wrap');
    if (!listWrap) return;

    let orders = [];
    let apiError = null;
    const user = window.auth ? window.auth.getCurrentUser() : null;
    let guestTokens = [];
    try {
      guestTokens = JSON.parse(localStorage.getItem('webbanmt_guest_tokens') || '[]');
      if (!Array.isArray(guestTokens)) guestTokens = [];
    } catch (e) {
      guestTokens = [];
    }

    try {
      if (window.Api && window.Api.getOrders) {
        if (!user && guestTokens.length) {
          // Guest order lookup requires both the code and its matching token.
          // A token-only request can never pass the backend's ownership check.
          const lookups = guestTokens.filter(entry => entry && entry.orderCode && entry.token);
          const results = await Promise.all(lookups.map(async entry => {
            try {
              return await window.Api.getOrders({ orderCode: entry.orderCode, token: entry.token });
            } catch (err) {
              apiError = err;
              return [];
            }
          }));
          orders = results.flat().map(normalizeOrder);
        } else if (user) {
          orders = (await window.Api.getOrders()).map(normalizeOrder);
        }
      }
    } catch (err) {
      console.error('Cannot fetch orders from API:', err);
      apiError = err;
    }

    const serverCodes = new Set(orders.map(order => String(order.orderCode || order.id || '').toLowerCase()));
    if (window.db && window.db.getLocalOrders) {
      let localOrders = window.db.getLocalOrders();
      if (user && user.role !== 'admin') {
        localOrders = localOrders.filter(order =>
          String(order.userId || '') === String(user.id) ||
          String(order.customer_email || order.customerEmail || '').toLowerCase() === String(user.email || '').toLowerCase()
        );
      } else if (!user) {
        const guestCodes = new Set(guestTokens.map(entry => String(entry.orderCode || '').toLowerCase()));
        localOrders = localOrders.filter(order => guestCodes.has(String(order.order_code || order.orderCode || order.id || '').toLowerCase()));
      }

      localOrders = localOrders
        .filter(order => !serverCodes.has(String(order.order_code || order.orderCode || order.id || '').toLowerCase()))
        .map(order => ({ ...normalizeOrder(order), _localOnly: true }));
      orders = [...orders, ...localOrders];
    }

    if (this.currentFilterStatus !== 'all') orders = orders.filter(order => order.orderStatus === this.currentFilterStatus);
    if (this.searchQuery) {
      orders = orders.filter(order =>
        String(order.id || '').toLowerCase().includes(this.searchQuery) ||
        String(order.customerName || '').toLowerCase().includes(this.searchQuery) ||
        String(order.customerPhone || '').includes(this.searchQuery)
      );
    }
    orders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    if (orders.length === 0) {
      listWrap.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📦</div>
          <h3 class="empty-state-title">${apiError ? 'Không tải được đơn hàng từ máy chủ' : 'Chưa có đơn hàng nào'}</h3>
          <p class="empty-state-desc">${apiError ? 'Hãy kiểm tra kết nối rồi tải lại trang. Không có đơn hàng mới nào được xác nhận chỉ từ dữ liệu trong trình duyệt.' : 'Bạn chưa có đơn hàng nào ở trạng thái này. Hãy mua sắm ngay hôm nay để nhận nhiều ưu đãi.'}</p>
          <a href="products.html" class="btn btn-primary">Mua sắm ngay</a>
        </div>
      `;
      return;
    }

    const apiNotice = apiError
      ? '<div style="background:#FEF2F2;color:#991B1B;padding:.75rem 1rem;margin-bottom:1rem;border-radius:8px;">Máy chủ chưa tải được toàn bộ đơn hàng. Các bản lưu trong trình duyệt được đánh dấu riêng và chưa xác nhận với máy chủ.</div>'
      : '';
    const localNotice = orders.some(order => order._localOnly)
      ? '<div style="background:#FFF7ED;color:#9A3412;padding:.75rem 1rem;margin-bottom:1rem;border-radius:8px;">Một số đơn dưới đây chỉ lưu trong trình duyệt này. Hãy liên hệ Admin để đồng bộ; bản gốc cục bộ vẫn được giữ lại.</div>'
      : '';

    listWrap.innerHTML = apiNotice + localNotice + orders.map(order => {
      const isCancellable = order.orderStatus === 'cho_xac_nhan';
      const itemsListHtml = (order.items || []).map(item => `
        <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem;">
          <img src="${App.escapeHTML(item.image)}" alt="${App.escapeHTML(item.name)}" style="width: 48px; height: 48px; object-fit: contain; border-radius: var(--radius-xs); border: 1px solid var(--border-color); padding: 2px;">
          <div style="flex: 1;">
            <div style="font-size: 0.875rem; font-weight: 600; line-height: 1.2;">${App.escapeHTML(item.name)}</div>
            <div style="font-size: 0.775rem; color: var(--text-muted);">Số lượng: ${App.escapeHTML(item.quantity)} × ${App.formatVND(item.price)}</div>
          </div>
          <div style="font-weight: 700; font-size: 0.9rem;">
            ${App.formatVND(item.subtotal || item.price * item.quantity)}
          </div>
        </div>
      `).join('');
      const escapedOrderId = App.escapeHTML(order.id);
      const orderDetailId = encodeURIComponent(String(order.id || ''));

      return `
        <div class="order-card">
          <div class="order-header">
            <div>
              <span style="font-size: 1.05rem; font-weight: 700; color: var(--text-main); margin-right: 0.75rem;">
                Mã đơn: #${escapedOrderId}
              </span>
              ${order._localOnly ? '<small style="color:#9A3412;">Chỉ lưu trên trình duyệt</small>' : ''}
              <span style="font-size: 0.8rem; color: var(--text-muted);">
                Đặt ngày: ${App.escapeHTML(App.formatDateTime(order.createdAt))}
              </span>
            </div>
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <span class="badge ${order.paymentMethod === 'VNPAY' ? 'badge-primary' : 'badge-secondary'}">
                ${App.escapeHTML(order.paymentMethod)} (${order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'})
              </span>
              ${this.getStatusBadge(order.orderStatus)}
            </div>
          </div>

          <!-- Items list -->
          <div style="padding: 0.75rem 0; border-bottom: 1px solid var(--border-color);">
            ${itemsListHtml}
          </div>

          <!-- Footer details -->
          <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 1rem; flex-wrap: wrap; gap: 1rem;">
            <div style="font-size: 0.85rem; color: var(--text-muted);">
              Địa chỉ: <strong>${App.escapeHTML(order.shippingAddress)}</strong>
            </div>
            <div style="display: flex; align-items: center; gap: 1rem;">
              <div style="text-align: right;">
                <span style="font-size: 0.85rem; color: var(--text-muted);">Tổng tiền:</span>
                <span style="font-size: 1.25rem; font-weight: 800; color: #EF4444; margin-left: 0.5rem;">
                  ${App.formatVND(order.total)}
                </span>
              </div>
              <a href="order-detail.html?id=${orderDetailId}" class="btn btn-outline btn-sm">Xem chi tiết</a>
              ${isCancellable && !order._localOnly ? `
                <button type="button" class="btn btn-danger btn-sm" data-cancel-order="${escapedOrderId}">Hủy đơn</button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  async cancelOrder(orderId) {
    App.confirmAction(`Bạn có chắc chắn muốn hủy đơn hàng #${orderId}? Sau khi hủy không thể hoàn tác.`, async () => {
      try {
        if (window.Api && window.Api.cancelOrder) {
          await window.Api.cancelOrder(orderId);
        } else if (window.db && window.db.updateOrderStatus) {
          window.db.updateOrderStatus(orderId, 'da_huy');
        }
        App.showToast(`Đã hủy thành công đơn hàng #${orderId}`, 'info', 'Đã hủy đơn');
        this.renderOrders();
      } catch (err) {
        App.showToast(err.message || 'Không thể hủy đơn hàng', 'danger', 'Lỗi hủy đơn');
      }
    }, 'Hủy đơn hàng');
  },

  /* --------------------------------------------------------------------------
     ORDER DETAIL PAGE
     -------------------------------------------------------------------------- */
  async initDetail() {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('id');
    let token = params.get('token') || '';

    if (!orderId) {
      window.location.href = 'orders.html';
      return;
    }

    if (!token) {
      try {
        const guestTokens = JSON.parse(localStorage.getItem('webbanmt_guest_tokens') || '[]');
        const found = guestTokens.find(t => t.orderCode === orderId);
        if (found) token = found.token;
      } catch (e) {}
    }

    let order = null;
    try {
      if (window.Api && window.Api.getOrderById) {
        const fetched = await window.Api.getOrderById(orderId, token);
        order = normalizeOrder(fetched);
      }
    } catch (err) {
      console.warn('API error fetching order detail:', err);
    }

    if (!order && window.db && window.db.getLocalOrders) {
      const localOrder = window.db.getLocalOrders().find(candidate =>
        String(candidate.order_code || candidate.orderCode || candidate.id) === String(orderId)
      );
      const user = window.auth ? window.auth.getCurrentUser() : null;
      let guestHasOrderToken = false;
      try {
        const guestTokens = JSON.parse(localStorage.getItem('webbanmt_guest_tokens') || '[]');
        guestHasOrderToken = Array.isArray(guestTokens) && guestTokens.some(entry =>
          String(entry.orderCode || '') === String(orderId) && entry.token
        );
      } catch (e) {}

      const belongsToUser = user && (user.role === 'admin' ||
        String(localOrder?.userId || '') === String(user.id) ||
        String(localOrder?.customer_email || localOrder?.customerEmail || '').toLowerCase() === String(user.email || '').toLowerCase());
      if (localOrder && (belongsToUser || (!user && guestHasOrderToken))) {
        order = { ...normalizeOrder(localOrder), _localOnly: true };
      }
    }

    if (!order) {
      document.getElementById('order-detail-content').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <h2 class="empty-state-title">Không tìm thấy đơn hàng</h2>
          <p class="empty-state-desc">Đơn hàng không tồn tại hoặc bạn không có quyền xem đơn này.</p>
          <a href="orders.html" class="btn btn-primary">Quay lại danh sách đơn hàng</a>
        </div>
      `;
      return;
    }

    this.renderOrderDetail(order);
  },

  renderOrderDetail(order) {
    const container = document.getElementById('order-detail-content');
    if (!container) return;
    const safeOrderId = App.escapeHTML(order.id);

    // Timeline calculation
    let step1 = 'completed';
    let step2 = '';
    let step3 = '';
    let step4 = '';

    if (order.orderStatus === 'dang_giao') {
      step2 = 'completed';
      step3 = 'active';
    } else if (order.orderStatus === 'da_giao') {
      step2 = 'completed';
      step3 = 'completed';
      step4 = 'completed';
    } else if (order.orderStatus === 'da_huy') {
      step2 = 'danger';
    } else {
      step2 = 'active'; // cho_xac_nhan
    }

    container.innerHTML = `
      ${order._localOnly ? '<div style="background:#FFF7ED;color:#9A3412;padding:1rem;border-radius:8px;margin-bottom:1rem;">Đơn này chỉ được tìm thấy trong bộ nhớ trình duyệt, chưa xác nhận trên máy chủ. Hãy giữ nguyên dữ liệu và liên hệ Admin để đồng bộ.</div>' : ''}
      <div class="breadcrumb">
        <a href="index.html">Trang chủ</a>
        <span class="breadcrumb-separator">/</span>
        <a href="orders.html">Đơn hàng của tôi</a>
        <span class="breadcrumb-separator">/</span>
        <span>Chi tiết #${safeOrderId}</span>
      </div>

      <div class="card" style="padding: 2rem; margin-bottom: 2rem;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid var(--border-color);">
          <div>
            <h2 style="font-size: 1.5rem; margin-bottom: 0.25rem;">Chi tiết đơn hàng #${safeOrderId}</h2>
            <p style="color: var(--text-muted); font-size: 0.85rem;">Ngày đặt hàng: ${App.escapeHTML(App.formatDateTime(order.createdAt))}</p>
          </div>
          <div style="display: flex; gap: 0.75rem; align-items: center;">
            ${this.getStatusBadge(order.orderStatus)}
            <button class="btn btn-outline btn-sm" onclick="window.print()">🖨️ In đơn hàng</button>
          </div>
        </div>

        <!-- Order Tracking Timeline -->
        ${order.orderStatus !== 'da_huy' ? `
          <div class="order-timeline">
            <div class="timeline-step ${step1}">
              <div class="timeline-icon">1</div>
              <div class="timeline-label">Đã đặt hàng</div>
            </div>
            <div class="timeline-step ${step2}">
              <div class="timeline-icon">2</div>
              <div class="timeline-label">Xác nhận</div>
            </div>
            <div class="timeline-step ${step3}">
              <div class="timeline-icon">3</div>
              <div class="timeline-label">Đang giao</div>
            </div>
            <div class="timeline-step ${step4}">
              <div class="timeline-icon">4</div>
              <div class="timeline-label">Giao thành công</div>
            </div>
          </div>
        ` : `
          <div style="background: var(--danger-light); color: var(--danger-text); padding: 1rem; border-radius: var(--radius-md); margin-bottom: 1.5rem;">
            ⚠️ Đơn hàng này đã bị hủy. Nếu có thắc mắc hoặc cần khôi phục đặt lại, vui lòng liên hệ tổng đài 1800 6868.
          </div>
        `}

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; margin-top: 2rem;">
          <!-- Recipient info -->
          <div style="background: var(--bg-subtle); padding: 1.25rem; border-radius: var(--radius-md);">
            <h4 style="font-size: 1rem; margin-bottom: 0.75rem;">Thông tin giao hàng</h4>
            <p><strong>Họ tên:</strong> ${App.escapeHTML(order.customerName)}</p>
            <p><strong>Số điện thoại:</strong> ${App.escapeHTML(order.customerPhone)}</p>
            <p><strong>Email:</strong> ${App.escapeHTML(order.customerEmail)}</p>
            <p><strong>Địa chỉ:</strong> ${App.escapeHTML(order.shippingAddress)}</p>
            ${order.orderNote ? `<p><strong>Ghi chú:</strong> ${App.escapeHTML(order.orderNote)}</p>` : ''}
          </div>

          <!-- Payment info -->
          <div style="background: var(--bg-subtle); padding: 1.25rem; border-radius: var(--radius-md);">
            <h4 style="font-size: 1rem; margin-bottom: 0.75rem;">Thông tin thanh toán</h4>
            <p><strong>Hình thức:</strong> ${order.paymentMethod === 'VNPAY' ? 'Thanh toán trực tuyến VNPAY' : 'Thanh toán khi nhận hàng (COD)'}</p>
            <p><strong>Trạng thái tiền:</strong> ${order.paymentStatus === 'paid' ? '<span class="badge badge-success">Đã thanh toán</span>' : '<span class="badge badge-warning">Chờ thanh toán</span>'}</p>
            ${order.transactionNo ? `<p><strong>Mã GD VNPAY:</strong> <code>${App.escapeHTML(order.transactionNo)}</code></p>` : ''}
            ${order.deliveredAt ? `<p><strong>Ngày nhận hàng:</strong> ${App.escapeHTML(App.formatDateTime(order.deliveredAt))}</p>` : ''}
          </div>
        </div>

        <!-- Items table -->
        <h3 style="margin-top: 2rem; margin-bottom: 1rem; font-size: 1.15rem;">Sản phẩm trong đơn</h3>
        <table class="admin-data-table" style="border: 1px solid var(--border-color); border-radius: var(--radius-sm);">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th>Đơn giá</th>
              <th style="text-align: center;">Số lượng</th>
              <th style="text-align: right;">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            ${(order.items || []).map(i => `
              <tr>
                <td>
                  <div style="display:flex; align-items:center; gap:0.75rem;">
                    <img src="${App.escapeHTML(i.image)}" alt="${App.escapeHTML(i.name)}" style="width: 44px; height: 44px; object-fit: contain;">
                    <span style="font-weight: 600;">${App.escapeHTML(i.name)}</span>
                  </div>
                </td>
                <td>${App.formatVND(i.price)}</td>
                <td style="text-align: center;">${App.escapeHTML(i.quantity)}</td>
                <td style="text-align: right; font-weight: 700; color: #EF4444;">${App.formatVND(i.subtotal || i.price * i.quantity)}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="text-align: right; font-weight: 600;">Tạm tính:</td>
              <td style="text-align: right; font-weight: 600;">${App.formatVND(order.subtotal || order.total)}</td>
            </tr>
            <tr>
              <td colspan="3" style="text-align: right; font-weight: 600;">Phí vận chuyển:</td>
              <td style="text-align: right; color: var(--success); font-weight: 600;">Miễn phí</td>
            </tr>
            <tr>
              <td colspan="3" style="text-align: right; font-weight: 800; font-size: 1.1rem;">Tổng thanh toán:</td>
              <td style="text-align: right; font-weight: 800; font-size: 1.25rem; color: #EF4444;">${App.formatVND(order.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }
};

window.OrdersPage = OrdersPage;
