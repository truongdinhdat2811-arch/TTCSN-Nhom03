const db = require('../config/db');
const crypto = require('crypto');
const { parseProduct } = require('./productController');

/**
 * Get dashboard overview statistics (Real data from database)
 */
async function getDashboardMetrics(req, res, next) {
  try {
    // 1. Eligible Revenue: ONLY delivered orders OR paid VNPAY orders that are not cancelled
    const revRows = await db.query(`
      SELECT COALESCE(SUM(total), 0) AS total_revenue, COUNT(*) AS eligible_count
      FROM orders
      WHERE order_status != 'da_huy'
        AND (order_status = 'da_giao' OR (payment_method = 'VNPAY' AND payment_status = 'paid'))
    `);
    const totalRevenue = Number(revRows[0].total_revenue);

    // 2. Total counts
    const ordCount = await db.query('SELECT COUNT(*) AS total FROM orders');
    const prodCount = await db.query('SELECT COUNT(*) AS total FROM products');
    const custCount = await db.query('SELECT COUNT(*) AS total FROM users WHERE role_id = 2');

    // 3. Status breakdown
    const statusRows = await db.query(`
      SELECT order_status, COUNT(*) AS count
      FROM orders
      GROUP BY order_status
    `);

    const statusCounts = {
      cho_xac_nhan: 0,
      dang_giao: 0,
      da_giao: 0,
      da_huy: 0
    };

    statusRows.forEach(r => {
      if (statusCounts.hasOwnProperty(r.order_status)) {
        statusCounts[r.order_status] = Number(r.count);
      }
    });

    // 4. Recent orders
    const recentOrders = await db.query(`
      SELECT o.id, o.order_code, o.customer_name, o.customer_phone, o.customer_email,
             o.total, o.payment_method, o.payment_status, o.order_status, o.created_at
      FROM orders o
      ORDER BY o.created_at DESC
      LIMIT 5
    `);

    // 5. Top rated products
    const topProducts = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY (p.review_count * p.rating) DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        totalRevenue,
        totalOrders: ordCount[0].total,
        totalProducts: prodCount[0].total,
        totalCustomers: custCount[0].total,
        statusCounts,
        recentOrders,
        topProducts: topProducts.map(parseProduct)
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get product list for admin table
 */
async function getAdminProducts(req, res, next) {
  try {
    const { q, cat } = req.query;
    const where = [];
    const params = [];

    if (q && q.trim()) {
      where.push('(p.name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)');
      const kw = `%${q.trim()}%`;
      params.push(kw, kw, kw);
    }

    if (cat && cat.trim()) {
      const cats = cat.split(',').map(c => c.trim()).filter(Boolean);
      if (cats.length === 1) {
        where.push('p.category_id = ?');
        params.push(cats[0]);
      } else if (cats.length > 1) {
        where.push(`p.category_id IN (${cats.map(() => '?').join(',')})`);
        params.push(...cats);
      }
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereSql}
      ORDER BY p.id DESC
    `, params);

    res.json({
      success: true,
      data: rows.map(parseProduct)
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Create a new product
 */
async function createProduct(req, res, next) {
  try {
    const {
      sku, name, brand, category, price, originalPrice, stock,
      image, fallbackImage, description, specs
    } = req.body;

    if (!sku || !name || !brand || !category || isNaN(price) || Number(price) <= 0) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ SKU, tên, hãng, danh mục và giá hợp lệ.' });
    }

    const cleanSku = sku.trim().toUpperCase();

    // Check duplicate SKU
    const existing = await db.query('SELECT id FROM products WHERE sku = ? LIMIT 1', [cleanSku]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: `Mã SKU "${cleanSku}" đã tồn tại trên hệ thống.` });
    }

    const priceNum = Number(price);
    const origPriceNum = originalPrice && !isNaN(originalPrice) ? Number(originalPrice) : null;
    const discount = (origPriceNum && origPriceNum > priceNum)
      ? Math.round(((origPriceNum - priceNum) / origPriceNum) * 100)
      : 0;
    const stockNum = Math.max(0, parseInt(stock, 10) || 0);

    const result = await db.transaction(async (conn) => {
      const [insertRes] = await conn.query(`
        INSERT INTO products (
          sku, name, brand, category_id, price, original_price, discount_percent,
          stock, image, fallback_image, description, specs_json, rating, review_count,
          is_featured, is_bestseller, is_new
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.00, 0, 0, 0, 1)
      `, [
        cleanSku, name.trim(), brand.trim(), category.trim(), priceNum, origPriceNum, discount,
        stockNum, image ? image.trim() : '', fallbackImage || null,
        description ? description.trim() : null, JSON.stringify(specs || {})
      ]);

      const productId = insertRes.insertId;

      // Log initial stock transaction
      await conn.query(`
        INSERT INTO inventory_transactions (product_id, type, quantity, balance_after, note)
        VALUES (?, 'INITIAL_STOCK', ?, ?, 'Admin tạo mới sản phẩm')
      `, [productId, stockNum, stockNum]);

      return productId;
    });

    res.status(201).json({
      success: true,
      message: 'Thêm sản phẩm mới thành công!',
      productId: result
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Update existing product
 */
async function updateProduct(req, res, next) {
  try {
    const { id } = req.params;
    const {
      sku, name, brand, category, price, originalPrice, stock,
      image, fallbackImage, description, specs
    } = req.body;

    const rows = await db.query('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Sản phẩm không tồn tại.' });
    }

    const current = rows[0];
    const cleanSku = (sku || current.sku).trim().toUpperCase();

    // Check SKU duplicate with other products
    const dup = await db.query('SELECT id FROM products WHERE sku = ? AND id != ? LIMIT 1', [cleanSku, id]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: `Mã SKU "${cleanSku}" đã được dùng cho sản phẩm khác.` });
    }

    const priceNum = price !== undefined ? Number(price) : Number(current.price);
    const origPriceNum = originalPrice !== undefined && !isNaN(originalPrice) ? Number(originalPrice) : current.original_price;
    const discount = (origPriceNum && origPriceNum > priceNum)
      ? Math.round(((origPriceNum - priceNum) / origPriceNum) * 100)
      : 0;
    const newStock = stock !== undefined ? Math.max(0, parseInt(stock, 10)) : current.stock;

    await db.transaction(async (conn) => {
      await conn.query(`
        UPDATE products SET
          sku = ?, name = ?, brand = ?, category_id = ?, price = ?,
          original_price = ?, discount_percent = ?, stock = ?, image = ?,
          fallback_image = ?, description = ?, specs_json = ?, updated_at = NOW()
        WHERE id = ?
      `, [
        cleanSku, (name || current.name).trim(), (brand || current.brand).trim(),
        (category || current.category_id).trim(), priceNum, origPriceNum, discount,
        newStock, (image || current.image).trim(), fallbackImage || current.fallback_image,
        description !== undefined ? description : current.description,
        specs !== undefined ? JSON.stringify(specs) : current.specs_json,
        id
      ]);

      // If stock was adjusted by admin, record audit log
      if (newStock !== current.stock) {
        const delta = newStock - current.stock;
        await conn.query(`
          INSERT INTO inventory_transactions (product_id, type, quantity, balance_after, note)
          VALUES (?, 'ADMIN_ADJUST', ?, ?, ?)
        `, [id, delta, newStock, `Admin điều chỉnh tồn kho từ ${current.stock} thành ${newStock}`]);
      }
    });

    res.json({
      success: true,
      message: 'Cập nhật thông tin sản phẩm thành công!'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Delete product
 */
async function deleteProduct(req, res, next) {
  try {
    const { id } = req.params;

    const rows = await db.query('SELECT name FROM products WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Sản phẩm không tồn tại.' });
    }

    // Check if referenced in order_items
    const ref = await db.query('SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?', [id]);
    if (ref[0].count > 0) {
      // If product has been ordered in history, soft-disable by setting stock to 0 and renaming sku/prefix
      await db.query("UPDATE products SET stock = 0, is_featured = 0, is_bestseller = 0, is_new = 0, name = CONCAT(name, ' (Đã ngừng kinh doanh)') WHERE id = ?", [id]);
      return res.json({
        success: true,
        message: 'Sản phẩm đã có đơn hàng trong quá khứ, đã được chuyển sang trạng thái "Ngừng kinh doanh".'
      });
    }

    await db.query('DELETE FROM inventory_transactions WHERE product_id = ?', [id]);
    await db.query('DELETE FROM products WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Đã xóa vĩnh viễn sản phẩm thành công.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: List all orders
 */
async function getAdminOrders(req, res, next) {
  try {
    const { status, paymentMethod, q } = req.query;
    const where = [];
    const params = [];

    if (status && status.trim()) {
      where.push('o.order_status = ?');
      params.push(status.trim());
    }

    if (paymentMethod && paymentMethod.trim()) {
      where.push('o.payment_method = ?');
      params.push(paymentMethod.trim());
    }

    if (q && q.trim()) {
      where.push('(o.order_code LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)');
      const kw = `%${q.trim()}%`;
      params.push(kw, kw, kw);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const orders = await db.query(`
      SELECT o.*, u.username
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      ${whereSql}
      ORDER BY o.created_at DESC
    `, params);

    for (const order of orders) {
      const items = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      order.items = items.map(i => ({
        id: i.id,
        productId: i.product_id,
        sku: i.product_sku,
        name: i.product_name,
        price: Number(i.product_price),
        quantity: i.quantity,
        subtotal: Number(i.subtotal),
        image: i.image
      }));
    }

    res.json({
      success: true,
      data: orders
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Update order status with strict business rules & inventory synchronization
 */
async function updateOrderStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status: newStatus } = req.body;

    const validStatuses = ['cho_xac_nhan', 'dang_giao', 'da_giao', 'da_huy'];
    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({ success: false, message: 'Trạng thái đơn hàng không hợp lệ.' });
    }

    const rows = await db.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Đơn hàng không tồn tại.' });
    }

    const order = rows[0];
    const currentStatus = order.order_status;

    // Strict State Machine Verification:
    if (currentStatus === 'da_huy') {
      return res.status(400).json({
        success: false,
        message: 'Đơn hàng đã hủy không thể chuyển sang trạng thái khác.'
      });
    }

    if (currentStatus === 'da_giao' && newStatus !== 'da_giao') {
      return res.status(400).json({
        success: false,
        message: 'Đơn hàng đã giao thành công không thể thay đổi trạng thái.'
      });
    }

    // Atomic status change and inventory synchronization
    await db.transaction(async (conn) => {
      let updateFields = 'order_status = ?, updated_at = NOW()';
      const updateParams = [newStatus];

      if (newStatus === 'da_giao') {
        updateFields += ', delivered_at = NOW()';
        // For COD, when delivered, payment is automatically considered paid
        if (order.payment_method === 'COD') {
          updateFields += ", payment_status = 'paid'";
        }
      }

      updateParams.push(order.id);
      await conn.query(`UPDATE orders SET ${updateFields} WHERE id = ?`, updateParams);

      // If cancelling: restock inventory idempotently
      if (newStatus === 'da_huy') {
        const [existingRestock] = await conn.query(
          "SELECT id FROM inventory_transactions WHERE order_id = ? AND type = 'CANCEL_RESTOCK'",
          [order.id]
        );

        if (existingRestock.length === 0) {
          const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [order.id]);

          for (const item of items) {
            await conn.query('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
            const [p] = await conn.query('SELECT stock FROM products WHERE id = ?', [item.product_id]);

            await conn.query(`
              INSERT INTO inventory_transactions (product_id, order_id, type, quantity, balance_after, note)
              VALUES (?, ?, 'CANCEL_RESTOCK', ?, ?, ?)
            `, [
              item.product_id, order.id, item.quantity, p[0].stock, `Admin hủy đơn #${order.order_code}`
            ]);
          }
        }
      }
    });

    res.json({
      success: true,
      message: `Đã cập nhật đơn hàng #${order.order_code} sang trạng thái "${newStatus}".`
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: List all user accounts
 */
async function getAdminUsers(req, res, next) {
  try {
    const { q } = req.query;
    const where = [];
    const params = [];

    if (q && q.trim()) {
      where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.username LIKE ? OR u.phone LIKE ?)');
      const kw = `%${q.trim()}%`;
      params.push(kw, kw, kw, kw);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const users = await db.query(`
      SELECT u.id, u.role_id, r.name AS role, u.full_name, u.email, u.username,
             u.phone, u.address, u.status, u.created_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      ${whereSql}
      ORDER BY u.id ASC
    `, params);

    res.json({
      success: true,
      data: users
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Toggle Lock / Unlock user account
 */
async function toggleUserLock(req, res, next) {
  try {
    const { id } = req.params;

    const rows = await db.query(`
      SELECT u.*, r.name AS role
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = ?
      LIMIT 1
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại.' });
    }

    const targetUser = rows[0];

    // Security rule: Prevent admin from locking their own account!
    if (targetUser.id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Bạn không thể tự khóa chính tài khoản của mình!' });
    }

    if (targetUser.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Không thể khóa tài khoản có quyền Quản trị viên!' });
    }

    const newStatus = targetUser.status === 'locked' ? 'active' : 'locked';
    await db.query('UPDATE users SET status = ? WHERE id = ?', [newStatus, id]);

    res.json({
      success: true,
      message: `Đã ${newStatus === 'locked' ? 'khóa' : 'mở khóa'} tài khoản "${targetUser.full_name}" thành công!`,
      status: newStatus
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Get detailed financial report
 */
async function getReports(req, res, next) {
  try {
    // 1. Financial summary
    const revRows = await db.query(`
      SELECT COALESCE(SUM(total), 0) AS total_revenue, COUNT(*) AS eligible_count
      FROM orders
      WHERE order_status != 'da_huy'
        AND (order_status = 'da_giao' OR (payment_method = 'VNPAY' AND payment_status = 'paid'))
    `);

    const totalRevenue = Number(revRows[0].total_revenue);
    const eligibleCount = Number(revRows[0].eligible_count);
    const aov = eligibleCount > 0 ? Math.round(totalRevenue / eligibleCount) : 0;

    const cancelRows = await db.query(`
      SELECT COUNT(*) AS total_orders,
             SUM(CASE WHEN order_status = 'da_huy' THEN 1 ELSE 0 END) AS cancel_count
      FROM orders
    `);
    const totalOrders = Number(cancelRows[0].total_orders);
    const cancelCount = Number(cancelRows[0].cancel_count);
    const cancelRate = totalOrders > 0 ? Math.round((cancelCount / totalOrders) * 100) : 0;

    // 2. Best-selling products based on actual sold order_items
    const topSalesRows = await db.query(`
      SELECT oi.product_id, oi.product_name, oi.product_price,
             SUM(oi.quantity) AS total_sold,
             SUM(oi.subtotal) AS total_amount
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.order_status != 'da_huy'
      GROUP BY oi.product_id, oi.product_name, oi.product_price
      ORDER BY total_sold DESC
      LIMIT 10
    `);

    // 3. Orders audit trail
    const auditOrders = await db.query(`
      SELECT id, order_code, customer_name, customer_phone, payment_method,
             payment_status, order_status, total, created_at,
             CASE
               WHEN order_status = 'da_giao' OR (payment_method = 'VNPAY' AND payment_status = 'paid' AND order_status != 'da_huy')
               THEN 1 ELSE 0
             END AS is_revenue_eligible
      FROM orders
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      data: {
        totalRevenue,
        eligibleOrders: eligibleCount,
        aov,
        cancelRate,
        cancelCount,
        topSellingProducts: topSalesRows.map(r => ({
          productId: r.product_id,
          name: r.product_name,
          price: Number(r.product_price),
          quantity: Number(r.total_sold),
          totalAmount: Number(r.total_amount)
        })),
        auditOrders
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Export orders to CSV with UTF-8 BOM
 */
async function exportCsv(req, res, next) {
  try {
    const orders = await db.query(`
      SELECT o.order_code, o.customer_name, o.customer_phone, o.customer_email,
             o.shipping_address, o.payment_method, o.payment_status, o.order_status,
             o.total, o.created_at,
             CASE
               WHEN o.order_status = 'da_giao' OR (o.payment_method = 'VNPAY' AND o.payment_status = 'paid' AND o.order_status != 'da_huy')
               THEN 'Hop le' ELSE 'Chua ghi nhan'
             END AS revenue_status
      FROM orders o
      ORDER BY o.created_at DESC
    `);

    const headers = [
      'Mã Đơn', 'Khách Hàng', 'Số Điện Thoại', 'Email', 'Địa Chỉ Giao Hàng',
      'Phương Thức TT', 'Trạng Thái TT', 'Trạng Thái Đơn', 'Tổng Tiền (VND)',
      'Ngày Đặt Hàng', 'Ghi Nhận Doanh Thu'
    ];

    const rows = orders.map(o => [
      `"${o.order_code}"`,
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      `"${o.customer_phone || ''}"`,
      `"${o.customer_email || ''}"`,
      `"${(o.shipping_address || '').replace(/"/g, '""')}"`,
      `"${o.payment_method}"`,
      `"${o.payment_status === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}"`,
      `"${o.order_status}"`,
      o.total,
      `"${new Date(o.created_at).toLocaleString('vi-VN')}"`,
      `"${o.revenue_status}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="TechGear_Bao_Cao_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csvContent);
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Create a new user
 */
async function createUser(req, res, next) {
  try {
    const { fullName, email, username, phone, address, password, role = 'customer', status = 'active' } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp họ tên, email và mật khẩu.' });
    }
    if (!['customer', 'admin'].includes(role) || !['active', 'locked'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Vai trò hoặc trạng thái tài khoản không hợp lệ.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = (username || cleanEmail.split('@')[0]).trim().toLowerCase();

    const existing = await db.query('SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1', [cleanEmail, cleanUsername]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Email hoặc tên đăng nhập đã được sử dụng.' });
    }

    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash(password, 10);
    const roleId = role === 'admin' ? 1 : 2;

    const result = await db.query(`
      INSERT INTO users (role_id, full_name, email, username, phone, address, password_hash, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [roleId, fullName.trim(), cleanEmail, cleanUsername, phone ? phone.trim() : null, address ? address.trim() : null, passwordHash, status]);

    res.status(201).json({
      success: true,
      message: 'Tạo tài khoản người dùng thành công!',
      userId: result.insertId
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Update user information
 */
async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { fullName, phone, address, role, status, password } = req.body;

    const rows = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại.' });
    }

    const current = rows[0];
    const roleId = role ? (role === 'admin' ? 1 : 2) : current.role_id;
    const userStatus = status || current.status;

    let passwordHash = current.password_hash;
    if (password && password.trim().length >= 6) {
      const bcrypt = require('bcryptjs');
      passwordHash = await bcrypt.hash(password.trim(), 10);
    }

    await db.query(`
      UPDATE users SET
        full_name = ?, phone = ?, address = ?, role_id = ?, status = ?, password_hash = ?
      WHERE id = ?
    `, [
      (fullName || current.full_name).trim(),
      phone !== undefined ? phone : current.phone,
      address !== undefined ? address : current.address,
      roleId,
      userStatus,
      passwordHash,
      id
    ]);

    res.json({
      success: true,
      message: 'Cập nhật tài khoản người dùng thành công!'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Delete user account
 */
async function deleteUser(req, res, next) {
  try {
    const { id } = req.params;

    if (Number(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'Bạn không thể tự xóa tài khoản của chính mình!' });
    }

    const rows = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại.' });
    }

    if (rows[0].role_id === 1) {
      return res.status(400).json({ success: false, message: 'Không thể xóa tài khoản Quản trị viên hệ thống!' });
    }

    await db.query('UPDATE orders SET user_id = NULL WHERE user_id = ?', [id]);
    await db.query('DELETE FROM users WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Đã xóa tài khoản người dùng thành công!'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Import browser-cached user profiles without overwriting existing accounts.
 * Imported profiles do not carry passwords, so they are created locked until
 * an administrator assigns a new password.
 */
async function importLocalUsers(req, res, next) {
  try {
    const users = req.body.users;
    if (!Array.isArray(users) || users.length > 500) {
      return res.status(400).json({ success: false, message: 'Danh sách tài khoản cục bộ không hợp lệ.' });
    }

    const bcrypt = require('bcryptjs');
    const result = await db.transaction(async (conn) => {
      let imported = 0;
      let skipped = 0;

      for (const user of users) {
        if (!user || typeof user !== 'object' || Array.isArray(user)) {
          skipped++;
          continue;
        }
        const fullName = String(user.fullName || user.full_name || user.username || '').trim();
        const email = String(user.email || '').trim().toLowerCase();
        const phone = String(user.phone || '').trim();
        const address = String(user.address || '').trim();
        if (!fullName || fullName.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
          skipped++;
          continue;
        }

        const [existingEmail] = await conn.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
        if (existingEmail.length > 0) {
          skipped++;
          continue;
        }

        const usernameBase = String(user.username || email.split('@')[0])
          .trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 80) || 'customer';
        let username = usernameBase.length >= 3 ? usernameBase : `user_${usernameBase}`;
        let suffix = 1;
        while (true) {
          const [existingUsername] = await conn.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
          if (existingUsername.length === 0) break;
          username = `${usernameBase.slice(0, 75)}_${suffix++}`;
        }

        const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        await conn.query(`
          INSERT INTO users (role_id, full_name, email, username, phone, address, password_hash, status, created_at)
          VALUES (2, ?, ?, ?, ?, ?, ?, 'locked', NOW())
        `, [fullName, email, username, phone || null, address || null, passwordHash]);
        imported++;
      }

      return { imported, skipped };
    });

    res.json({
      success: true,
      ...result,
      message: `Đã nhập ${result.imported} tài khoản; bỏ qua ${result.skipped} tài khoản trùng hoặc thiếu thông tin hợp lệ. Tài khoản nhập mới được khóa để quản trị viên đặt mật khẩu.`
    });
  } catch (error) {
    next(error);
  }
}

function normalizeImportedDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function resolveImportedProduct(conn, item, orderedProducts) {
  const rawId = item.productId ?? item.product_id;
  if (rawId !== undefined && rawId !== null) {
    const idText = String(rawId);
    if (/^\d+$/.test(idText)) {
      const [rows] = await conn.query('SELECT id, sku, name, image FROM products WHERE id = ? LIMIT 1', [Number(idText)]);
      if (rows.length) return rows[0];
    }
    const legacyMatch = /^prod-(\d+)$/i.exec(idText);
    if (legacyMatch) {
      const index = Number(legacyMatch[1]) - 1;
      if (index >= 0 && index < orderedProducts.length) return orderedProducts[index];
    }
    const [skuRows] = await conn.query('SELECT id, sku, name, image FROM products WHERE sku = ? LIMIT 1', [idText]);
    if (skuRows.length) return skuRows[0];
  }

  const sku = String(item.sku || item.product_sku || '').trim();
  if (sku) {
    const [rows] = await conn.query('SELECT id, sku, name, image FROM products WHERE sku = ? LIMIT 1', [sku]);
    if (rows.length) return rows[0];
  }

  const name = String(item.name || item.product_name || '').trim();
  if (name) {
    const [rows] = await conn.query('SELECT id, sku, name, image FROM products WHERE name = ? LIMIT 1', [name]);
    if (rows.length) return rows[0];
  }
  return null;
}

/**
 * Import browser-cached orders as historical records. This deliberately does
 * not deduct stock or create payment transactions a second time.
 */
async function importLocalOrders(req, res, next) {
  try {
    const orders = req.body.orders;
    if (!Array.isArray(orders) || orders.length > 500) {
      return res.status(400).json({ success: false, message: 'Danh sách đơn hàng cục bộ không hợp lệ.' });
    }

    const summary = { imported: 0, skipped: 0, failed: 0, errors: [] };
    for (const order of orders) {
      let orderCode = '';
      try {
        if (!order || typeof order !== 'object' || Array.isArray(order)) {
          throw new Error('Bản ghi đơn hàng cục bộ không hợp lệ.');
        }
        orderCode = String(order.order_code || order.orderCode || order.id || '').trim();
        const result = await db.transaction(async (conn) => {
          if (!orderCode || orderCode.length > 50) return 'skipped';
          const [existing] = await conn.query('SELECT id FROM orders WHERE order_code = ? LIMIT 1', [orderCode]);
          if (existing.length) return 'skipped';

          const customerName = String(order.customer_name || order.customerName || '').trim();
          const customerPhone = String(order.customer_phone || order.customerPhone || '').trim();
          const customerEmail = String(order.customer_email || order.customerEmail || '').trim().toLowerCase();
          const shippingAddress = String(order.shipping_address || order.shippingAddress || '').trim();
          if (!customerName || !customerPhone || !shippingAddress || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
            throw new Error('Thiếu thông tin người nhận hoặc email không hợp lệ.');
          }

          const paymentMethod = ['COD', 'VNPAY'].includes(order.payment_method || order.paymentMethod)
            ? (order.payment_method || order.paymentMethod) : 'COD';
          const paymentStatus = ['pending', 'paid', 'failed'].includes(order.payment_status || order.paymentStatus)
            ? (order.payment_status || order.paymentStatus) : 'pending';
          const orderStatus = ['cho_xac_nhan', 'dang_giao', 'da_giao', 'da_huy'].includes(order.order_status || order.orderStatus)
            ? (order.order_status || order.orderStatus) : 'cho_xac_nhan';
          const subtotal = Number(order.subtotal ?? order.total ?? 0);
          const shippingFee = Number(order.shipping_fee ?? order.shippingFee ?? 0);
          const total = Number(order.total ?? (subtotal + shippingFee));
          if (![subtotal, shippingFee, total].every(value => Number.isSafeInteger(value) && value >= 0) || total !== subtotal + shippingFee) {
            throw new Error('Tổng tiền đơn hàng không hợp lệ.');
          }
          const items = Array.isArray(order.items) ? order.items : [];
          if (items.length === 0 || items.length > 100) {
            throw new Error('Đơn hàng lịch sử thiếu chi tiết sản phẩm hợp lệ.');
          }

          const [userRows] = await conn.query('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [customerEmail]);
          const createdAt = normalizeImportedDate(order.created_at || order.createdAt);
          const deliveredAt = normalizeImportedDate(order.delivered_at || order.deliveredAt);
          const [inserted] = await conn.query(`
            INSERT INTO orders (
              order_code, user_id, customer_name, customer_phone, customer_email,
              shipping_address, order_note, payment_method, payment_status, order_status,
              subtotal, shipping_fee, total, created_at, delivered_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), ?)
          `, [
            orderCode, userRows[0]?.id || null, customerName, customerPhone, customerEmail,
            shippingAddress, order.order_note || order.orderNote || null, paymentMethod,
            paymentStatus, orderStatus, subtotal, shippingFee, total, createdAt, deliveredAt
          ]);

          const [orderedProducts] = await conn.query('SELECT id, sku, name, image FROM products ORDER BY id ASC');
          let itemsTotal = 0;
          for (const item of items) {
            const product = await resolveImportedProduct(conn, item, orderedProducts);
            if (!product) throw new Error('Không tìm thấy sản phẩm tương ứng trong danh mục hiện tại.');
            const quantity = Number.parseInt(item.quantity, 10);
            const price = Number(item.product_price ?? item.price ?? 0);
            const itemSubtotal = Number(item.subtotal ?? price * quantity);
            if (!Number.isInteger(quantity) || quantity <= 0 || !Number.isSafeInteger(price) || price < 0 ||
                !Number.isSafeInteger(itemSubtotal) || itemSubtotal < 0 || itemSubtotal !== price * quantity) {
              throw new Error('Số lượng hoặc giá sản phẩm trong đơn không hợp lệ.');
            }
            itemsTotal += itemSubtotal;
            await conn.query(`
              INSERT INTO order_items (order_id, product_id, product_sku, product_name, product_price, quantity, subtotal, image)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              inserted.insertId, product.id, product.sku,
              String(item.product_name || item.name || product.name).trim(), price,
              quantity, itemSubtotal, item.image || product.image || null
            ]);
          }
          if (itemsTotal !== subtotal) throw new Error('Tổng tiền đơn hàng không khớp chi tiết sản phẩm.');
          return 'imported';
        });
        summary[result]++;
      } catch (error) {
        summary.failed++;
        if (summary.errors.length < 20) {
          const safeMessages = new Set([
            'Bản ghi đơn hàng cục bộ không hợp lệ.',
            'Thiếu thông tin người nhận hoặc email không hợp lệ.',
            'Tổng tiền đơn hàng không hợp lệ.',
            'Đơn hàng lịch sử thiếu chi tiết sản phẩm hợp lệ.',
            'Không tìm thấy sản phẩm tương ứng trong danh mục hiện tại.',
            'Số lượng hoặc giá sản phẩm trong đơn không hợp lệ.',
            'Tổng tiền đơn hàng không khớp chi tiết sản phẩm.'
          ]);
          summary.errors.push({
            orderCode,
            message: safeMessages.has(error.message)
              ? error.message
              : 'Không thể lưu đơn này do lỗi dữ liệu hoặc cơ sở dữ liệu.'
          });
        }
      }
    }

    res.json({
      success: true,
      ...summary,
      message: `Đã nhập ${summary.imported} đơn; bỏ qua ${summary.skipped} đơn đã có; ${summary.failed} đơn cần kiểm tra. Tồn kho không bị thay đổi.`
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Bulk discount multiple products at once (by selected IDs, category, or all)
 * PUT /api/admin/products/bulk-discount
 */
async function bulkDiscountProducts(req, res, next) {
  try {
    const {
      scope = 'selected',
      productIds = [],
      categoryId = '',
      discountType = 'percent',
      discountValue = 0
    } = req.body || {};

    const validScopes = new Set(['selected', 'category', 'all']);
    const validTypes = new Set(['percent', 'fixed', 'clear']);

    if (!validScopes.has(scope)) {
      return res.status(400).json({
        success: false,
        message: 'Phạm vi áp dụng không hợp lệ (chỉ hỗ trợ: selected, category, all).'
      });
    }
    if (!validTypes.has(discountType)) {
      return res.status(400).json({
        success: false,
        message: 'Hình thức giảm giá không hợp lệ (chỉ hỗ trợ: percent, fixed, clear).'
      });
    }

    const numericVal = Number(discountValue);
    if (discountType === 'percent') {
      if (!Number.isFinite(numericVal) || numericVal <= 0 || numericVal > 90) {
        return res.status(400).json({
          success: false,
          message: 'Phần trăm giảm giá phải nằm trong khoảng từ 1% đến 90%.'
        });
      }
    } else if (discountType === 'fixed') {
      if (!Number.isFinite(numericVal) || numericVal <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Số tiền giảm giá phải lớn hơn 0 VND.'
        });
      }
    }

    let whereSql = '';
    const params = [];

    if (scope === 'selected') {
      const cleanIds = Array.isArray(productIds)
        ? Array.from(new Set(productIds.map(id => parseInt(id, 10)).filter(id => Number.isInteger(id) && id > 0)))
        : [];
      if (cleanIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng chọn ít nhất 1 sản phẩm để áp dụng giảm giá.'
        });
      }
      whereSql = `WHERE id IN (${cleanIds.map(() => '?').join(', ')})`;
      params.push(...cleanIds);
    } else if (scope === 'category') {
      const cleanCat = String(categoryId || '').trim();
      const cleanCats = cleanCat.split(',').map(c => c.trim()).filter(Boolean);
      if (cleanCats.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng chọn danh mục cần áp dụng giảm giá.'
        });
      }
      if (cleanCats.length === 1) {
        whereSql = 'WHERE category_id = ?';
        params.push(cleanCats[0]);
      } else {
        whereSql = `WHERE category_id IN (${cleanCats.map(() => '?').join(', ')})`;
        params.push(...cleanCats);
      }
    }

    const updatedCount = await db.transaction(async (conn) => {
      const [targets] = await conn.query(
        `SELECT id, price, original_price FROM products ${whereSql}`,
        params
      );
      if (targets.length === 0) return 0;

      for (const item of targets) {
        const currentPrice = Number(item.price || 0);
        const storedOriginal = item.original_price ? Number(item.original_price) : 0;
        const basePrice = storedOriginal > currentPrice ? storedOriginal : currentPrice;

        if (discountType === 'clear') {
          await conn.query(
            `UPDATE products
             SET price = ?, original_price = NULL, discount_percent = 0, updated_at = NOW()
             WHERE id = ?`,
            [basePrice, item.id]
          );
          continue;
        }

        let newPrice;
        if (discountType === 'percent') {
          const raw = basePrice * (1 - numericVal / 100);
          // Làm tròn hàng nghìn cho đẹp giá VND (tối thiểu 1.000₫)
          newPrice = Math.max(1000, Math.round(raw / 1000) * 1000);
        } else {
          newPrice = Math.max(1000, Math.round(basePrice - numericVal));
        }

        if (newPrice >= basePrice) {
          newPrice = Math.max(1000, basePrice - 1000);
        }

        const actualPercent = basePrice > 0
          ? Math.max(1, Math.min(99, Math.round(((basePrice - newPrice) / basePrice) * 100)))
          : 0;

        await conn.query(
          `UPDATE products
           SET price = ?, original_price = ?, discount_percent = ?, updated_at = NOW()
           WHERE id = ?`,
          [newPrice, basePrice, actualPercent, item.id]
        );
      }

      return targets.length;
    });

    if (updatedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy sản phẩm phù hợp để cập nhật.'
      });
    }

    const actionLabel = discountType === 'clear'
      ? `Đã gỡ giảm giá và khôi phục giá gốc cho ${updatedCount} sản phẩm!`
      : discountType === 'percent'
        ? `Đã giảm ${numericVal}% đồng thời cho ${updatedCount} sản phẩm!`
        : `Đã giảm ${new Intl.NumberFormat('vi-VN').format(numericVal)} ₫ đồng thời cho ${updatedCount} sản phẩm!`;

    res.json({
      success: true,
      updatedCount,
      message: actionLabel
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboardMetrics,
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  bulkDiscountProducts,
  getAdminOrders,
  updateOrderStatus,
  getAdminUsers,
  toggleUserLock,
  createUser,
  updateUser,
  deleteUser,
  importLocalUsers,
  importLocalOrders,
  getReports,
  exportCsv
};
