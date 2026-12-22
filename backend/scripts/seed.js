const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { INITIAL_CATEGORIES, INITIAL_PRODUCTS } = require('../../frontend/js/data');

const CATEGORIES = INITIAL_CATEGORIES;

const PRODUCTS = INITIAL_PRODUCTS.map(p => ({
  sku: p.sku,
  name: p.name,
  brand: p.brand,
  category_id: p.category,
  price: p.price,
  original_price: p.originalPrice || null,
  discount_percent: p.discountPercent || 0,
  stock: p.stock,
  image: p.image,
  fallback_image: p.fallbackImage,
  rating: p.rating,
  review_count: p.reviewCount,
  is_featured: p.featured ? 1 : 0,
  is_bestseller: p.bestSeller ? 1 : 0,
  is_new: p.isNew ? 1 : 0,
  description: p.description,
  specs: p.specs || {}
}));

async function seed(options = {}) {
  const productsOnly = Boolean(options.productsOnly || process.argv.includes('--products-only'));
  console.log(`--- BẮT ĐẦU NẠP DỮ LIỆU SEED CHO TechGear${productsOnly ? ' (PRODUCTS ONLY)' : ''} ---`);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'webbanmt_db'
  });

  try {
    if (!productsOnly) {
      // 1. Roles
      console.log('[1/6] Nạp bảng Roles...');
      await connection.query(`
        INSERT INTO roles (id, name, description) VALUES
        (1, 'admin', 'Quản trị viên toàn quyền hệ thống'),
        (2, 'customer', 'Khách hàng thành viên')
        ON DUPLICATE KEY UPDATE description = VALUES(description);
      `);

      // 2. Users with hashed passwords
      console.log('[2/6] Nạp bảng Users (Băm mật khẩu an toàn bằng bcrypt)...');
      const adminPassHash = await bcrypt.hash('admin123', 10);
      const userPassHash = await bcrypt.hash('123456', 10);

      const users = [
        [1, 1, 'Quản Trị Viên Hệ Thống', 'admin@webbanmt.vn', 'admin', '0901234567', 'Trụ sở TechGear, Tầng 8 Tòa nhà Công Nghệ, Cầu Giấy, Hà Nội', adminPassHash, 'active'],
        [2, 2, 'Nguyễn Văn An', 'khachhang@gmail.com', 'user1', '0912345678', 'Số 123 Đường Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, Hà Nội', userPassHash, 'active'],
        [3, 2, 'Trần Thanh Bình', 'tranbinh@gmail.com', 'tranbinh', '0987654321', 'Tòa nhà Landmark 81, 720A Điện Biên Phủ, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh', userPassHash, 'active']
      ];

      for (const u of users) {
        await connection.query(`
          INSERT INTO users (id, role_id, full_name, email, username, phone, address, password_hash, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            full_name = VALUES(full_name),
            phone = VALUES(phone),
            address = VALUES(address),
            password_hash = VALUES(password_hash),
            status = VALUES(status);
        `, u);
      }
    }

    // 3. Categories
    console.log('[3/6] Nạp bảng Categories...');
    for (const cat of CATEGORIES) {
      await connection.query(`
        INSERT INTO categories (id, name, icon)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE name = VALUES(name), icon = VALUES(icon);
      `, [cat.id, cat.name, cat.icon]);
    }

    // 4. Products & Initial Stock Transactions
    console.log('[4/6] Nạp bảng Products...');
    for (const p of PRODUCTS) {
      const [res] = await connection.query(`
        INSERT INTO products (
          sku, name, brand, category_id, price, original_price, discount_percent,
          stock, image, fallback_image, description, specs_json, rating, review_count,
          is_featured, is_bestseller, is_new
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          brand = VALUES(brand),
          category_id = VALUES(category_id),
          price = VALUES(price),
          original_price = VALUES(original_price),
          discount_percent = VALUES(discount_percent),
          stock = VALUES(stock),
          image = VALUES(image),
          fallback_image = VALUES(fallback_image),
          description = VALUES(description),
          specs_json = VALUES(specs_json),
          rating = VALUES(rating),
          review_count = VALUES(review_count),
          is_featured = VALUES(is_featured),
          is_bestseller = VALUES(is_bestseller),
          is_new = VALUES(is_new);
      `, [
        p.sku, p.name, p.brand, p.category_id, p.price, p.original_price, p.discount_percent,
        p.stock, p.image, p.fallback_image, p.description, JSON.stringify(p.specs), p.rating,
        p.review_count, p.is_featured, p.is_bestseller, p.is_new
      ]);

      const productId = res.insertId || (await connection.query('SELECT id FROM products WHERE sku = ?', [p.sku]))[0][0].id;

      // Seed initial inventory audit record if not present
      await connection.query(`
        INSERT INTO inventory_transactions (product_id, type, quantity, balance_after, note)
        SELECT ?, 'INITIAL_STOCK', ?, ?, 'Khởi tạo tồn kho ban đầu'
        WHERE NOT EXISTS (
          SELECT 1 FROM inventory_transactions WHERE product_id = ? AND type = 'INITIAL_STOCK'
        );
      `, [productId, p.stock, p.stock, productId]);
    }

    if (productsOnly) {
      console.log('✅ ĐÃ CẬP NHẬT DANH MỤC VÀ SẢN PHẨM THÀNH CÔNG!');
      return;
    }

    // 5. Initial Demo Orders, Order Items & Payments
    console.log('[5/6] Nạp bảng Orders, Order Items & Payments mẫu...');

    // Fetch product IDs
    const [dbProducts] = await connection.query('SELECT id, sku, name, price, image FROM products');
    const prodMap = {};
    dbProducts.forEach(p => { prodMap[p.sku] = p; });

    // Order 1: Delivered COD order for user 2
    const pMac = prodMap['LAP-APPLE-MBA15'];
    const pMouse = prodMap['GEAR-MOUSE-G502X'];
    if (pMac && pMouse) {
      const total1 = pMac.price + pMouse.price;
      await connection.query(`
        INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, customer_email,
          shipping_address, order_note, payment_method, payment_status, order_status,
          subtotal, shipping_fee, total, created_at, delivered_at
        ) VALUES (
          'ORD-8821', 2, 'Nguyễn Văn An', '0912345678', 'khachhang@gmail.com',
          'Số 123 Đường Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, Hà Nội',
          'Giao giờ hành chính, gọi trước 15 phút giúp mình.', 'COD', 'paid', 'da_giao',
          ?, 0, ?, DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY)
        ) ON DUPLICATE KEY UPDATE order_status = VALUES(order_status);
      `, [total1, total1]);

      const [o1] = await connection.query('SELECT id FROM orders WHERE order_code = ?', ['ORD-8821']);
      const orderId1 = o1[0].id;

      await connection.query(`
        INSERT IGNORE INTO order_items (order_id, product_id, product_sku, product_name, product_price, quantity, subtotal, image)
        VALUES
        (?, ?, ?, ?, ?, 1, ?, ?),
        (?, ?, ?, ?, ?, 1, ?, ?);
      `, [
        orderId1, pMac.id, pMac.sku, pMac.name, pMac.price, pMac.price, pMac.image,
        orderId1, pMouse.id, pMouse.sku, pMouse.name, pMouse.price, pMouse.price, pMouse.image
      ]);

      await connection.query(`
        INSERT IGNORE INTO payments (order_id, payment_method, amount, status)
        VALUES (?, 'COD', ?, 'success');
      `, [orderId1, total1]);
    }

    // Order 2: VNPAY Paid Order in transit
    const pLG = prodMap['MON-LG-27GR75Q'];
    if (pLG) {
      await connection.query(`
        INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, customer_email,
          shipping_address, order_note, payment_method, payment_status, order_status,
          subtotal, shipping_fee, total, transaction_no, created_at
        ) VALUES (
          'ORD-8822', 2, 'Nguyễn Văn An', '0912345678', 'khachhang@gmail.com',
          'Số 123 Đường Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, Hà Nội',
          'Đóng gói bọc bóng xốp cẩn thận.', 'VNPAY', 'paid', 'dang_giao',
          ?, 0, ?, 'VNP14299831', DATE_SUB(NOW(), INTERVAL 1 DAY)
        ) ON DUPLICATE KEY UPDATE order_status = VALUES(order_status);
      `, [pLG.price, pLG.price]);

      const [o2] = await connection.query('SELECT id FROM orders WHERE order_code = ?', ['ORD-8822']);
      const orderId2 = o2[0].id;

      await connection.query(`
        INSERT IGNORE INTO order_items (order_id, product_id, product_sku, product_name, product_price, quantity, subtotal, image)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?);
      `, [orderId2, pLG.id, pLG.sku, pLG.name, pLG.price, pLG.price, pLG.image]);

      await connection.query(`
        INSERT IGNORE INTO payments (order_id, payment_method, amount, transaction_no, response_code, bank_code, status)
        VALUES (?, 'VNPAY', ?, 'VNP14299831', '00', 'NCB', 'success');
      `, [orderId2, pLG.price]);
    }

    // Order 3: Pending Order for user 3
    const pPC = prodMap['PC-GAME-RTX4070S'];
    if (pPC) {
      await connection.query(`
        INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, customer_email,
          shipping_address, order_note, payment_method, payment_status, order_status,
          subtotal, shipping_fee, total, created_at
        ) VALUES (
          'ORD-8823', 3, 'Trần Thanh Bình', '0987654321', 'tranbinh@gmail.com',
          'Tòa nhà Landmark 81, 720A Điện Biên Phủ, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
          'Xuất hóa đơn công ty nếu có.', 'COD', 'pending', 'cho_xac_nhan',
          ?, 0, ?, NOW()
        ) ON DUPLICATE KEY UPDATE order_status = VALUES(order_status);
      `, [pPC.price, pPC.price]);

      const [o3] = await connection.query('SELECT id FROM orders WHERE order_code = ?', ['ORD-8823']);
      const orderId3 = o3[0].id;

      await connection.query(`
        INSERT IGNORE INTO order_items (order_id, product_id, product_sku, product_name, product_price, quantity, subtotal, image)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?);
      `, [orderId3, pPC.id, pPC.sku, pPC.name, pPC.price, pPC.price, pPC.image]);
    }

    console.log('[6/6] Hoàn tất nạp dữ liệu seed thành công!');
    console.log('✅ DATABASE ĐÃ SẴN SÀNG CHO DEMO VÀ ĐÁNH GIÁ!');
  } catch (error) {
    console.error('❌ Lỗi khi nạp seed data:', error.message);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  seed();
}

seed.PRODUCTS = PRODUCTS;
seed.CATEGORIES = CATEGORIES;
module.exports = seed;
