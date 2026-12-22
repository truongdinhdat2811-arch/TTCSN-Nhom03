/**
 * TechGear - Admin Revenue Statistics Controller
 * Thống kê doanh thu theo kỳ (Tuần ISO / Tháng / Quý / Năm)
 * tách theo phương thức thanh toán (Tiền mặt vs Chuyển khoản) và xuất Excel (exceljs).
 */
const ExcelJS = require('exceljs');
const db = require('../config/db');

const VALID_TYPES = new Set(['week', 'month', 'quarter', 'year']);
const TYPE_LABELS = {
  week: 'Theo tuần (ISO)',
  month: 'Theo tháng',
  quarter: 'Theo quý',
  year: 'Theo năm'
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatDateYMD(date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function formatDateVN(date) {
  return `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
}

function formatExportTimestamp(date = new Date()) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const mm = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return {
    display: `${d}/${m}/${y} ${hh}:${mm}:${ss}`,
    fileStamp: `${y}${m}${d}-${hh}${mm}${ss}`
  };
}

/**
 * Kiểm tra chặt chuỗi ngày YYYY-MM-DD (từ chối ngày không tồn tại như 2026-02-30).
 */
function parseStrictDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) {
    return null;
  }
  const [y, m, d] = str.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Tính tuần ISO 8601 (Thứ 2 -> Chủ nhật), khớp hoàn toàn với MySQL YEARWEEK(date, 3).
 */
function getIsoWeekInfo(utcDate) {
  const d = new Date(Date.UTC(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate()));
  const dayNum = d.getUTCDay() || 7; // Thứ 2 = 1 ... Chủ nhật = 7
  const monday = new Date(d.getTime() - (dayNum - 1) * 86400000);
  const sunday = new Date(monday.getTime() + 6 * 86400000);

  // Thứ 5 của tuần hiện tại quyết định năm ISO
  const thursday = new Date(monday.getTime() + 3 * 86400000);
  const isoYear = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeek = Math.ceil((((thursday - yearStart) / 86400000) + 1) / 7);

  return {
    isoYear,
    isoWeek,
    key: `${isoYear}${pad2(isoWeek)}`, // khớp định dạng YEARWEEK(created_at, 3)
    monday,
    sunday
  };
}

/**
 * Validate tham số đầu vào ?type=&from=&to=
 */
function parseStatisticsQuery(query = {}) {
  const type = String(query.type || 'month').trim().toLowerCase();
  if (!VALID_TYPES.has(type)) {
    return {
      error: 'Loại kỳ thống kê không hợp lệ. Chỉ chấp nhận: week (tuần), month (tháng), quarter (quý), year (năm).'
    };
  }

  const currentYear = new Date().getFullYear();
  const fromStr = query.from !== undefined && String(query.from).trim() !== ''
    ? String(query.from).trim()
    : `${currentYear}-01-01`;
  const toStr = query.to !== undefined && String(query.to).trim() !== ''
    ? String(query.to).trim()
    : `${currentYear}-12-31`;

  const fromDate = parseStrictDate(fromStr);
  if (!fromDate) {
    return { error: 'Ngày bắt đầu (from) không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD.' };
  }

  const toDate = parseStrictDate(toStr);
  if (!toDate) {
    return { error: 'Ngày kết thúc (to) không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD.' };
  }

  if (fromDate.getTime() > toDate.getTime()) {
    return { error: 'Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to).' };
  }

  const diffDays = Math.floor((toDate - fromDate) / 86400000);
  if (type === 'week' && diffDays > 366 * 5) {
    return { error: 'Thống kê theo tuần chỉ hỗ trợ khoảng thời gian tối đa 5 năm.' };
  }
  if (diffDays > 366 * 20) {
    return { error: 'Khoảng thời gian thống kê tối đa là 20 năm.' };
  }

  return { type, from: fromStr, to: toStr, fromDate, toDate };
}

/**
 * Tạo danh sách đầy đủ các kỳ trong khoảng [fromDate, toDate] để lấp đầy các kỳ không có đơn (= 0).
 */
function buildPeriodSlots(type, fromDate, toDate) {
  const slots = [];

  if (type === 'week') {
    const firstIso = getIsoWeekInfo(fromDate);
    let cursorMonday = firstIso.monday;
    const seen = new Set();
    while (cursorMonday.getTime() <= toDate.getTime()) {
      const info = getIsoWeekInfo(cursorMonday);
      if (!seen.has(info.key)) {
        seen.add(info.key);
        slots.push({
          key: info.key,
          label: `Tuần ${pad2(info.isoWeek)}/${info.isoYear}`,
          shortLabel: `T${pad2(info.isoWeek)}/${String(info.isoYear).slice(-2)}`,
          rangeLabel: `${formatDateVN(info.monday)} - ${formatDateVN(info.sunday)}`
        });
      }
      cursorMonday = new Date(cursorMonday.getTime() + 7 * 86400000);
    }
    return slots;
  }

  if (type === 'month') {
    let y = fromDate.getUTCFullYear();
    let m = fromDate.getUTCMonth() + 1;
    const endY = toDate.getUTCFullYear();
    const endM = toDate.getUTCMonth() + 1;
    while (y < endY || (y === endY && m <= endM)) {
      const key = `${y}-${pad2(m)}`;
      slots.push({
        key,
        label: `Tháng ${pad2(m)}/${y}`,
        shortLabel: `T${pad2(m)}/${y}`,
        rangeLabel: `${pad2(m)}/${y}`
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return slots;
  }

  if (type === 'quarter') {
    let y = fromDate.getUTCFullYear();
    let q = Math.floor(fromDate.getUTCMonth() / 3) + 1;
    const endY = toDate.getUTCFullYear();
    const endQ = Math.floor(toDate.getUTCMonth() / 3) + 1;
    while (y < endY || (y === endY && q <= endQ)) {
      const key = `${y}-Q${q}`;
      slots.push({
        key,
        label: `Quý ${q}/${y}`,
        shortLabel: `Q${q}/${y}`,
        rangeLabel: `Q${q}/${y}`
      });
      q += 1;
      if (q > 4) {
        q = 1;
        y += 1;
      }
    }
    return slots;
  }

  // type === 'year'
  for (let y = fromDate.getUTCFullYear(); y <= toDate.getUTCFullYear(); y++) {
    const key = String(y);
    slots.push({
      key,
      label: `Năm ${y}`,
      shortLabel: key,
      rangeLabel: key
    });
  }
  return slots;
}

function getPeriodSqlExpression(type) {
  switch (type) {
    case 'week':
      // Mode 3 = ISO 8601 (Thứ 2 -> Chủ nhật, tuần 1..53)
      return 'CAST(YEARWEEK(created_at, 3) AS CHAR)';
    case 'month':
      return "DATE_FORMAT(created_at, '%Y-%m')";
    case 'quarter':
      return "CONCAT(YEAR(created_at), '-Q', QUARTER(created_at))";
    case 'year':
      return 'CAST(YEAR(created_at) AS CHAR)';
    default:
      return "DATE_FORMAT(created_at, '%Y-%m')";
  }
}

/**
 * Truy vấn tổng hợp trực tiếp trong MySQL bằng GROUP BY và lấp đầy kỳ = 0.
 */
async function computeRevenueStatistics(params) {
  const { type, from, to, fromDate, toDate } = params;
  const periodExpr = getPeriodSqlExpression(type);

  const rows = await db.query(`
    SELECT
      ${periodExpr} AS period_key,
      COUNT(*) AS order_count,
      COALESCE(SUM(total), 0) AS total_revenue,
      COALESCE(SUM(CASE WHEN payment_method IN ('COD', 'CASH') THEN total ELSE 0 END), 0) AS cash_revenue,
      COALESCE(SUM(CASE WHEN payment_method IN ('VNPAY', 'BANK_TRANSFER') THEN total ELSE 0 END), 0) AS transfer_revenue,
      SUM(CASE WHEN payment_method IN ('COD', 'CASH') THEN 1 ELSE 0 END) AS cash_orders,
      SUM(CASE WHEN payment_method IN ('VNPAY', 'BANK_TRANSFER') THEN 1 ELSE 0 END) AS transfer_orders
    FROM orders
    WHERE created_at >= ?
      AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
      AND order_status != 'da_huy'
      AND (payment_status = 'paid' OR order_status = 'da_giao')
    GROUP BY period_key
    ORDER BY period_key ASC
  `, [from, to]);

  const rowMap = new Map();
  for (const r of rows) {
    rowMap.set(String(r.period_key), {
      orderCount: Number(r.order_count || 0),
      totalRevenue: Number(r.total_revenue || 0),
      cashRevenue: Number(r.cash_revenue || 0),
      transferRevenue: Number(r.transfer_revenue || 0),
      cashOrders: Number(r.cash_orders || 0),
      transferOrders: Number(r.transfer_orders || 0)
    });
  }

  const slots = buildPeriodSlots(type, fromDate, toDate);
  let totalOrders = 0;
  let totalRevenue = 0;
  let cashRevenue = 0;
  let transferRevenue = 0;
  let cashOrders = 0;
  let transferOrders = 0;

  const periods = slots.map(slot => {
    const agg = rowMap.get(slot.key) || {
      orderCount: 0,
      totalRevenue: 0,
      cashRevenue: 0,
      transferRevenue: 0,
      cashOrders: 0,
      transferOrders: 0
    };

    totalOrders += agg.orderCount;
    totalRevenue += agg.totalRevenue;
    cashRevenue += agg.cashRevenue;
    transferRevenue += agg.transferRevenue;
    cashOrders += agg.cashOrders;
    transferOrders += agg.transferOrders;

    const cashPct = agg.totalRevenue > 0 ? Number(((agg.cashRevenue / agg.totalRevenue) * 100).toFixed(1)) : 0;
    const transferPct = agg.totalRevenue > 0 ? Number((100 - cashPct).toFixed(1)) : 0;

    return {
      key: slot.key,
      label: slot.label,
      shortLabel: slot.shortLabel,
      rangeLabel: slot.rangeLabel,
      orderCount: agg.orderCount,
      totalRevenue: agg.totalRevenue,
      cashRevenue: agg.cashRevenue,
      transferRevenue: agg.transferRevenue,
      cashOrders: agg.cashOrders,
      transferOrders: agg.transferOrders,
      cashPercent: cashPct,
      transferPercent: transferPct
    };
  });

  const summaryCashPct = totalRevenue > 0 ? Number(((cashRevenue / totalRevenue) * 100).toFixed(1)) : 0;
  const summaryTransferPct = totalRevenue > 0 ? Number((100 - summaryCashPct).toFixed(1)) : 0;

  return {
    filters: {
      type,
      typeLabel: TYPE_LABELS[type],
      from,
      to
    },
    summary: {
      totalOrders,
      totalRevenue,
      cashRevenue,
      transferRevenue,
      cashOrders,
      transferOrders,
      cashPercent: summaryCashPct,
      transferPercent: summaryTransferPct
    },
    periods
  };
}

/**
 * GET /api/admin/statistics/revenue?type=month&from=2026-01-01&to=2026-12-31
 */
async function getRevenueStatistics(req, res, next) {
  try {
    const parsed = parseStatisticsQuery(req.query);
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const data = await computeRevenueStatistics(parsed);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/statistics/revenue/export?type=month&from=2026-01-01&to=2026-12-31
 * Xuất file Excel (.xlsx) bằng exceljs
 */
async function exportRevenueExcel(req, res, next) {
  try {
    const parsed = parseStatisticsQuery(req.query);
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const stats = await computeRevenueStatistics(parsed);
    const exportedAt = new Date();
    const { display: exportedAtText, fileStamp } = formatExportTimestamp(exportedAt);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'TechGear Admin';
    workbook.created = exportedAt;

    const sheet = workbook.addWorksheet('Thống kê doanh thu', {
      views: [{ state: 'frozen', ySplit: 7 }]
    });

    // Tiêu đề chính
    sheet.mergeCells('A1:H1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'BÁO CÁO THỐNG KÊ DOANH THU THEO THỜI GIAN - TECHGEAR';
    titleCell.font = { name: 'Arial', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.getRow(1).height = 32;

    // Thông tin bộ lọc
    sheet.mergeCells('A2:H2');
    const infoCell = sheet.getCell('A2');
    infoCell.value = `Kỳ thống kê: ${stats.filters.typeLabel}   |   Từ ngày: ${stats.filters.from}   đến ngày: ${stats.filters.to}   |   Xuất lúc: ${exportedAtText}`;
    infoCell.font = { name: 'Arial', size: 11, italic: true, color: { argb: 'FF334155' } };
    infoCell.alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.getRow(2).height = 22;

    // Tóm tắt đầu trang
    sheet.addRow([]);
    const sumHeaderRow = sheet.addRow([
      'Tổng số đơn hợp lệ',
      'Tổng doanh thu',
      'Doanh thu Tiền mặt (COD/Tại quầy)',
      'Tỷ lệ Tiền mặt (%)',
      'Doanh thu Chuyển khoản (VNPAY/NH)',
      'Tỷ lệ Chuyển khoản (%)',
      '',
      ''
    ]);
    sumHeaderRow.height = 30;
    sumHeaderRow.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    sumHeaderRow.eachCell((cell, col) => {
      if (col <= 6) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
      }
    });

    const sumValRow = sheet.addRow([
      stats.summary.totalOrders,
      stats.summary.totalRevenue,
      stats.summary.cashRevenue,
      `${stats.summary.cashPercent}%`,
      stats.summary.transferRevenue,
      `${stats.summary.transferPercent}%`,
      '',
      ''
    ]);
    sumValRow.height = 24;
    sumValRow.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    sumValRow.getCell(2).numFmt = '#,##0" ₫"';
    sumValRow.getCell(3).numFmt = '#,##0" ₫"';
    sumValRow.getCell(5).numFmt = '#,##0" ₫"';
    sumValRow.eachCell((cell, col) => {
      if (col <= 6) {
        cell.alignment = {
          vertical: 'middle',
          horizontal: [1, 4, 6].includes(col) ? 'center' : 'right'
        };
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
      }
    });

    sheet.addRow([]);

    // Bảng chi tiết theo từng kỳ
    const headerRow = sheet.addRow([
      'Kỳ thống kê',
      'Khoảng thời gian',
      'Số đơn hàng',
      'Tổng doanh thu (VND)',
      'Tiền mặt (VND)',
      'Tỷ lệ Tiền mặt',
      'Chuyển khoản (VND)',
      'Tỷ lệ Chuyển khoản'
    ]);
    headerRow.height = 26;
    headerRow.eachCell(cell => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });

    for (const item of stats.periods) {
      const r = sheet.addRow([
        item.label,
        item.rangeLabel,
        item.orderCount,
        item.totalRevenue,
        item.cashRevenue,
        `${item.cashPercent}%`,
        item.transferRevenue,
        `${item.transferPercent}%`
      ]);
      r.getCell(3).alignment = { horizontal: 'center' };
      r.getCell(4).numFmt = '#,##0" ₫"';
      r.getCell(5).numFmt = '#,##0" ₫"';
      r.getCell(6).alignment = { horizontal: 'center' };
      r.getCell(7).numFmt = '#,##0" ₫"';
      r.getCell(8).alignment = { horizontal: 'center' };
      r.eachCell(cell => {
        cell.font = { name: 'Arial', size: 10 };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    }

    // Dòng tổng cộng
    const totalRow = sheet.addRow([
      'TỔNG CỘNG',
      `${stats.filters.from} → ${stats.filters.to}`,
      stats.summary.totalOrders,
      stats.summary.totalRevenue,
      stats.summary.cashRevenue,
      `${stats.summary.cashPercent}%`,
      stats.summary.transferRevenue,
      `${stats.summary.transferPercent}%`
    ]);
    totalRow.height = 24;
    totalRow.getCell(3).alignment = { horizontal: 'center' };
    totalRow.getCell(4).numFmt = '#,##0" ₫"';
    totalRow.getCell(5).numFmt = '#,##0" ₫"';
    totalRow.getCell(6).alignment = { horizontal: 'center' };
    totalRow.getCell(7).numFmt = '#,##0" ₫"';
    totalRow.getCell(8).alignment = { horizontal: 'center' };
    totalRow.eachCell(cell => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
      cell.border = { top: { style: 'medium' }, left: { style: 'thin' }, bottom: { style: 'medium' }, right: { style: 'thin' } };
    });

    sheet.columns = [
      { width: 22 },
      { width: 26 },
      { width: 24 },
      { width: 22 },
      { width: 24 },
      { width: 22 },
      { width: 22 },
      { width: 20 }
    ];

    const fileName = `bao-cao-doanh-thu-${stats.filters.type}-${stats.filters.from}-den-${stats.filters.to}-${fileStamp}.xlsx`;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getRevenueStatistics,
  exportRevenueExcel,
  _internals: {
    parseStrictDate,
    getIsoWeekInfo,
    parseStatisticsQuery,
    buildPeriodSlots,
    formatDateYMD
  }
};
