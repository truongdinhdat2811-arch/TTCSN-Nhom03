/**
 * TechGear - Admin Reports & Revenue Statistics Controller
 * Thống kê doanh thu theo kỳ (Tuần ISO / Tháng / Quý / Năm),
 * biểu đồ cột xếp chồng + biểu đồ tròn (Chart.js), và xuất Excel (.xlsx).
 */

const ReportsController = {
  stackedChart: null,
  pieChart: null,
  statsRequestSeq: 0,
  lastAutoRefreshAt: 0,
  currentFilters: {
    type: 'month',
    from: '',
    to: ''
  },

  async init() {
    await window.auth.requireAdmin();
    this.initDefaultFilters();
    this.bindEvents();
    await Promise.all([
      this.loadRevenueStatistics(),
      this.renderReports()
    ]);
  },

  formatLocalDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  /**
   * Tính tự động startDate và endDate (YYYY-MM-DD) theo ngày hiện tại cho từng loại kỳ:
   * - week: Thứ 2 -> Chủ nhật của tuần hiện tại (ISO)
   * - month: Ngày 1 -> ngày cuối tháng hiện tại
   * - quarter: Q1 (01/01–31/03), Q2 (01/04–30/06), Q3 (01/07–30/09), Q4 (01/10–31/12)
   * - year: 01/01 -> 31/12 của năm hiện tại
   */
  getDateRangeForPeriod(type, baseDate = new Date()) {
    const y = baseDate.getFullYear();
    const m = baseDate.getMonth();
    const d = baseDate.getDate();

    if (type === 'week') {
      const dayOfWeek = baseDate.getDay(); // 0 = CN, 1 = T2 ... 6 = T7
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(y, m, d + diffToMonday);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
      return {
        from: this.formatLocalDate(monday),
        to: this.formatLocalDate(sunday)
      };
    }

    if (type === 'month') {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0);
      return {
        from: this.formatLocalDate(start),
        to: this.formatLocalDate(end)
      };
    }

    if (type === 'quarter') {
      const quarterIndex = Math.floor(m / 3); // 0..3
      const startMonth = quarterIndex * 3;
      const start = new Date(y, startMonth, 1);
      const end = new Date(y, startMonth + 3, 0);
      return {
        from: this.formatLocalDate(start),
        to: this.formatLocalDate(end)
      };
    }

    // type === 'year'
    return {
      from: `${y}-01-01`,
      to: `${y}-12-31`
    };
  },

  applyPeriodRange(type) {
    const range = this.getDateRangeForPeriod(type);
    const typeEl = document.getElementById('stats-type');
    const fromEl = document.getElementById('stats-from');
    const toEl = document.getElementById('stats-to');

    if (typeEl) typeEl.value = type;
    if (fromEl) fromEl.value = range.from;
    if (toEl) toEl.value = range.to;

    this.currentFilters = {
      type,
      from: range.from,
      to: range.to
    };
    return this.currentFilters;
  },

  initDefaultFilters() {
    const typeEl = document.getElementById('stats-type');
    const initialType = (typeEl && typeEl.value) ? typeEl.value : 'month';
    this.applyPeriodRange(initialType);
  },

  showFilterError(message) {
    const banner = document.getElementById('stats-error-banner');
    const textEl = document.getElementById('stats-error-text');
    if (!banner || !textEl) return;
    if (!message) {
      banner.classList.remove('show');
      textEl.textContent = '';
      return;
    }
    textEl.textContent = message;
    banner.classList.add('show');
  },

  getFilterValues() {
    const typeEl = document.getElementById('stats-type');
    const fromEl = document.getElementById('stats-from');
    const toEl = document.getElementById('stats-to');
    return {
      type: typeEl ? typeEl.value : 'month',
      from: fromEl ? fromEl.value.trim() : '',
      to: toEl ? toEl.value.trim() : ''
    };
  },

  validateFilters(filters) {
    if (!filters.from || !filters.to) {
      return 'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.';
    }
    if (filters.from > filters.to) {
      return 'Ngày bắt đầu không được lớn hơn ngày kết thúc.';
    }
    return '';
  },

  async loadRevenueStatistics() {
    const filters = this.getFilterValues();
    const validationErr = this.validateFilters(filters);
    if (validationErr) {
      this.showFilterError(validationErr);
      return;
    }

    this.showFilterError('');
    this.currentFilters = { ...filters };
    const reqSeq = ++this.statsRequestSeq;

    const applyBtn = document.getElementById('btn-stats-apply');
    const tbody = document.getElementById('stats-period-tbody');
    if (applyBtn) {
      applyBtn.disabled = true;
      applyBtn.dataset.origHtml = applyBtn.dataset.origHtml || applyBtn.innerHTML;
      applyBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang tải...';
    }
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center" style="padding: 2rem;">Đang tổng hợp dữ liệu doanh thu...</td></tr>';
    }

    try {
      const data = await window.Api.getRevenueStatistics(this.currentFilters);
      // Bỏ qua phản hồi cũ nếu người dùng đã đổi kỳ/ngày sang yêu cầu mới hơn
      if (reqSeq !== this.statsRequestSeq) return;
      this.renderRevenueSummary(data);
      this.renderStackedBarChart(data);
      this.renderPaymentPieChart(data);
      this.renderPeriodTable(data);
    } catch (err) {
      if (reqSeq !== this.statsRequestSeq) return;
      console.error('loadRevenueStatistics error:', err);
      const msg = err && err.message ? err.message : 'Không thể tải dữ liệu thống kê doanh thu.';
      this.showFilterError(msg);
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding: 2rem; color: #DC2626;">${App.escapeHTML(msg)}</td></tr>`;
      }
      const tfoot = document.getElementById('stats-period-tfoot');
      if (tfoot) tfoot.innerHTML = '';
    } finally {
      if (reqSeq === this.statsRequestSeq && applyBtn) {
        applyBtn.disabled = false;
        if (applyBtn.dataset.origHtml) {
          applyBtn.innerHTML = applyBtn.dataset.origHtml;
        }
      }
    }
  },

  renderRevenueSummary(data) {
    const { summary, filters } = data;
    const totalOrders = Number(summary.totalOrders || 0);
    const totalRevenue = Number(summary.totalRevenue || 0);
    const cashRevenue = Number(summary.cashRevenue || 0);
    const transferRevenue = Number(summary.transferRevenue || 0);
    const aov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setText('stats-total-revenue', App.formatVND(totalRevenue));
    setText('stats-range-sub', `${filters.typeLabel} (${filters.from} → ${filters.to})`);

    setText('stats-cash-revenue', App.formatVND(cashRevenue));
    setText('stats-cash-sub', `${summary.cashPercent}% tổng doanh thu • ${summary.cashOrders} đơn`);

    setText('stats-transfer-revenue', App.formatVND(transferRevenue));
    setText('stats-transfer-sub', `${summary.transferPercent}% tổng doanh thu • ${summary.transferOrders} đơn`);

    setText('stats-total-orders', `${totalOrders.toLocaleString('vi-VN')} đơn`);
    setText('stats-orders-sub', `Trung bình: ${App.formatVND(aov)} / đơn`);

    setText('stats-type-badge', filters.typeLabel);
    setText('stats-table-subtitle', `${filters.typeLabel} từ ${filters.from} đến ${filters.to} (${data.periods.length} kỳ)`);

    setText('pie-cash-amount', App.formatVND(cashRevenue));
    setText('pie-cash-pct', `(${summary.cashPercent}%)`);
    setText('pie-transfer-amount', App.formatVND(transferRevenue));
    setText('pie-transfer-pct', `(${summary.transferPercent}%)`);
  },

  renderStackedBarChart(data) {
    const canvas = document.getElementById('chart-revenue-stacked');
    if (!canvas || typeof window.Chart === 'undefined') return;

    if (this.stackedChart) {
      this.stackedChart.destroy();
      this.stackedChart = null;
    }

    const periods = data.periods || [];
    const labels = periods.map(p => (periods.length > 14 ? p.shortLabel : p.label));
    const cashValues = periods.map(p => p.cashRevenue);
    const transferValues = periods.map(p => p.transferRevenue);

    this.stackedChart = new window.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Tiền mặt (COD / Tại quầy)',
            data: cashValues,
            backgroundColor: '#10B981',
            hoverBackgroundColor: '#059669',
            borderRadius: 4,
            maxBarThickness: 42
          },
          {
            label: 'Chuyển khoản (VNPAY / Ngân hàng)',
            data: transferValues,
            backgroundColor: '#2563EB',
            hoverBackgroundColor: '#1D4ED8',
            borderRadius: 4,
            maxBarThickness: 42
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              font: { family: "'Be Vietnam Pro', sans-serif", size: 12, weight: '600' }
            }
          },
          tooltip: {
            callbacks: {
              title: (items) => {
                if (!items.length) return '';
                const p = periods[items[0].dataIndex];
                return p ? `${p.label} (${p.rangeLabel})` : items[0].label;
              },
              label: (ctx) => `${ctx.dataset.label}: ${App.formatVND(ctx.parsed.y || 0)}`,
              footer: (items) => {
                if (!items.length) return '';
                const p = periods[items[0].dataIndex];
                if (!p) return '';
                return `Tổng kỳ: ${App.formatVND(p.totalRevenue)} (${p.orderCount} đơn)`;
              }
            }
          }
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: {
              maxRotation: periods.length > 12 ? 45 : 0,
              autoSkip: true,
              font: { family: "'Be Vietnam Pro', sans-serif", size: 11 }
            }
          },
          y: {
            stacked: true,
            beginAtZero: true,
            grid: { color: '#E2E8F0' },
            ticks: {
              font: { family: "'Be Vietnam Pro', sans-serif", size: 11 },
              callback: (value) => {
                const num = Number(value);
                if (num >= 1e9) return `${(num / 1e9).toFixed(1)} tỷ`;
                if (num >= 1e6) return `${(num / 1e6).toFixed(0)} tr`;
                if (num >= 1e3) return `${(num / 1e3).toFixed(0)}k`;
                return `${num} ₫`;
              }
            }
          }
        }
      }
    });
  },

  renderPaymentPieChart(data) {
    const canvas = document.getElementById('chart-payment-pie');
    if (!canvas || typeof window.Chart === 'undefined') return;

    if (this.pieChart) {
      this.pieChart.destroy();
      this.pieChart = null;
    }

    const { summary } = data;
    const cashVal = Number(summary.cashRevenue || 0);
    const transferVal = Number(summary.transferRevenue || 0);
    const hasData = cashVal > 0 || transferVal > 0;

    this.pieChart = new window.Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: hasData
          ? ['Tiền mặt (COD / Tại quầy)', 'Chuyển khoản (VNPAY / Ngân hàng)']
          : ['Chưa có doanh thu'],
        datasets: [
          {
            data: hasData ? [cashVal, transferVal] : [1],
            backgroundColor: hasData ? ['#10B981', '#2563EB'] : ['#E2E8F0'],
            hoverBackgroundColor: hasData ? ['#059669', '#1D4ED8'] : ['#CBD5E1'],
            borderWidth: 2,
            borderColor: '#FFFFFF'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: hasData,
            callbacks: {
              label: (ctx) => {
                const value = Number(ctx.parsed || 0);
                const pct = ctx.dataIndex === 0 ? summary.cashPercent : summary.transferPercent;
                return `${ctx.label}: ${App.formatVND(value)} (${pct}%)`;
              }
            }
          }
        }
      }
    });
  },

  renderPeriodTable(data) {
    const tbody = document.getElementById('stats-period-tbody');
    const tfoot = document.getElementById('stats-period-tfoot');
    if (!tbody || !tfoot) return;

    const periods = data.periods || [];
    const { summary, filters } = data;

    if (periods.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center" style="padding: 2rem;">Không có kỳ nào trong khoảng thời gian đã chọn.</td></tr>';
      tfoot.innerHTML = '';
      return;
    }

    tbody.innerHTML = periods.map(item => `
      <tr>
        <td><strong>${App.escapeHTML(item.label)}</strong></td>
        <td style="color: var(--text-muted);">${App.escapeHTML(item.rangeLabel)}</td>
        <td class="stats-num-center"><strong>${item.orderCount.toLocaleString('vi-VN')}</strong></td>
        <td class="stats-num-right" style="font-weight: 700; color: #0F172A;">${App.formatVND(item.totalRevenue)}</td>
        <td class="stats-num-right">
          <span style="font-weight: 600; color: #059669;">${App.formatVND(item.cashRevenue)}</span>
          <span class="stats-pct-pill stats-pct-cash">${item.cashPercent}%</span>
        </td>
        <td class="stats-num-right">
          <span style="font-weight: 600; color: #1D4ED8;">${App.formatVND(item.transferRevenue)}</span>
          <span class="stats-pct-pill stats-pct-transfer">${item.transferPercent}%</span>
        </td>
      </tr>
    `).join('');

    tfoot.innerHTML = `
      <tr>
        <td>TỔNG CỘNG</td>
        <td>${App.escapeHTML(filters.from)} → ${App.escapeHTML(filters.to)}</td>
        <td class="stats-num-center">${summary.totalOrders.toLocaleString('vi-VN')}</td>
        <td class="stats-num-right" style="color: #2563EB;">${App.formatVND(summary.totalRevenue)}</td>
        <td class="stats-num-right">
          <span style="color: #059669;">${App.formatVND(summary.cashRevenue)}</span>
          <span class="stats-pct-pill stats-pct-cash">${summary.cashPercent}%</span>
        </td>
        <td class="stats-num-right">
          <span style="color: #1D4ED8;">${App.formatVND(summary.transferRevenue)}</span>
          <span class="stats-pct-pill stats-pct-transfer">${summary.transferPercent}%</span>
        </td>
      </tr>
    `;
  },

  async exportRevenueExcel() {
    const filters = this.getFilterValues();
    const validationErr = this.validateFilters(filters);
    if (validationErr) {
      this.showFilterError(validationErr);
      return;
    }

    const buttons = [
      document.getElementById('btn-export-excel'),
      document.getElementById('btn-export-excel-table')
    ].filter(Boolean);

    buttons.forEach(btn => {
      btn.disabled = true;
      btn.dataset.origHtml = btn.dataset.origHtml || btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang cập nhật & xuất Excel...';
    });

    try {
      this.currentFilters = { ...filters };
      await Promise.all([
        this.loadRevenueStatistics(),
        this.renderReports()
      ]);

      const { blob, filename } = await window.Api.downloadRevenueExcel(filters);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      App.showToast(`Đã cập nhật số liệu & xuất Excel: ${filename}`, 'success');
    } catch (err) {
      console.error('exportRevenueExcel error:', err);
      App.showToast(err.message || 'Không thể xuất file Excel.', 'error');
    } finally {
      buttons.forEach(btn => {
        btn.disabled = false;
        if (btn.dataset.origHtml) {
          btn.innerHTML = btn.dataset.origHtml;
        }
      });
    }
  },

  async renderReports() {
    let reportData = null;
    try {
      if (window.Api && window.Api.getAdminReports) {
        reportData = await window.Api.getAdminReports();
      }
    } catch (err) {
      console.warn('API getAdminReports error:', err);
    }

    if (!reportData) {
      reportData = this.getFallbackReports();
    }

    // Key financial metrics (all-time summary bar)
    const totalRevEl = document.getElementById('report-total-revenue');
    const eligibleCountEl = document.getElementById('report-eligible-orders');
    const aovEl = document.getElementById('report-aov');
    const cancelRateEl = document.getElementById('report-cancel-rate');

    if (totalRevEl) totalRevEl.textContent = App.formatVND(reportData.totalRevenue || 0);
    if (eligibleCountEl) eligibleCountEl.textContent = `${reportData.eligibleOrders || 0} đơn hợp lệ`;
    if (aovEl) aovEl.textContent = App.formatVND(reportData.aov || 0);
    if (cancelRateEl) cancelRateEl.textContent = `${reportData.cancelRate || 0}% (${reportData.cancelCount || 0} đơn)`;

    // Top Selling Products Table
    const topSalesTbody = document.getElementById('report-top-sales-tbody');
    if (topSalesTbody) {
      const topSales = reportData.topSellingProducts || [];
      if (topSales.length === 0) {
        topSalesTbody.innerHTML = '<tr><td colspan="5" class="text-center" style="padding: 2rem;">Chưa có dữ liệu bán hàng</td></tr>';
      } else {
        topSalesTbody.innerHTML = topSales.map((item, idx) => `
          <tr>
            <td><strong>#${idx + 1}</strong></td>
            <td><strong style="color: var(--text-main);">${App.escapeHTML(item.name)}</strong></td>
            <td>${App.formatVND(item.price)}</td>
            <td style="font-weight: 700; color: var(--accent);">${item.quantity} sản phẩm</td>
            <td style="font-weight: 700; color: #EF4444;">${App.formatVND(item.totalAmount)}</td>
          </tr>
        `).join('');
      }
    }

    // Orders Audit Table
    const auditTbody = document.getElementById('report-orders-audit-tbody');
    if (auditTbody) {
      const orders = reportData.auditOrders || [];
      if (orders.length === 0) {
        auditTbody.innerHTML = '<tr><td colspan="7" class="text-center" style="padding: 2rem;">Chưa có dữ liệu kiểm toán đơn hàng</td></tr>';
      } else {
        auditTbody.innerHTML = orders.map(o => {
          const isEligible = Boolean(o.is_revenue_eligible);
          const orderCode = o.order_code || o.id;
          const status = o.order_status;
          return `
            <tr>
              <td><strong>#${App.escapeHTML(orderCode)}</strong></td>
              <td>${App.escapeHTML(o.customer_name)}</td>
              <td>${App.escapeHTML(App.formatDateTime(o.created_at))}</td>
              <td>${App.escapeHTML(o.payment_method)}</td>
              <td>${OrdersPage.getStatusBadge ? OrdersPage.getStatusBadge(status) : App.escapeHTML(status)}</td>
              <td style="font-weight: 700;">${App.formatVND(o.total)}</td>
              <td>
                ${isEligible
                  ? '<span class="badge badge-success">Ghi nhận doanh thu</span>'
                  : '<span class="badge badge-secondary">Chưa / Không tính</span>'}
              </td>
            </tr>
          `;
        }).join('');
      }
    }
  },

  getFallbackReports() {
    const orders = (window.db && window.db.getOrders) ? window.db.getOrders() : [];
    const metrics = (AdminController && AdminController.getFallbackMetrics) ? AdminController.getFallbackMetrics() : {
      totalRevenue: 0,
      statusCounts: { da_huy: 0 }
    };

    const eligibleOrders = orders.filter(o =>
      o.orderStatus !== 'da_huy' &&
      (o.orderStatus === 'da_giao' || (o.paymentMethod === 'VNPAY' && o.paymentStatus === 'paid'))
    );
    const aov = eligibleOrders.length > 0 ? Math.round(metrics.totalRevenue / eligibleOrders.length) : 0;
    const cancelRate = orders.length > 0 ? Math.round((metrics.statusCounts.da_huy / orders.length) * 100) : 0;

    return {
      totalRevenue: metrics.totalRevenue,
      eligibleOrders: eligibleOrders.length,
      aov,
      cancelRate,
      cancelCount: metrics.statusCounts.da_huy,
      topSellingProducts: [],
      auditOrders: orders.map(o => ({
        id: o.id,
        order_code: o.id,
        customer_name: o.customerName,
        created_at: o.createdAt,
        payment_method: o.paymentMethod,
        order_status: o.orderStatus,
        total: o.total,
        is_revenue_eligible: o.orderStatus === 'da_giao' || (o.paymentMethod === 'VNPAY' && o.paymentStatus === 'paid' && o.orderStatus !== 'da_huy') ? 1 : 0
      }))
    };
  },

  bindEvents() {
    const form = document.getElementById('stats-filter-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.loadRevenueStatistics();
      });
    }

    const typeEl = document.getElementById('stats-type');
    if (typeEl) {
      typeEl.addEventListener('change', () => {
        this.applyPeriodRange(typeEl.value);
        this.loadRevenueStatistics();
      });
    }

    const fromEl = document.getElementById('stats-from');
    const toEl = document.getElementById('stats-to');
    const handleManualDateChange = () => {
      const filters = this.getFilterValues();
      this.currentFilters = { ...filters };
      if (filters.from && filters.to) {
        this.loadRevenueStatistics();
      }
    };
    if (fromEl) fromEl.addEventListener('change', handleManualDateChange);
    if (toEl) toEl.addEventListener('change', handleManualDateChange);

    const resetBtn = document.getElementById('btn-stats-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const currentType = typeEl ? typeEl.value : 'year';
        this.applyPeriodRange(currentType);
        this.loadRevenueStatistics();
      });
    }

    const excelBtn = document.getElementById('btn-export-excel');
    if (excelBtn) {
      excelBtn.addEventListener('click', () => this.exportRevenueExcel());
    }

    const excelTableBtn = document.getElementById('btn-export-excel-table');
    if (excelTableBtn) {
      excelTableBtn.addEventListener('click', () => this.exportRevenueExcel());
    }

    const exportCsvBtn = document.getElementById('btn-export-csv');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => this.exportCSV());
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - this.lastAutoRefreshAt < 1500) return;
      this.lastAutoRefreshAt = now;
      this.loadRevenueStatistics();
      this.renderReports();
    });
  },

  exportCSV() {
    window.location.href = '/api/admin/reports/csv';
    App.showToast('Đang tải xuống báo cáo doanh thu CSV...', 'info');
  }
};

window.ReportsController = ReportsController;
