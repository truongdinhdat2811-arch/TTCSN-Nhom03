const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const vm = require('vm');
const { startServer, stopServer, closeDb } = require('./testHelper');
const db = require('../server/config/db');
const mailer = require('../server/config/mailer');
const { _internals: authInternals } = require('../server/controllers/authController');
const errorHandler = require('../server/middlewares/errorHandler');
const { JWT_SECRET } = require('../server/middlewares/auth');
const vnpayConfig = require('../server/config/vnpay');

describe('TechGear FULL-STACK AUTOMATED TEST SUITE', () => {
  let helper;
  let client;
  let adminClient;
  let customerA;
  let customerB;

  before(async () => {
    helper = await startServer();
    client = helper.client();

    adminClient = helper.client();
    customerA = helper.client();
    customerB = helper.client();
  });

  after(async () => {
    await stopServer();
    await closeDb();
  });

  /* =========================================================================
     1. AUTHENTICATION & AUTHORIZATION
     ========================================================================= */
  describe('1. Authentication & Role Permissions', () => {
    test('POST /api/auth/register - Register a new customer successfully', async () => {
      const timestamp = Date.now();
      const res = await client.post('/api/auth/register', {
        fullName: 'Test User ' + timestamp,
        email: `test_${timestamp}@example.com`,
        username: `user_${timestamp}`,
        password: 'password123',
        phone: '0988776655',
        address: 'Ha Noi, Viet Nam'
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.user.role, 'customer');
      assert.ok(res.body.token);
      assert.equal(res.body.user.password_hash, undefined);
    });

    test('POST /api/auth/register - Reject duplicate email registration', async () => {
      const res = await client.post('/api/auth/register', {
        fullName: 'Duplicate An',
        email: 'khachhang@gmail.com', // Seeded email
        username: 'new_unique_user',
        password: 'password123'
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /email/i);
    });

    test('POST /api/auth/login - Login customer with correct credentials returns token and sets cookie', async () => {
      const res = await customerA.post('/api/auth/login', {
        identifier: 'khachhang@gmail.com',
        password: '123456'
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.user.email, 'khachhang@gmail.com');
      assert.ok(customerA.cookies.includes('token='));
    });

    test('POST /api/auth/login - Login admin with correct credentials', async () => {
      const res = await adminClient.post('/api/auth/login', {
        identifier: 'admin@webbanmt.vn',
        password: 'admin123'
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.user.role, 'admin');
    });

    test('POST /api/auth/login - Login customer B', async () => {
      const res = await customerB.post('/api/auth/login', {
        identifier: 'tranbinh@gmail.com',
        password: '123456'
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.user.username, 'tranbinh');
    });

    test('POST /api/auth/login - Login fails with incorrect password', async () => {
      const res = await client.post('/api/auth/login', {
        identifier: 'khachhang@gmail.com',
        password: 'wrong_password_999'
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /không chính xác/i);
    });

    test('GET /api/auth/me - Authenticated user can fetch personal profile', async () => {
      const res = await customerA.get('/api/auth/me');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.user.username, 'user1');
    });

    test('GET /api/admin/metrics - Customer is blocked from Admin endpoints (403 Forbidden)', async () => {
      const res = await customerA.get('/api/admin/metrics');
      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Quản trị viên/i);
    });

    test('GET /api/admin/metrics - Admin can access Admin endpoints (200 OK)', async () => {
      const res = await adminClient.get('/api/admin/metrics');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(typeof res.body.data.totalRevenue === 'number');
      assert.ok(typeof res.body.data.totalOrders === 'number');
    });

    test('POST /api/admin/users & DELETE /api/admin/users/:id - Admin user CRUD operations', async () => {
      const ts = Date.now();
      const createRes = await adminClient.post('/api/admin/users', {
        fullName: 'Test User Admin Create',
        email: `test_admin_created_${ts}@gmail.com`,
        username: `user_${ts}`,
        password: 'password123',
        role: 'customer'
      });
      assert.equal(createRes.status, 201);
      assert.equal(createRes.body.success, true);
      const newUserId = createRes.body.userId;

      // Toggle lock
      const lockRes = await adminClient.put(`/api/admin/users/${newUserId}/toggle-lock`);
      assert.equal(lockRes.status, 200);
      assert.equal(lockRes.body.status, 'locked');

      // Delete user
      const delRes = await adminClient.delete(`/api/admin/users/${newUserId}`);
      assert.equal(delRes.status, 200);
      assert.equal(delRes.body.success, true);
    });

    test('POST /api/auth/password-reset/* - Resets password via one-time hashed email link without leaking account existence', async () => {
      const ts = Date.now();
      const email = `resetlink_${ts}@example.com`;
      const username = `resetlink_${ts}`;

      const regRes = await client.post('/api/auth/register', {
        fullName: 'Reset Link Tester',
        email,
        username,
        password: 'oldPassword123'
      });
      assert.equal(regRes.status, 201);

      const sentMails = [];
      const origSendMail = mailer.sendMail;
      mailer.sendMail = async (msg) => {
        sentMails.push(msg);
        return { mocked: true };
      };

      const waitForMailCount = async (expected) => {
        for (let i = 0; i < 30; i++) {
          if (sentMails.length >= expected) return;
          await new Promise((r) => setTimeout(r, 20));
        }
      };

      try {
        // Unknown email returns 200 with the exact same generic message and sends no email
        const unknownRes = await client.post('/api/auth/password-reset/request', {
          email: `nonexistent_${ts}@example.com`
        });
        assert.equal(unknownRes.status, 200);
        assert.equal(unknownRes.body.success, true);

        // Existing email returns the exact same generic message and emails a one-time link
        const knownRes = await client.post('/api/auth/password-reset/request', { email });
        assert.equal(knownRes.status, 200);
        assert.equal(knownRes.body.success, true);
        assert.equal(knownRes.body.message, unknownRes.body.message);
        assert.equal(knownRes.body.token, undefined);

        await waitForMailCount(1);
        assert.equal(sentMails.length, 1);
        assert.equal(sentMails[0].to, email);

        const match = sentMails[0].text.match(/reset-password\.html\?token=([a-f0-9]{64})/);
        assert.ok(match, 'Reset email should contain a 64-hex token link');
        const rawToken = match[1];

        // Database stores SHA-256 hash, never the raw token
        const tokenRows = await db.query(
          'SELECT id, token_hash, used_at FROM password_reset_tokens WHERE token_hash = ?',
          [authInternals.hashResetToken(rawToken)]
        );
        assert.equal(tokenRows.length, 1);
        assert.notEqual(tokenRows[0].token_hash, rawToken);

        // Verify valid & invalid tokens
        const verifyBad = await client.post('/api/auth/password-reset/verify', { token: '0'.repeat(64) });
        assert.equal(verifyBad.status, 400);

        const verifyOk = await client.post('/api/auth/password-reset/verify', { token: rawToken });
        assert.equal(verifyOk.status, 200);
        assert.equal(verifyOk.body.valid, true);

        // Mismatched confirmPassword is rejected
        const mismatchRes = await client.post('/api/auth/password-reset/confirm', {
          token: rawToken,
          newPassword: 'newPassword123',
          confirmPassword: 'differentPassword'
        });
        assert.equal(mismatchRes.status, 400);

        // Confirm reset succeeds
        const confirmRes = await client.post('/api/auth/password-reset/confirm', {
          token: rawToken,
          newPassword: 'newPassword123',
          confirmPassword: 'newPassword123'
        });
        assert.equal(confirmRes.status, 200);
        assert.equal(confirmRes.body.success, true);

        // Token cannot be reused
        const reuseRes = await client.post('/api/auth/password-reset/confirm', {
          token: rawToken,
          newPassword: 'anotherPassword123',
          confirmPassword: 'anotherPassword123'
        });
        assert.equal(reuseRes.status, 400);

        // Old password fails, new password succeeds
        const oldLoginRes = await client.post('/api/auth/login', {
          identifier: email,
          password: 'oldPassword123'
        });
        assert.equal(oldLoginRes.status, 401);

        const newLoginRes = await client.post('/api/auth/login', {
          identifier: username,
          password: 'newPassword123'
        });
        assert.equal(newLoginRes.status, 200);
        assert.equal(newLoginRes.body.user.email, email);

        // Expired token is rejected
        const expiredRaw = crypto.randomBytes(32).toString('hex');
        const [userRow] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        await db.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
           VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 5 MINUTE))`,
          [userRow.id, authInternals.hashResetToken(expiredRaw)]
        );
        const expiredVerify = await client.post('/api/auth/password-reset/verify', { token: expiredRaw });
        assert.equal(expiredVerify.status, 400);

        // Locked user gets the same generic 200 response and no email is sent
        await adminClient.put(`/api/admin/users/${userRow.id}/toggle-lock`);
        const countBeforeLocked = sentMails.length;
        const lockedRes = await client.post('/api/auth/password-reset/request', { email });
        assert.equal(lockedRes.status, 200);
        assert.equal(lockedRes.body.message, unknownRes.body.message);
        await new Promise((r) => setTimeout(r, 80));
        assert.equal(sentMails.length, countBeforeLocked);
      } finally {
        mailer.sendMail = origSendMail;
      }
    });

    test('POST /api/auth/forgot-password & /reset-password - Resets password via emailed OTP without leaking account existence or devOtp', async () => {
      const ts = Date.now();
      const email = `forgot_${ts}@example.com`;
      const username = `forgot_${ts}`;

      const regRes = await client.post('/api/auth/register', {
        fullName: 'Forgot Password Tester',
        email,
        username,
        password: 'oldPassword123'
      });
      assert.equal(regRes.status, 201);

      const sentMails = [];
      const origSendMail = mailer.sendMail;
      mailer.sendMail = async (msg) => {
        sentMails.push(msg);
        return { mocked: true };
      };

      const waitForMailCount = async (expected) => {
        for (let i = 0; i < 30; i++) {
          if (sentMails.length >= expected) return;
          await new Promise((r) => setTimeout(r, 20));
        }
      };

      try {
        // Unknown email returns generic 200 (does not reveal existence)
        const unknownRes = await client.post('/api/auth/forgot-password', {
          email: `nonexistent_${ts}@example.com`
        });
        assert.equal(unknownRes.status, 200);
        assert.equal(unknownRes.body.success, true);
        assert.equal(unknownRes.body.devOtp, undefined);

        // Known email returns identical generic message and sends OTP via email
        const forgotRes = await client.post('/api/auth/forgot-password', { email });
        assert.equal(forgotRes.status, 200);
        assert.equal(forgotRes.body.success, true);
        assert.equal(forgotRes.body.message, unknownRes.body.message);
        assert.equal(forgotRes.body.devOtp, undefined);

        await waitForMailCount(1);
        assert.equal(sentMails.length, 1);
        const otpMatch = sentMails[0].text.match(/\b(\d{6})\b/);
        assert.ok(otpMatch, 'OTP email should contain a 6-digit code');
        const otp = otpMatch[1];
        const wrongOtp = otp === '000000' ? '999999' : '000000';

        // Wrong OTP returns generic 400
        const wrongRes = await client.post('/api/auth/reset-password', {
          email,
          otp: wrongOtp,
          newPassword: 'newPassword123',
          confirmPassword: 'newPassword123'
        });
        assert.equal(wrongRes.status, 400);

        // Correct OTP resets password
        const resetRes = await client.post('/api/auth/reset-password', {
          email,
          otp,
          newPassword: 'newPassword123',
          confirmPassword: 'newPassword123'
        });
        assert.equal(resetRes.status, 200);
        assert.equal(resetRes.body.success, true);

        // OTP cannot be reused
        const reuseRes = await client.post('/api/auth/reset-password', {
          email,
          otp,
          newPassword: 'anotherPassword123',
          confirmPassword: 'anotherPassword123'
        });
        assert.equal(reuseRes.status, 400);

        // Old password fails, new password succeeds
        const oldLoginRes = await client.post('/api/auth/login', {
          identifier: email,
          password: 'oldPassword123'
        });
        assert.equal(oldLoginRes.status, 401);

        const newLoginRes = await client.post('/api/auth/login', {
          identifier: username,
          password: 'newPassword123'
        });
        assert.equal(newLoginRes.status, 200);
        assert.equal(newLoginRes.body.user.email, email);
      } finally {
        mailer.sendMail = origSendMail;
      }
    });

    test('Auth pages remove demo autofill and expose password-reset link & OTP flows', () => {
      const loginHtml = fs.readFileSync(require.resolve('../../frontend/login.html'), 'utf8');
      assert.equal(loginHtml.includes('quick-login-pills'), false);
      assert.equal(loginHtml.includes('quickFill'), false);
      assert.equal(loginHtml.includes('admin123'), false);
      assert.equal(loginHtml.includes('user1'), false);
      assert.equal(loginHtml.includes('đây là bản demo sinh viên'), false);
      assert.match(loginHtml, /href="forgot-password\.html"/);
      assert.match(loginHtml, /data-toggle-password="login-password"/);
      assert.match(loginHtml, /id="login-identifier-error"/);
      assert.match(loginHtml, /id="login-password-error"/);

      const forgotHtml = fs.readFileSync(require.resolve('../../frontend/forgot-password.html'), 'utf8');
      assert.match(forgotHtml, /id="forgot-link-form"/);
      assert.match(forgotHtml, /id="otp-reset-modal"/);
      assert.equal(forgotHtml.includes('devOtp'), false);
      assert.equal(forgotHtml.includes('btn-fill-dev-otp'), false);

      const resetHtml = fs.readFileSync(require.resolve('../../frontend/reset-password.html'), 'utf8');
      assert.match(resetHtml, /id="reset-password-form"/);
      assert.match(resetHtml, /verifyPasswordResetToken/);
      assert.match(resetHtml, /confirmPasswordReset/);

      const registerHtml = fs.readFileSync(require.resolve('../../frontend/register.html'), 'utf8');
      assert.match(registerHtml, /css\/auth\.css/);
      assert.match(registerHtml, /class="ta-body"/);
      assert.equal(registerHtml.includes('auth-shell--register'), false);
      assert.match(registerHtml, /id="reg-fullname-error"/);
      assert.match(registerHtml, /id="reg-email-error"/);
      assert.match(registerHtml, /id="reg-username-error"/);
      assert.match(registerHtml, /id="reg-password-error"/);
      assert.match(registerHtml, /id="reg-confirm-password-error"/);
      assert.match(registerHtml, /data-toggle-password="reg-password"/);
      assert.match(registerHtml, /data-toggle-password="reg-confirm-password"/);
      assert.match(registerHtml, /data-strength-meter="reg-password-meter"/);
      assert.match(registerHtml, /data-match-with="reg-password"/);

      const authSource = fs.readFileSync(require.resolve('../../frontend/js/auth.js'), 'utf8');
      assert.match(authSource, /requestPasswordResetLink\s*\(/);
      assert.match(authSource, /verifyPasswordResetToken\s*\(/);
      assert.match(authSource, /confirmPasswordReset\s*\(/);
      assert.match(authSource, /requestPasswordReset\s*\(/);
      assert.match(authSource, /resetPassword\s*\(/);
    });
  });

  /* =========================================================================
     2. PRODUCT CATALOG & ADMIN PRODUCT CRUD
     ========================================================================= */
  describe('2. Product Catalog & Admin CRUD', () => {
    test('GET /api/products - Returns paginated products list', async () => {
      const res = await client.get('/api/products?page=1&limit=4');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.length, 4);
      assert.ok(res.body.pagination.total > 0);
    });

    test('GET /api/products?cat=laptop-gaming - Filters products by category', async () => {
      const res = await client.get('/api/products?cat=laptop-gaming');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      res.body.data.forEach(item => {
        assert.equal(item.category, 'laptop-gaming');
      });
    });

    test('GET /api/products?q=ROG - Searches products by keyword', async () => {
      const res = await client.get('/api/products?q=ROG');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.length > 0);
      const hasRog = res.body.data.some(p => p.name.includes('ROG') || p.sku.includes('ROG'));
      assert.ok(hasRog);
    });

    test('GET /api/products/:id - Returns details for single product', async () => {
      const res = await client.get('/api/products/LAP-ASUS-G16');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.product.sku, 'LAP-ASUS-G16');
      assert.ok(Array.isArray(res.body.relatedProducts));
    });

    let createdProductId = null;
    const testSku = 'TEST-PC-' + Date.now();

    test('POST /api/admin/products - Customer CANNOT create products (403 Forbidden)', async () => {
      const res = await customerA.post('/api/admin/products', {
        sku: testSku,
        name: 'Illegal Product Creation',
        brand: 'Hacker',
        category: 'pc-gaming',
        price: 10000000,
        stock: 5
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    test('POST /api/admin/products - Admin creates a new product successfully', async () => {
      const res = await adminClient.post('/api/admin/products', {
        sku: testSku,
        name: 'PC Gaming Test Pro i5 14400 / RTX 4060',
        brand: 'TechGear',
        category: 'pc-gaming',
        price: 19990000,
        originalPrice: 22500000,
        stock: 10,
        image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7',
        description: 'Cấu hình test tự động',
        specs: { 'CPU': 'Core i5 14400', 'RAM': '16GB DDR5' }
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.productId);
      createdProductId = res.body.productId;
    });

    test('PUT /api/admin/products/:id - Admin updates existing product', async () => {
      assert.ok(createdProductId);
      const res = await adminClient.put(`/api/admin/products/${createdProductId}`, {
        price: 18990000,
        stock: 15,
        description: 'Mô tả cập nhật mới nhất'
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      const checkRes = await adminClient.get(`/api/products/${createdProductId}`);
      assert.equal(checkRes.body.product.price, 18990000);
      assert.equal(checkRes.body.product.stock, 15);
    });

    test('DELETE /api/admin/products/:id - Admin deletes product', async () => {
      assert.ok(createdProductId);
      const res = await adminClient.delete(`/api/admin/products/${createdProductId}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      const checkRes = await client.get(`/api/products/${createdProductId}`);
      assert.equal(checkRes.status, 404);
    });
  });

  /* =========================================================================
     3. ORDER CREATION, STOCK DEDUCTION, PRIVACY & CANCELLATION
     ========================================================================= */
  describe('3. Order Creation & Stock Management', () => {
    let createdOrderCode = null;
    let targetProduct = null;
    let initialStock = 0;

    test('POST /api/orders - Creates order, calculates price on server, and deducts inventory', async () => {
      const prodRes = await adminClient.get('/api/products/LAP-DELL-INSP14');
      assert.equal(prodRes.status, 200);
      targetProduct = prodRes.body.product;
      initialStock = targetProduct.stock;
      assert.ok(initialStock >= 2);

      const orderRes = await customerA.post('/api/orders', {
        customerName: 'Nguyen Van An',
        customerPhone: '0912345678',
        customerEmail: 'khachhang@gmail.com',
        shippingAddress: '123 Cau Giay, Ha Noi',
        orderNote: 'Giao gio hanh chinh',
        paymentMethod: 'COD',
        items: [
          {
            productId: targetProduct.id,
            quantity: 2,
            price: 1000 // Attempted tampering!
          }
        ]
      });

      assert.equal(orderRes.status, 201);
      assert.equal(orderRes.body.success, true);
      createdOrderCode = orderRes.body.order.orderCode;

      // Verify server recalculated total using legitimate DB price
      const expectedTotal = targetProduct.price * 2;
      assert.equal(orderRes.body.order.total, expectedTotal);

      // Verify inventory was deducted in DB
      const checkProdRes = await adminClient.get(`/api/products/${targetProduct.id}`);
      assert.equal(checkProdRes.body.product.stock, initialStock - 2);
    });

    test('Guest order is persisted, requires both lookup credentials, and restores stock on cancellation', async () => {
      const guest = helper.client();
      const [productBefore] = await db.query('SELECT id, price, stock FROM products WHERE id = ?', [targetProduct.id]);
      const res = await guest.post('/api/orders', {
        customerName: 'Guest Order Test',
        customerPhone: '0901234567',
        customerEmail: `guest_${Date.now()}@example.com`,
        shippingAddress: 'Guest test address',
        paymentMethod: 'VNPAY',
        items: [{ productId: productBefore.id, quantity: 1 }]
      });

      assert.equal(res.status, 201);
      assert.ok(res.body.guestLookupToken);
      const orderCode = res.body.order.orderCode;
      const [savedOrder] = await db.query('SELECT id, user_id FROM orders WHERE order_code = ?', [orderCode]);
      assert.ok(savedOrder);
      assert.equal(savedOrder.user_id, null);
      const savedItems = await db.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [savedOrder.id]);
      assert.equal(savedItems.length, 1);
      assert.equal(Number(savedItems[0].quantity), 1);

      const unauthenticatedPayment = await guest.post('/api/payments/sandbox-checkout', {
        orderCode,
        scenario: 'success'
      });
      assert.equal(unauthenticatedPayment.status, 403);
      const failedPayment = await guest.post('/api/payments/sandbox-checkout', {
        orderCode,
        scenario: 'failed',
        guestLookupToken: res.body.guestLookupToken
      });
      assert.equal(failedPayment.status, 200);
      assert.equal(failedPayment.body.status, 'failed');
      const [pendingOrder] = await db.query('SELECT payment_status FROM orders WHERE id = ?', [savedOrder.id]);
      assert.equal(pendingOrder.payment_status, 'pending');
      const failedTransactions = await db.query("SELECT id FROM payments WHERE order_id = ? AND status = 'failed'", [savedOrder.id]);
      assert.equal(failedTransactions.length, 1);

      const token = encodeURIComponent(res.body.guestLookupToken);
      const code = encodeURIComponent(orderCode);
      const incompleteLookup = await guest.get(`/api/orders?token=${token}`);
      assert.equal(incompleteLookup.status, 401);
      const listLookup = await guest.get(`/api/orders?orderCode=${code}&token=${token}`);
      assert.equal(listLookup.status, 200);
      assert.ok(listLookup.body.orders.some(order => order.order_code === orderCode));
      const detailLookup = await guest.get(`/api/orders/${code}?token=${token}`);
      assert.equal(detailLookup.status, 200);
      assert.equal(detailLookup.body.order.order_code, orderCode);

      const cancelRes = await guest.post(`/api/orders/${code}/cancel?token=${token}`);
      assert.equal(cancelRes.status, 200);
      const [productAfter] = await db.query('SELECT stock FROM products WHERE id = ?', [productBefore.id]);
      assert.equal(Number(productAfter.stock), Number(productBefore.stock));
    });

    test('Failed order item insert rolls back order, items, and stock changes', async () => {
      const triggerName = 'codex_fail_order_item_insert';
      await db.query(`DROP TRIGGER IF EXISTS ${triggerName}`);
      await db.query(`CREATE TRIGGER ${triggerName} BEFORE INSERT ON order_items FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced order item failure'`);
      const [before] = await db.query(`
        SELECT
          (SELECT COUNT(*) FROM orders) AS orders,
          (SELECT COUNT(*) FROM order_items) AS items,
          (SELECT COUNT(*) FROM inventory_transactions) AS inventory_transactions,
          (SELECT stock FROM products WHERE id = ?) AS stock
      `, [targetProduct.id]);

      try {
        const res = await customerA.post('/api/orders', {
          customerName: 'Rollback Test',
          customerPhone: '0901234567',
          customerEmail: 'rollback@example.com',
          shippingAddress: 'Rollback test address',
          items: [{ productId: targetProduct.id, quantity: 1 }]
        });
        assert.equal(res.status, 500);
        assert.equal(res.body.success, false);
      } finally {
        await db.query(`DROP TRIGGER IF EXISTS ${triggerName}`);
      }

      const [after] = await db.query(`
        SELECT
          (SELECT COUNT(*) FROM orders) AS orders,
          (SELECT COUNT(*) FROM order_items) AS items,
          (SELECT COUNT(*) FROM inventory_transactions) AS inventory_transactions,
          (SELECT stock FROM products WHERE id = ?) AS stock
      `, [targetProduct.id]);
      assert.equal(Number(after.orders), Number(before.orders));
      assert.equal(Number(after.items), Number(before.items));
      assert.equal(Number(after.inventory_transactions), Number(before.inventory_transactions));
      assert.equal(Number(after.stock), Number(before.stock));
    });

    test('Database transaction failure returns an error and creates no guest order', async () => {
      const email = `codex_db_offline_${Date.now()}@example.com`;
      const originalTransaction = db.transaction;
      db.transaction = async () => {
        const error = new Error('database unavailable');
        error.code = 'ECONNREFUSED';
        throw error;
      };
      let res;
      try {
        res = await helper.client().post('/api/orders', {
          customerName: 'Database Failure Test',
          customerPhone: '0901234567',
          customerEmail: email,
          shippingAddress: 'Database failure test address',
          items: [{ productId: targetProduct.id, quantity: 1 }]
        });
      } finally {
        db.transaction = originalTransaction;
      }

      assert.equal(res.status, 500);
      assert.equal(res.body.success, false);
      const [savedOrder] = await db.query('SELECT COUNT(*) AS count FROM orders WHERE customer_email = ?', [email]);
      assert.equal(Number(savedOrder.count), 0);
    });

    test('POST /api/orders - Rejects order when requested quantity exceeds available stock', async () => {
      const res = await customerA.post('/api/orders', {
        customerName: 'Nguyen Van An',
        customerPhone: '0912345678',
        customerEmail: 'khachhang@gmail.com',
        shippingAddress: '123 Cau Giay',
        paymentMethod: 'COD',
        items: [
          {
            productId: targetProduct.id,
            quantity: 99999
          }
        ]
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /không đủ/i);
    });

    test('GET /api/orders/:id - Customer A CANNOT view Customer B order (Privacy Guard 403)', async () => {
      const res = await customerA.get('/api/orders/ORD-8823');
      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /không có quyền/i);
    });

    test('GET /api/orders/:id - Customer B CAN view their own order (200 OK)', async () => {
      const res = await customerB.get('/api/orders/ORD-8823');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.order.order_code, 'ORD-8823');
    });

    test('GET /api/orders/:id - Admin CAN view any order (200 OK)', async () => {
      const res = await adminClient.get(`/api/orders/${createdOrderCode}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.order.order_code, createdOrderCode);
    });

    test('POST /api/orders/:id/cancel - Cancelling order restocks inventory exactly once', async () => {
      assert.ok(createdOrderCode);

      // Cancel order
      const cancelRes = await customerA.post(`/api/orders/${createdOrderCode}/cancel`);
      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.body.success, true);

      // Verify stock was restored to initialStock
      const restoredProdRes = await adminClient.get(`/api/products/${targetProduct.id}`);
      assert.equal(restoredProdRes.body.product.stock, initialStock);

      // Try cancelling again: Should reject because status is already 'da_huy'
      const repeatCancel = await customerA.post(`/api/orders/${createdOrderCode}/cancel`);
      assert.equal(repeatCancel.status, 400);
      assert.equal(repeatCancel.body.success, false);

      // Verify stock was NOT added twice
      const finalProdRes = await adminClient.get(`/api/products/${targetProduct.id}`);
      assert.equal(finalProdRes.body.product.stock, initialStock);
    });
  });

  /* =========================================================================
     4. VNPAY PAYMENT GATEWAY & SIGNATURE VERIFICATION
     ========================================================================= */
  describe('4. VNPAY Payments & Signature Security', () => {
    let testOrderCode = null;
    let testOrderTotal = 0;

    test('POST /api/orders - Create pending order with VNPAY payment method', async () => {
      const prodRes = await client.get('/api/products?limit=1');
      const product = prodRes.body.data[0];

      const res = await customerA.post('/api/orders', {
        customerName: 'Nguyen Van An',
        customerPhone: '0912345678',
        customerEmail: 'khachhang@gmail.com',
        shippingAddress: '123 Cau Giay',
        paymentMethod: 'VNPAY',
        items: [
          {
            productId: product.id,
            quantity: 1
          }
        ]
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.order.paymentMethod, 'VNPAY');
      assert.ok(res.body.paymentUrl.includes('vnp_SecureHash='));
      testOrderCode = res.body.order.orderCode;
      testOrderTotal = res.body.order.total;
    });

    test('Sandbox payment requires order ownership and records a failed attempt without marking paid', async () => {
      const denied = await client.post('/api/payments/sandbox-checkout', {
        orderCode: testOrderCode,
        scenario: 'success'
      });
      assert.equal(denied.status, 403);

      const failed = await customerA.post('/api/payments/sandbox-checkout', {
        orderCode: testOrderCode,
        scenario: 'failed'
      });
      assert.equal(failed.status, 200);
      assert.equal(failed.body.status, 'failed');
      const [order] = await db.query('SELECT payment_status FROM orders WHERE order_code = ?', [testOrderCode]);
      assert.equal(order.payment_status, 'pending');
      const failedRows = await db.query("SELECT id FROM payments WHERE order_id = (SELECT id FROM orders WHERE order_code = ?) AND status = 'failed'", [testOrderCode]);
      assert.equal(failedRows.length, 1);
    });

    test('Sandbox payment endpoint is disabled in production mode', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      let response;
      try {
        response = await customerA.post('/api/payments/sandbox-checkout', {
          orderCode: testOrderCode,
          scenario: 'success'
        });
      } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
      }
      assert.equal(response.status, 404);
      const [order] = await db.query('SELECT payment_status FROM orders WHERE order_code = ?', [testOrderCode]);
      assert.equal(order.payment_status, 'pending');
    });

    test('GET /api/payments/vnpay-return - Reject tampered query params with forged signature (400)', async () => {
      const fakeParams = new URLSearchParams({
        vnp_Amount: (testOrderTotal * 100).toString(),
        vnp_BankCode: 'NCB',
        vnp_OrderInfo: `Thanh toan don hang ${testOrderCode}`,
        vnp_ResponseCode: '00',
        vnp_TmnCode: 'DEMO2026',
        vnp_TransactionNo: '99999999',
        vnp_TxnRef: testOrderCode,
        vnp_SecureHash: 'fake_forged_hash_value_123456789abcdef'
      });

      const res = await client.get(`/api/payments/vnpay-return?${fakeParams.toString()}`);
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /chữ ký/i);
    });

    test('GET /api/payments/vnpay-return - Legitimate signed return marks order as paid', async () => {
      const rawParams = {
        vnp_Amount: (testOrderTotal * 100).toString(),
        vnp_BankCode: 'NCB',
        vnp_Command: 'pay',
        vnp_CreateDate: '20261028200000',
        vnp_CurrCode: 'VND',
        vnp_OrderInfo: `Thanh toan don hang ${testOrderCode}`,
        vnp_PayDate: '20261028200500',
        vnp_ResponseCode: '00',
        vnp_TmnCode: vnpayConfig.tmnCode,
        vnp_TransactionNo: 'VNP' + Date.now(),
        vnp_TxnRef: testOrderCode
      };

      const sortedKeys = Object.keys(rawParams).sort();
      const signData = sortedKeys.map(k => `${encodeURIComponent(k)}=${encodeURIComponent(rawParams[k]).replace(/%20/g, '+')}`).join('&');
      const hmac = crypto.createHmac('sha512', vnpayConfig.hashSecret);
      rawParams.vnp_SecureHash = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

      const query = new URLSearchParams(rawParams);
      const res = await client.get(`/api/payments/vnpay-return?${query.toString()}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.verified.isSuccess, true);

      // Verify order status in DB
      const checkOrderRes = await customerA.get(`/api/orders/${testOrderCode}`);
      assert.equal(checkOrderRes.body.order.payment_status, 'paid');
    });

    test('GET /api/payments/vnpay-return - Repeated callback is idempotent', async () => {
      const rawParams = {
        vnp_Amount: (testOrderTotal * 100).toString(),
        vnp_BankCode: 'NCB',
        vnp_Command: 'pay',
        vnp_CreateDate: '20261028200000',
        vnp_CurrCode: 'VND',
        vnp_OrderInfo: `Thanh toan don hang ${testOrderCode}`,
        vnp_PayDate: '20261028200500',
        vnp_ResponseCode: '00',
        vnp_TmnCode: vnpayConfig.tmnCode,
        vnp_TransactionNo: 'VNP' + Date.now(),
        vnp_TxnRef: testOrderCode
      };

      const sortedKeys = Object.keys(rawParams).sort();
      const signData = sortedKeys.map(k => `${encodeURIComponent(k)}=${encodeURIComponent(rawParams[k]).replace(/%20/g, '+')}`).join('&');
      const hmac = crypto.createHmac('sha512', vnpayConfig.hashSecret);
      rawParams.vnp_SecureHash = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

      const query = new URLSearchParams(rawParams);
      const res = await client.get(`/api/payments/vnpay-return?${query.toString()}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });
  });

  /* =========================================================================
     5. CHECKOUT, ADMIN VISIBILITY & LEGACY DATA SYNC
     ========================================================================= */
  describe('5. Checkout, Admin Visibility & Legacy Data Sync', () => {
    test('New registered customer appears in Admin and checkout order is persisted with user_id', async () => {
      const timestamp = Date.now();
      const email = `codex_checkout_${timestamp}@example.com`;
      const username = `codex_checkout_${timestamp}`;
      const customer = helper.client();

      const registerRes = await customer.post('/api/auth/register', {
        fullName: 'Codex Checkout Test',
        email,
        username,
        password: 'password123',
        phone: '0901234567',
        address: 'Test address, Ha Noi'
      });
      assert.equal(registerRes.status, 201);
      assert.equal(registerRes.body.user.role, 'customer');
      assert.equal(registerRes.body.user.status, 'active');

      const adminUsersRes = await adminClient.get(`/api/admin/users?q=${encodeURIComponent(email)}`);
      assert.equal(adminUsersRes.status, 200);
      const adminUser = adminUsersRes.body.data.find(user => user.email === email);
      assert.ok(adminUser, 'new account should be returned by the Admin users API');
      assert.equal(adminUser.role, 'customer');
      assert.equal(adminUser.status, 'active');

      const loginRes = await customer.post('/api/auth/login', {
        identifier: email,
        password: 'password123'
      });
      assert.equal(loginRes.status, 200);
      const profileRes = await customer.get('/api/auth/me');
      assert.equal(profileRes.status, 200);
      assert.equal(profileRes.body.user.email, email);
      assert.equal(profileRes.body.user.address, 'Test address, Ha Noi');

      const profileUpdateRes = await customer.put('/api/auth/profile', {
        fullName: 'Codex Updated Checkout Test',
        phone: '0907654321',
        address: 'Updated test address, Da Nang'
      });
      assert.equal(profileUpdateRes.status, 200);
      assert.equal(profileUpdateRes.body.user.address, 'Updated test address, Da Nang');
      const updatedProfileRes = await customer.get('/api/auth/me');
      assert.equal(updatedProfileRes.body.user.fullName, 'Codex Updated Checkout Test');
      assert.equal(updatedProfileRes.body.user.phone, '0907654321');
      assert.equal(updatedProfileRes.body.user.address, 'Updated test address, Da Nang');

      const [product] = await db.query('SELECT id, price, stock FROM products WHERE stock > 0 ORDER BY id LIMIT 1');
      assert.ok(product, 'test database should contain an in-stock product');
      const orderRes = await customer.post('/api/orders', {
        customerName: updatedProfileRes.body.user.fullName,
        customerPhone: updatedProfileRes.body.user.phone,
        customerEmail: updatedProfileRes.body.user.email,
        shippingAddress: updatedProfileRes.body.user.address,
        paymentMethod: 'COD',
        items: [{ productId: product.id, quantity: 1 }]
      });
      assert.equal(orderRes.status, 201);
      const orderCode = orderRes.body.order.orderCode;

      const [savedOrder] = await db.query('SELECT id, user_id FROM orders WHERE order_code = ?', [orderCode]);
      assert.ok(savedOrder);
      assert.equal(Number(savedOrder.user_id), Number(registerRes.body.user.id));
      const savedItems = await db.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [savedOrder.id]);
      assert.equal(savedItems.length, 1);
      assert.equal(Number(savedItems[0].product_id), Number(product.id));
      assert.equal(Number(savedItems[0].quantity), 1);

      const adminOrdersRes = await adminClient.get(`/api/admin/orders?q=${encodeURIComponent(orderCode)}`);
      assert.equal(adminOrdersRes.status, 200);
      assert.ok(adminOrdersRes.body.data.some(order => order.order_code === orderCode));
      const waitingOrdersRes = await adminClient.get(`/api/admin/orders?status=cho_xac_nhan&q=${encodeURIComponent(orderCode)}`);
      assert.equal(waitingOrdersRes.status, 200);
      assert.ok(waitingOrdersRes.body.data.some(order => order.order_code === orderCode));
      const cancelledOrdersRes = await adminClient.get(`/api/admin/orders?status=da_huy&q=${encodeURIComponent(orderCode)}`);
      assert.equal(cancelledOrdersRes.status, 200);
      assert.equal(cancelledOrdersRes.body.data.length, 0);
    });

    test('A locked customer cannot place an order through optional authentication', async () => {
      const timestamp = Date.now();
      const email = `codex_locked_${timestamp}@example.com`;
      const lockedCustomer = helper.client();
      const registerRes = await lockedCustomer.post('/api/auth/register', {
        fullName: 'Locked Checkout Test',
        email,
        username: `codex_locked_${timestamp}`,
        password: 'password123'
      });
      assert.equal(registerRes.status, 201);

      const lockRes = await adminClient.put(`/api/admin/users/${registerRes.body.user.id}/toggle-lock`);
      assert.equal(lockRes.status, 200);

      const lockedLogin = await lockedCustomer.post('/api/auth/login', {
        identifier: email,
        password: 'password123'
      });
      assert.equal(lockedLogin.status, 403);

      const [product] = await db.query('SELECT id FROM products WHERE stock > 0 ORDER BY id LIMIT 1');
      const orderRes = await lockedCustomer.post('/api/orders', {
        customerName: 'Locked Checkout Test',
        customerPhone: '0901234567',
        customerEmail: email,
        shippingAddress: 'Test address',
        items: [{ productId: product.id, quantity: 1 }]
      });

      assert.equal(orderRes.status, 403);
      assert.equal(orderRes.body.success, false);
      const [savedOrder] = await db.query('SELECT COUNT(*) AS count FROM orders WHERE customer_email = ?', [email]);
      assert.equal(Number(savedOrder.count), 0);

      const expiredSessionClient = helper.client();
      expiredSessionClient.setToken(jwt.sign({ id: registerRes.body.user.id, exp: Math.floor(Date.now() / 1000) - 60 }, JWT_SECRET));
      const expiredSessionRes = await expiredSessionClient.post('/api/orders', {
        customerName: 'Expired Session Test',
        customerPhone: '0901234567',
        customerEmail: `expired_${email}`,
        shippingAddress: 'Expired session test address',
        items: [{ productId: product.id, quantity: 1 }]
      });
      assert.equal(expiredSessionRes.status, 401);
    });

    test('Concurrent session restoration does not overwrite a newer login', async () => {
      let finishGetMe;
      const staleSessionUser = { id: 2, role: 'customer', email: 'old@example.com' };
      const loggedInUser = { id: 3, role: 'customer', email: 'new@example.com' };
      const context = {
        window: {
          Api: {
            getMe: () => new Promise(resolve => { finishGetMe = resolve; }),
            login: async () => loggedInUser
          }
        },
        localStorage: { setItem() {} },
        sessionStorage: { setItem() {}, removeItem() {} }
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/auth.js'), 'utf8'), context);
      const auth = context.window.auth;
      const initPromise = auth.init();
      const loginResult = await auth.login('new@example.com', 'password123');
      assert.equal(loginResult.email, loggedInUser.email);

      finishGetMe(staleSessionUser);
      await initPromise;
      assert.equal(auth.getCurrentUser().email, loggedInUser.email);
    });

    test('Checkout waits for session restore, fills only blank fields, and uses latest server order when profile is incomplete', async () => {
      let sessionRestored = false;
      let finishSessionRestore;
      const sessionPromise = new Promise(resolve => {
        finishSessionRestore = () => {
          sessionRestored = true;
          resolve();
        };
      });
      const fields = {
        'checkout-fullname': { value: 'Name entered by customer' },
        'checkout-phone': { value: '' },
        'checkout-email': { value: '' },
        'checkout-address': { value: '' }
      };
      const profile = {
        fullName: 'Server profile name',
        phone: '',
        email: 'profile@example.com',
        address: ''
      };
      const context = {
        window: {
          auth: {
            init: () => sessionPromise,
            getCurrentUser: () => {
              assert.equal(sessionRestored, true, 'checkout must wait for session restoration');
              return profile;
            }
          },
          db: { getCart: () => [{ productId: 1, quantity: 1 }] },
          Api: {
            getOrders: async params => {
              assert.equal(params.latest, 1);
              return [{
                customer_name: 'Name from previous order',
                customer_phone: '0911222333',
                customer_email: 'previous@example.com',
                shipping_address: 'Previous server address'
              }];
            }
          }
        },
        document: { getElementById: id => fields[id] || null },
        App: {},
        console
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/checkout.js'), 'utf8'), context);
      context.window.CheckoutPage.renderOrderSummary = () => {};
      context.window.CheckoutPage.bindEvents = () => {};

      const initPromise = context.window.CheckoutPage.init();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(fields['checkout-phone'].value, '', 'profile fields are not read before session restore');
      finishSessionRestore();
      await initPromise;

      assert.equal(fields['checkout-fullname'].value, 'Name entered by customer');
      assert.equal(fields['checkout-phone'].value, '0911222333');
      assert.equal(fields['checkout-email'].value, 'profile@example.com');
      assert.equal(fields['checkout-address'].value, 'Previous server address');
    });

    test('API client tries the configured same-origin backend before the alternate local port', async () => {
      const calls = [];
      const context = {
        window: { location: { protocol: 'http:', hostname: 'localhost', port: '3000' } },
        document: { querySelector: () => null },
        localStorage: { getItem: () => null },
        sessionStorage: { getItem: () => null },
        FormData: class FormData {},
        fetch: async url => {
          calls.push(url);
          if (calls.length === 1) {
            return { status: 404, ok: false, headers: { get: () => 'text/html' }, text: async () => '<html>Static server 404</html>' };
          }
          return { status: 200, ok: true, headers: { get: () => 'application/json' }, json: async () => ({ status: 'healthy' }) };
        }
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/api.js'), 'utf8'), context);

      const result = await context.window.Api.get('/api/health');

      assert.deepEqual(calls, ['/api/health', 'http://localhost:5000/api/health']);
      assert.equal(result.status, 'healthy');
    });

    test('Guest order history looks up every order with its order code and matching token', async () => {
      const guestTokens = [
        { orderCode: 'ORD-GUEST-1001', token: 'guest-token-1' },
        { orderCode: 'ORD-GUEST-1002', token: 'guest-token-2' }
      ];
      const calls = [];
      const listWrap = { innerHTML: '' };
      const appContext = { window: {}, document: { addEventListener() {} } };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/app.js'), 'utf8'), appContext);
      const app = appContext.window.App;
      app.formatDateTime = () => 'date';
      app.formatVND = value => String(value);
      app.showToast = () => {};
      const injection = '<img src=x onerror=alert(1)>';
      const context = {
        window: {
          auth: { getCurrentUser: () => null },
          Api: {
            getOrders: async params => {
              calls.push(params);
              assert.ok(params.orderCode);
              assert.ok(params.token);
              return [{ order_code: params.orderCode, customer_name: injection, customer_phone: '0901234567', customer_email: 'guest@example.com', shipping_address: injection, order_status: 'cho_xac_nhan', payment_method: 'COD', payment_status: 'pending', total: 100000, items: [{ name: injection, image: 'x" onerror="alert(1)', quantity: 1, price: 100000, subtotal: 100000 }] }];
            }
          },
          db: { getLocalOrders: () => [] }
        },
        localStorage: { getItem: key => key === 'webbanmt_guest_tokens' ? JSON.stringify(guestTokens) : null },
        document: { getElementById: id => id === 'orders-list-wrap' ? listWrap : null },
        App: app
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/orders.js'), 'utf8'), context);
      await context.window.OrdersPage.renderOrders();

      assert.deepEqual(JSON.parse(JSON.stringify(calls)), guestTokens.map(({ orderCode, token }) => ({ orderCode, token })));
      assert.match(listWrap.innerHTML, /ORD-GUEST-1001/);
      assert.match(listWrap.innerHTML, /ORD-GUEST-1002/);
      assert.equal(listWrap.innerHTML.includes(injection), false);
      assert.match(listWrap.innerHTML, /&lt;img src=x onerror=alert\(1\)&gt;/);
      assert.match(listWrap.innerHTML, /data-cancel-order=/);
      assert.doesNotMatch(listWrap.innerHTML, /onclick="OrdersPage\.cancelOrder/);
    });

    test('HTML escaping helper neutralizes markup and quote characters', () => {
      const context = { window: {}, document: { addEventListener() {} } };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/app.js'), 'utf8'), context);
      assert.equal(context.window.App.escapeHTML(`<script title="x">'&</script>`), '&lt;script title=&quot;x&quot;&gt;&#39;&amp;&lt;/script&gt;');
    });

    test('Server error responses and logs omit SQL, secrets, and query tokens', () => {
      const messages = [];
      const previousConsoleError = console.error;
      let responseStatus;
      let responseBody;
      console.error = message => messages.push(String(message));
      try {
        errorHandler(
          Object.assign(new Error('SQL failed while processing token=secret-token'), { code: 'ER_BAD_DB_ERROR', sql: 'SELECT * FROM orders WHERE guest_lookup_token = secret-token' }),
          { method: 'GET', path: '/api/orders/ORD-REDACTED', url: '/api/orders/ORD-REDACTED?token=secret-token' },
          { status(code) { responseStatus = code; return this; }, json(body) { responseBody = body; } },
          () => {}
        );
      } finally {
        console.error = previousConsoleError;
      }

      assert.equal(responseStatus, 500);
      assert.match(responseBody.message, /lỗi trên hệ thống máy chủ/i);
      assert.equal(JSON.stringify(responseBody).includes('secret-token'), false);
      assert.equal(messages.join('\n').includes('secret-token'), false);
      assert.equal(messages.join('\n').includes('SELECT'), false);
      assert.match(messages.join('\n'), /GET \/api\/orders status=500 code=ER_BAD_DB_ERROR/);
    });

    test('Local JSON export includes only cached legacy records and excludes passwords and tokens', () => {
      const data = new Map([
        ['webbanmt_users_cache', JSON.stringify([
          { id: 1, email: 'khachhang@gmail.com', username: 'user1', fullName: 'Demo Fixture', passwordHash: 'demo-secret' },
          { id: 10, email: 'legacy@example.com', username: 'legacy', fullName: 'Legacy Customer', password: 'plain-secret', address: 'Old address' }
        ])],
        ['webbanmt_orders_cache', JSON.stringify([
          { id: 'ORD-8821', customerEmail: 'demo@example.com' },
          { id: 'LOCAL-1001', customerName: 'Legacy Customer', customerPhone: '0901234567', customerEmail: 'legacy@example.com', shippingAddress: 'Old address', guestLookupToken: 'guest-secret', total: 100000, items: [{ productId: 'prod-1', name: 'Legacy item', price: 100000, quantity: 1, token: 'item-secret' }] }
        ])]
      ]);
      const context = {
        window: {},
        localStorage: {
          getItem: key => data.has(key) ? data.get(key) : null,
          setItem: (key, value) => data.set(key, value)
        }
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/storage.js'), 'utf8'), context);

      const snapshot = context.window.db.getLegacyDataSnapshot();
      const serialized = JSON.stringify(snapshot);
      assert.equal(snapshot.users.length, 1);
      assert.equal(snapshot.orders.length, 1);
      assert.equal(snapshot.users[0].email, 'legacy@example.com');
      assert.equal(snapshot.orders[0].order_code, 'LOCAL-1001');
      assert.equal(serialized.includes('plain-secret'), false);
      assert.equal(serialized.includes('demo-secret'), false);
      assert.equal(serialized.includes('guest-secret'), false);
      assert.equal(serialized.includes('item-secret'), false);
    });

    test('API failure leaves checkout cart intact and never shows success', async () => {
      const fields = {
        'checkout-fullname': { value: 'Test Customer' },
        'checkout-phone': { value: '0901234567' },
        'checkout-email': { value: 'checkout@example.com' },
        'checkout-address': { value: 'Test address' },
        'checkout-note': { value: '' },
        'btn-submit-order': { disabled: false, innerHTML: '' }
      };
      const cart = [{ productId: 1, name: 'Test product', quantity: 1 }];
      const messages = [];
      let clearCartCalls = 0;
      const context = {
        window: {
          db: {
            getCart: () => cart,
            getProductById: () => ({ stock: 5 }),
            clearCart: () => { clearCartCalls++; }
          },
          Api: { createOrder: async () => { throw new Error('Test API unavailable'); } }
        },
        document: {
          getElementById: id => fields[id] || null,
          querySelector: () => ({ value: 'COD' })
        },
        App: { showToast: (message, type) => messages.push({ message, type }) },
        console: { error() {} }
      };
      context.window.App = context.App;
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/checkout.js'), 'utf8'), context);

      context.window.CheckoutPage.handleSubmit();
      await new Promise(resolve => setImmediate(resolve));

      assert.equal(clearCartCalls, 0);
      assert.equal(cart.length, 1);
      assert.equal(context.window.CheckoutPage.isSubmitting, false);
      assert.ok(messages.some(item => item.type === 'danger' && item.message.includes('Test API unavailable')));
      assert.equal(messages.some(item => item.type === 'success'), false);
    });

    test('Admin product API failures do not expose cached fixtures or claim local saves succeeded', async () => {
      const tbody = { innerHTML: '' };
      const fields = {
        'prod-name': { value: 'Unsaved product' },
        'prod-sku': { value: 'UNSAVED-1' },
        'prod-brand': { value: 'Example' },
        'prod-category': { value: '1' },
        'prod-price': { value: '1000' },
        'prod-original-price': { value: '' },
        'prod-stock': { value: '1' },
        'prod-image': { value: '' },
        'prod-desc': { value: 'Test' }
      };
      const messages = [];
      let cachedFallbackReads = 0;
      let localSaves = 0;
      const context = {
        window: {
          Api: {
            getAdminProducts: async () => { throw new Error('Admin API unavailable'); },
            createAdminProduct: async () => { const error = new Error('Admin session expired'); error.status = 403; throw error; }
          },
          db: {
            getProducts: () => { cachedFallbackReads++; return [{ id: 1, name: 'Cached fixture product' }]; },
            saveProduct: () => { localSaves++; }
          }
        },
        document: { getElementById: id => id === 'admin-products-table-body' ? tbody : (fields[id] || null) },
        App: { showToast: (message, type) => messages.push({ message, type }) },
        createTechPlaceholder: () => 'placeholder'
      };
      context.window.App = context.App;
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/admin.js'), 'utf8'), context);

      const admin = context.window.AdminController;
      await admin.renderProductsTable();
      await admin.saveProductForm();

      assert.equal(cachedFallbackReads, 0);
      assert.equal(localSaves, 0);
      assert.doesNotMatch(tbody.innerHTML, /Cached fixture product/);
      assert.match(tbody.innerHTML, /Không tải được danh sách sản phẩm từ máy chủ/);
      assert.equal(messages.some(item => item.type === 'success'), false);
      assert.ok(messages.some(item => item.type === 'danger'));
    });

    test('Payment demo never reports local success when API fails or URL claims success without server confirmation', async () => {
      const resultContainer = { innerHTML: '' };
      const processingContainer = { innerHTML: '' };
      const messages = [];
      let localPaymentUpdates = 0;
      const context = {
        URLSearchParams,
        window: { location: { href: '', search: '' } },
        document: {
          addEventListener() {},
          getElementById: id => id === 'payment-result-content' ? resultContainer :
            (id === 'payment-processing-content' ? processingContainer : null)
        }
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/app.js'), 'utf8'), context);
      context.window.App.showToast = (message, type) => messages.push({ message, type });
      context.window.App.formatVND = amount => String(amount);
      context.window.Api = {
        simulateSandboxCheckout: async () => { throw new Error('Payment API unavailable'); },
        getOrderById: async () => ({
          order_code: 'ORD-PENDING',
          payment_method: 'VNPAY',
          payment_status: 'pending',
          order_status: 'cho_xac_nhan',
          total: 100000
        })
      };
      context.window.db = { updateOrderPayment: () => { localPaymentUpdates++; }, getOrderById: () => ({ orderCode: 'LOCAL-ORDER' }) };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/payment-demo.js'), 'utf8'), context);

      const payment = context.window.PaymentDemo;
      payment.orderId = 'ORD-PENDING';
      payment.order = { order_code: 'ORD-PENDING', total: 100000 };
      await payment.simulateResult('success');
      assert.equal(localPaymentUpdates, 0);
      assert.equal(context.window.location.href, '');
      assert.ok(messages.some(item => item.type === 'danger'));

      context.window.location.search = '?orderId=ORD-PENDING&status=success&txn=forged&amount=1';
      await payment.initResult();
      assert.doesNotMatch(resultContainer.innerHTML, /Thanh toán VNPAY Thành Công/);
      assert.match(resultContainer.innerHTML, /Thanh toán không thành công/);

      context.window.location.search = '?orderId=LOCAL-ORDER&amount=100000';
      context.window.Api.getOrderById = async () => { throw new Error('Not found on server'); };
      await payment.initProcessing();
      assert.match(processingContainer.innerHTML, /Máy chủ chưa xác minh được đơn hàng|Not found on server/);
      assert.equal(localPaymentUpdates, 0);
    });

    test('Legacy order and user imports are idempotent, do not deduct stock, and require a password reset', async () => {
      const timestamp = Date.now();
      const email = `codex_legacy_${timestamp}@example.com`;
      const username = `codex_legacy_${timestamp}`;
      const userPayload = {
        fullName: 'Legacy Browser User',
        email,
        username,
        phone: '0901111222',
        address: 'Legacy address'
      };

      const usersBefore = await adminClient.post('/api/admin/users/import-local', { users: [userPayload] });
      assert.equal(usersBefore.status, 200);
      assert.equal(usersBefore.body.imported, 1);
      const [legacyUser] = await db.query('SELECT role_id, status, password_hash FROM users WHERE email = ?', [email]);
      assert.equal(Number(legacyUser.role_id), 2);
      assert.equal(legacyUser.status, 'locked');
      assert.match(legacyUser.password_hash, /^\$2[aby]\$/);

      const usersAgain = await adminClient.post('/api/admin/users/import-local', { users: [userPayload] });
      assert.equal(usersAgain.status, 200);
      assert.equal(usersAgain.body.imported, 0);
      assert.equal(usersAgain.body.skipped, 1);

      const [product] = await db.query('SELECT id, sku, name, price, stock, image FROM products WHERE stock > 0 ORDER BY id LIMIT 1');
      const stockBefore = Number(product.stock);
      const orderCode = `LOCAL-${timestamp}`;
      const legacyOrder = {
        order_code: orderCode,
        customer_name: 'Legacy Browser User',
        customer_phone: '0901111222',
        customer_email: email,
        shipping_address: 'Legacy address',
        payment_method: 'COD',
        payment_status: 'paid',
        order_status: 'da_giao',
        subtotal: Number(product.price) * 2,
        shipping_fee: 0,
        total: Number(product.price) * 2,
        items: [{
          productId: product.id,
          sku: product.sku,
          name: product.name,
          price: Number(product.price),
          quantity: 2,
          subtotal: Number(product.price) * 2,
          image: product.image
        }]
      };

      const firstImport = await adminClient.post('/api/admin/orders/import-local', { orders: [legacyOrder] });
      assert.equal(firstImport.status, 200);
      assert.equal(firstImport.body.imported, 1);
      const [savedOrder] = await db.query('SELECT id, user_id FROM orders WHERE order_code = ?', [orderCode]);
      assert.ok(savedOrder);
      assert.equal(Number(savedOrder.user_id), Number((await db.query('SELECT id FROM users WHERE email = ?', [email]))[0].id));
      const savedItems = await db.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [savedOrder.id]);
      assert.equal(savedItems.length, 1);
      assert.equal(Number(savedItems[0].quantity), 2);

      const secondImport = await adminClient.post('/api/admin/orders/import-local', { orders: [legacyOrder] });
      assert.equal(secondImport.status, 200);
      assert.equal(secondImport.body.imported, 0);
      assert.equal(secondImport.body.skipped, 1);

      const incompleteOrderCode = `LOCAL-NOITEMS-${timestamp}`;
      const incompleteImport = await adminClient.post('/api/admin/orders/import-local', {
        orders: [{ ...legacyOrder, order_code: incompleteOrderCode, items: [] }]
      });
      assert.equal(incompleteImport.status, 200);
      assert.equal(incompleteImport.body.failed, 1);
      assert.match(incompleteImport.body.errors[0].message, /thiếu chi tiết sản phẩm/i);
      const [incompleteOrderCount] = await db.query('SELECT COUNT(*) AS count FROM orders WHERE order_code = ?', [incompleteOrderCode]);
      assert.equal(Number(incompleteOrderCount.count), 0);

      const [productAfter] = await db.query('SELECT stock FROM products WHERE id = ?', [product.id]);
      assert.equal(Number(productAfter.stock), stockBefore, 'historical import must not deduct product stock');
      const itemCount = await db.query('SELECT COUNT(*) AS count FROM order_items WHERE order_id = ?', [savedOrder.id]);
      assert.equal(Number(itemCount[0].count), 1, 'reimport must not duplicate order items');
    });
  });

  /* =========================================================================
     6. AI COMPUTER CHATBOT ASSISTANT
     ========================================================================= */
  describe('6. AI Computer Chatbot Assistant', () => {
    test('POST /api/chat - Rejects empty message and recommends real computer products by budget/category/comparison', async () => {
      const emptyRes = await client.post('/api/chat', { message: '   ' });
      assert.equal(emptyRes.status, 400);
      assert.equal(emptyRes.body.success, false);

      const laptopRes = await client.post('/api/chat', {
        message: 'Tư vấn laptop văn phòng tầm 17 triệu'
      });
      assert.equal(laptopRes.status, 200);
      assert.equal(laptopRes.body.success, true);
      assert.ok(laptopRes.body.reply.length > 0);
      assert.ok(Array.isArray(laptopRes.body.recommendations));
      assert.ok(laptopRes.body.recommendations.length > 0);
      assert.ok(laptopRes.body.recommendations.every(p => p.category.startsWith('laptop-')));

      const compareRes = await client.post('/api/chat', {
        message: 'So sánh Intel i9-14900K và AMD Ryzen 7 7800X3D'
      });
      assert.equal(compareRes.status, 200);
      assert.match(compareRes.body.reply, /7800X3D/);
      assert.match(compareRes.body.reply, /14900K/);

      const detailRes = await client.post('/api/chat', {
        message: 'Sản phẩm này có phù hợp chơi game không?',
        productId: 'prod-01'
      });
      assert.equal(detailRes.status, 200);
      assert.match(detailRes.body.reply, /ROG Strix|ASUS/i);
      assert.equal(detailRes.body.recommendations.length, 1);

      const mainRes = await client.post('/api/chat', {
        message: 'Tư vấn mainboard tầm 4 triệu'
      });
      assert.equal(mainRes.status, 200);
      assert.ok(mainRes.body.recommendations.some(p => p.category === 'mainboard'));
    });

    test('Category navbar includes separate Mouse and Keyboard quick links and API filters them accurately', async () => {
      const componentsCss = fs.readFileSync(require.resolve('../../frontend/css/components.css'), 'utf8');
      assert.match(componentsCss, /\.category-nav-list[\s\S]*?flex-wrap:\s*nowrap/);
      assert.equal(/@media[^{]+\{\s*\.category-nav-list\s*\{\s*flex-wrap:\s*wrap/.test(componentsCss), false);

      for (const relPath of ['../../frontend/index.html', '../../frontend/products.html', '../../frontend/product-detail.html']) {
        const html = fs.readFileSync(require.resolve(relPath), 'utf8');
        assert.match(html, /products\.html\?cat=phu-kien(&amp;|&)q=Chu%E1%BB%99t/);
        assert.match(html, /products\.html\?cat=phu-kien(&amp;|&)q=B%C3%A0n%20Ph%C3%ADm/);
        assert.equal(html.includes('cdnjs.cloudflare.com/ajax/libs/font-awesome'), false);
        assert.equal(html.includes('fa-solid'), false);
        const navItems = html.match(/class="category-nav-item(?:\s+active)?"/g) || [];
        const navSvgs = html.match(/<svg class="category-nav-icon"/g) || [];
        assert.equal(navItems.length, 12);
        assert.equal(navSvgs.length, 12);
      }

      const miceRes = await client.get('/api/products?cat=phu-kien&q=' + encodeURIComponent('Chuột'));
      assert.equal(miceRes.status, 200);
      assert.ok(miceRes.body.data.length >= 3);
      assert.ok(miceRes.body.data.every(p => /chuột/i.test(p.name)));

      const keyboardRes = await client.get('/api/products?cat=phu-kien&q=' + encodeURIComponent('Bàn Phím'));
      assert.equal(keyboardRes.status, 200);
      assert.ok(keyboardRes.body.data.length >= 3);
      assert.ok(keyboardRes.body.data.every(p => /bàn phím/i.test(p.name)));
    });

    test('Storefront HTML pages include js/chatbot.js and chatbot formatting escapes untrusted markup', () => {
      const storefrontPages = [
        '../../frontend/index.html',
        '../../frontend/products.html',
        '../../frontend/product-detail.html',
        '../../frontend/cart.html',
        '../../frontend/checkout.html',
        '../../frontend/orders.html',
        '../../frontend/order-detail.html',
        '../../frontend/profile.html'
      ];
      for (const relPath of storefrontPages) {
        const html = fs.readFileSync(require.resolve(relPath), 'utf8');
        assert.match(html, /js\/chatbot\.js/, `${relPath} should load js/chatbot.js`);
      }

      const context = {
        window: { location: { pathname: '/index.html', search: '' } },
        document: {
          readyState: 'loading',
          addEventListener() {},
          getElementById: () => null
        },
        URLSearchParams
      };
      vm.runInNewContext(fs.readFileSync(require.resolve('../../frontend/js/chatbot.js'), 'utf8'), context);
      const formatted = context.window.TechGearChatbot.formatReplyHtml('**Tư vấn** <script>alert(1)</script>');
      assert.match(formatted, /<strong>Tư vấn<\/strong>/);
      assert.equal(formatted.includes('<script>'), false);
      assert.match(formatted, /&lt;script&gt;/);
    });

    test('Catalog includes +5 products per category (111 total) with distinct, valid product photos', () => {
      const path = require('path');
      const data = require('../../frontend/js/data');
      const seed = require('../scripts/seed');

      assert.equal(data.INITIAL_PRODUCTS.length, 111);
      assert.equal(seed.PRODUCTS.length, 111);

      const expectedCounts = {
        'laptop-van-phong': 12,
        'laptop-gaming': 12,
        'pc-gaming': 11,
        'pc-van-phong': 10,
        cpu: 10,
        mainboard: 8,
        vga: 10,
        ram: 9,
        ssd: 6,
        'man-hinh': 7,
        'phu-kien': 16
      };

      const counts = {};
      for (const p of data.INITIAL_PRODUCTS) {
        counts[p.category] = (counts[p.category] || 0) + 1;
      }
      assert.deepEqual(counts, expectedCounts);

      const mice = data.INITIAL_PRODUCTS.filter(p => p.category === 'phu-kien' && /chuột/i.test(p.name));
      const keyboards = data.INITIAL_PRODUCTS.filter(p => p.category === 'phu-kien' && /bàn phím/i.test(p.name));
      assert.equal(mice.length, 8);
      assert.equal(keyboards.length, 8);

      const skus = new Set(data.INITIAL_PRODUCTS.map(p => p.sku));
      assert.equal(skus.size, 111);

      const imageHashes = new Set();
      const projectRoot = path.resolve(__dirname, '..', '..', 'frontend');
      for (const p of data.INITIAL_PRODUCTS) {
        const expectedRel = `/assets/images/products/${p.sku.toLowerCase()}.jpg`;
        assert.equal(p.image, expectedRel);
        const imgPath = path.join(projectRoot, expectedRel.replace(/^\//, ''));
        assert.equal(fs.existsSync(imgPath), true, `Missing product photo ${imgPath}`);
        const buf = fs.readFileSync(imgPath);
        assert.ok(buf.length >= 4000, `Photo too small: ${p.sku}`);
        assert.equal(buf[0], 0xFF, `Invalid JPEG header for ${p.sku}`);
        assert.equal(buf[1], 0xD8, `Invalid JPEG header for ${p.sku}`);
        imageHashes.add(crypto.createHash('sha256').update(buf).digest('hex'));
      }
      assert.equal(imageHashes.size, 111);
    });
  });

  /* =========================================================================
     ADMIN REVENUE STATISTICS & EXCEL EXPORT
     ========================================================================= */
  describe('Admin Revenue Statistics & Excel Export', () => {
    test('GET /api/admin/statistics/revenue - Blocks non-admin users (403)', async () => {
      const res = await customerA.get('/api/admin/statistics/revenue?type=month&from=2026-01-01&to=2026-12-31');
      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    test('GET /api/admin/statistics/revenue - Returns 400 for invalid type, date, or from > to', async () => {
      const badType = await adminClient.get('/api/admin/statistics/revenue?type=day&from=2026-01-01&to=2026-12-31');
      assert.equal(badType.status, 400);
      assert.equal(badType.body.success, false);

      const badDate = await adminClient.get('/api/admin/statistics/revenue?type=month&from=2026-02-30&to=2026-12-31');
      assert.equal(badDate.status, 400);
      assert.equal(badDate.body.success, false);

      const reversed = await adminClient.get('/api/admin/statistics/revenue?type=month&from=2026-12-31&to=2026-01-01');
      assert.equal(reversed.status, 400);
      assert.equal(reversed.body.success, false);
    });

    test('GET /api/admin/statistics/revenue & /export - Matches SQL totals, zero-fills empty periods, and exports valid .xlsx', async () => {
      const ts = Date.now();
      const testCodes = [
        `STAT-COD-${ts}`,
        `STAT-CASH-${ts}`,
        `STAT-VNPAY-${ts}`,
        `STAT-BANK-${ts}`,
        `STAT-CANCEL-${ts}`,
        `STAT-PENDING-${ts}`
      ];

      // Use a clean future test year (2031) so totals are deterministic and isolated from seeded 2026 orders
      const sampleOrders = [
        // Eligible Cash (COD delivered) in Jan 2031 (Q1, ISO W03)
        { code: testCodes[0], method: 'COD', payStatus: 'paid', orderStatus: 'da_giao', total: 10000000, createdAt: '2031-01-15 10:00:00' },
        // Eligible Cash (CASH paid at store) in Jan 2031 (Q1, ISO W03)
        { code: testCodes[1], method: 'CASH', payStatus: 'paid', orderStatus: 'dang_xu_ly', total: 5000000, createdAt: '2031-01-16 14:30:00' },
        // Eligible Transfer (VNPAY paid) in Mar 2031 (Q1, ISO W10)
        { code: testCodes[2], method: 'VNPAY', payStatus: 'paid', orderStatus: 'dang_giao', total: 20000000, createdAt: '2031-03-05 09:15:00' },
        // Eligible Transfer (BANK_TRANSFER paid) in Jul 2031 (Q3, ISO W29)
        { code: testCodes[3], method: 'BANK_TRANSFER', payStatus: 'paid', orderStatus: 'da_giao', total: 15000000, createdAt: '2031-07-18 16:45:00' },
        // Excluded: Cancelled VNPAY order
        { code: testCodes[4], method: 'VNPAY', payStatus: 'paid', orderStatus: 'da_huy', total: 99000000, createdAt: '2031-02-10 11:00:00' },
        // Excluded: Pending unpaid COD order
        { code: testCodes[5], method: 'COD', payStatus: 'pending', orderStatus: 'cho_xac_nhan', total: 88000000, createdAt: '2031-04-10 11:00:00' }
      ];

      try {
        for (const o of sampleOrders) {
          await db.query(
            `INSERT INTO orders (order_code, customer_name, customer_phone, customer_email, shipping_address, payment_method, payment_status, order_status, subtotal, shipping_fee, total, created_at)
             VALUES (?, 'Stats Tester', '0901234567', 'stats@example.com', 'Ha Noi', ?, ?, ?, ?, 0, ?, ?)`,
            [o.code, o.method, o.payStatus, o.orderStatus, o.total, o.total, o.createdAt]
          );
        }

        // Direct SQL ground truth for 2031
        const [sqlTruth] = await db.query(`
          SELECT
            COUNT(*) AS total_orders,
            COALESCE(SUM(total), 0) AS total_revenue,
            COALESCE(SUM(CASE WHEN payment_method IN ('COD', 'CASH') THEN total ELSE 0 END), 0) AS cash_revenue,
            COALESCE(SUM(CASE WHEN payment_method IN ('VNPAY', 'BANK_TRANSFER') THEN total ELSE 0 END), 0) AS transfer_revenue
          FROM orders
          WHERE created_at >= '2031-01-01' AND created_at < DATE_ADD('2031-12-31', INTERVAL 1 DAY)
            AND order_status != 'da_huy'
            AND (payment_status = 'paid' OR order_status = 'da_giao')
        `);

        // 1. Month view (12 months, missing months zero-filled)
        const monthRes = await adminClient.get('/api/admin/statistics/revenue?type=month&from=2031-01-01&to=2031-12-31');
        assert.equal(monthRes.status, 200);
        assert.equal(monthRes.body.success, true);
        const monthData = monthRes.body.data;
        assert.equal(monthData.periods.length, 12);
        assert.equal(monthData.summary.totalOrders, Number(sqlTruth.total_orders));
        assert.equal(monthData.summary.totalRevenue, Number(sqlTruth.total_revenue));
        assert.equal(monthData.summary.cashRevenue, Number(sqlTruth.cash_revenue));
        assert.equal(monthData.summary.transferRevenue, Number(sqlTruth.transfer_revenue));
        assert.equal(monthData.summary.totalRevenue, 50000000);
        assert.equal(monthData.summary.cashRevenue, 15000000);
        assert.equal(monthData.summary.transferRevenue, 35000000);
        assert.equal(monthData.summary.cashPercent, 30);
        assert.equal(monthData.summary.transferPercent, 70);

        const feb = monthData.periods.find(p => p.key === '2031-02');
        assert.ok(feb);
        assert.equal(feb.orderCount, 0);
        assert.equal(feb.totalRevenue, 0);

        // 2. Quarter view (Q1..Q4)
        const quarterRes = await adminClient.get('/api/admin/statistics/revenue?type=quarter&from=2031-01-01&to=2031-12-31');
        assert.equal(quarterRes.status, 200);
        assert.equal(quarterRes.body.data.periods.length, 4);
        assert.equal(quarterRes.body.data.periods[0].key, '2031-Q1');
        assert.equal(quarterRes.body.data.periods[0].totalRevenue, 35000000);
        assert.equal(quarterRes.body.data.periods[1].totalRevenue, 0);
        assert.equal(quarterRes.body.data.periods[2].totalRevenue, 15000000);
        assert.equal(quarterRes.body.data.periods[3].totalRevenue, 0);

        // 3. ISO Week view (Jan 2031)
        const weekRes = await adminClient.get('/api/admin/statistics/revenue?type=week&from=2031-01-01&to=2031-01-31');
        assert.equal(weekRes.status, 200);
        assert.equal(weekRes.body.data.summary.totalRevenue, 15000000);
        assert.equal(weekRes.body.data.summary.cashRevenue, 15000000);
        assert.ok(weekRes.body.data.periods.length >= 5);

        // 4. Year view (2030..2031)
        const yearRes = await adminClient.get('/api/admin/statistics/revenue?type=year&from=2030-01-01&to=2031-12-31');
        assert.equal(yearRes.status, 200);
        assert.equal(yearRes.body.data.periods.length, 2);
        assert.equal(yearRes.body.data.periods[0].key, '2030');
        assert.equal(yearRes.body.data.periods[0].totalRevenue, 0);
        assert.equal(yearRes.body.data.periods[1].key, '2031');
        assert.equal(yearRes.body.data.periods[1].totalRevenue, 50000000);

        // 5. Excel (.xlsx) export
        const exportResp = await fetch(
          `${helper.baseUrl}/api/admin/statistics/revenue/export?type=month&from=2031-01-01&to=2031-12-31`,
          { headers: { Cookie: adminClient.cookies } }
        );
        assert.equal(exportResp.status, 200);
        assert.match(
          exportResp.headers.get('content-type') || '',
          /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/
        );
        const buf = Buffer.from(await exportResp.arrayBuffer());
        assert.ok(buf.length > 2000, 'Excel workbook should not be empty');
        // XLSX is a ZIP archive starting with 'PK' (0x50, 0x4B)
        assert.equal(buf[0], 0x50);
        assert.equal(buf[1], 0x4B);
      } finally {
        await db.query('DELETE FROM orders WHERE order_code IN (?, ?, ?, ?, ?, ?)', testCodes);
      }
    });

    test('POST /api/chat - Smart NLU handles mouse vs keyboard, direct price/stock Q&A, cheapest/sale, dynamic comparison, and multi-turn history', async () => {
      // 1. Mouse query should only recommend mice (not keyboards) within budget
      const mouseRes = await client.post('/api/chat', {
        message: 'Tư vấn chuột gaming dưới 1tr5'
      });
      assert.equal(mouseRes.status, 200);
      assert.equal(mouseRes.body.success, true);
      assert.ok(mouseRes.body.recommendations.length > 0);
      mouseRes.body.recommendations.forEach(p => {
        assert.equal(p.category, 'phu-kien');
        assert.match(p.name, /chuột/i);
      });

      // 2. Direct price/stock question about a specific product
      const priceRes = await client.post('/api/chat', {
        message: 'MacBook Air M2 giá bao nhiêu và còn hàng không?'
      });
      assert.equal(priceRes.status, 200);
      assert.match(priceRes.body.reply, /MacBook Air.*M2/i);
      assert.match(priceRes.body.reply, /₫/);

      // 3. Cheapest laptop query
      const cheapRes = await client.post('/api/chat', {
        message: 'Laptop văn phòng nào rẻ nhất bên bạn?'
      });
      assert.equal(cheapRes.status, 200);
      assert.ok(cheapRes.body.recommendations.length > 0);
      assert.equal(cheapRes.body.recommendations[0].category, 'laptop-van-phong');

      // 4. Multi-turn conversation memory: follow up with "So sánh con số 1 và số 2"
      const followUpRes = await client.post('/api/chat', {
        message: 'So sánh con số 1 và số 2',
        history: [
          { role: 'user', content: 'Laptop văn phòng nào rẻ nhất bên bạn?' },
          { role: 'assistant', content: cheapRes.body.reply }
        ]
      });
      assert.equal(followUpRes.status, 200);
      assert.match(followUpRes.body.reply, /So sánh/i);
      assert.equal(followUpRes.body.recommendations.length, 2);
    });

    test('PUT /api/admin/products/bulk-discount - Applies percent, fixed, and clear discounts atomically with validation & RBAC', async () => {
      // Non-admin blocked
      const forbidden = await customerA.put('/api/admin/products/bulk-discount', {
        scope: 'selected',
        productIds: [1],
        discountType: 'percent',
        discountValue: 10
      });
      assert.equal(forbidden.status, 403);

      // Invalid percent rejected
      const badPct = await adminClient.put('/api/admin/products/bulk-discount', {
        scope: 'selected',
        productIds: [1],
        discountType: 'percent',
        discountValue: 95
      });
      assert.equal(badPct.status, 400);

      // Create 2 temporary products to test bulk discount cleanly
      const ts = Date.now();
      const p1Res = await adminClient.post('/api/admin/products', {
        sku: `BULK-1-${ts}`,
        name: 'Bulk Discount Test Product 1',
        brand: 'TechGear',
        category: 'ram',
        price: 2000000,
        stock: 10
      });
      const p2Res = await adminClient.post('/api/admin/products', {
        sku: `BULK-2-${ts}`,
        name: 'Bulk Discount Test Product 2',
        brand: 'TechGear',
        category: 'ram',
        price: 4000000,
        stock: 10
      });
      assert.equal(p1Res.status, 201);
      assert.equal(p2Res.status, 201);
      const ids = [p1Res.body.productId, p2Res.body.productId];

      try {
        // 1. Apply 20% discount to both
        const pctRes = await adminClient.put('/api/admin/products/bulk-discount', {
          scope: 'selected',
          productIds: ids,
          discountType: 'percent',
          discountValue: 20
        });
        assert.equal(pctRes.status, 200);
        assert.equal(pctRes.body.updatedCount, 2);

        const [afterPct1] = await db.query('SELECT price, original_price, discount_percent FROM products WHERE id = ?', [ids[0]]);
        const [afterPct2] = await db.query('SELECT price, original_price, discount_percent FROM products WHERE id = ?', [ids[1]]);
        assert.equal(Number(afterPct1.price), 1600000);
        assert.equal(Number(afterPct1.original_price), 2000000);
        assert.equal(Number(afterPct1.discount_percent), 20);
        assert.equal(Number(afterPct2.price), 3200000);
        assert.equal(Number(afterPct2.original_price), 4000000);

        // 2. Apply fixed 500,000 VND discount (should calculate from original_price, not double-discount!)
        const fixedRes = await adminClient.put('/api/admin/products/bulk-discount', {
          scope: 'selected',
          productIds: ids,
          discountType: 'fixed',
          discountValue: 500000
        });
        assert.equal(fixedRes.status, 200);
        const [afterFix1] = await db.query('SELECT price, original_price FROM products WHERE id = ?', [ids[0]]);
        assert.equal(Number(afterFix1.price), 1500000);
        assert.equal(Number(afterFix1.original_price), 2000000);

        // 3. Clear discount (restore original price)
        const clearRes = await adminClient.put('/api/admin/products/bulk-discount', {
          scope: 'selected',
          productIds: ids,
          discountType: 'clear'
        });
        assert.equal(clearRes.status, 200);
        const [afterClear1] = await db.query('SELECT price, original_price, discount_percent FROM products WHERE id = ?', [ids[0]]);
        assert.equal(Number(afterClear1.price), 2000000);
        assert.equal(afterClear1.original_price, null);
        assert.equal(Number(afterClear1.discount_percent), 0);
      } finally {
        await adminClient.delete(`/api/admin/products/${ids[0]}`);
        await adminClient.delete(`/api/admin/products/${ids[1]}`);
      }
    });

    test('Stock status visibility & server-side check-stock protect exact inventory when > 10', async () => {
      const { getStockStatus } = require('../server/controllers/productController');
      assert.deepEqual(getStockStatus(25), { label: 'Còn hàng', level: 'in_stock', showExactQuantity: false });
      assert.deepEqual(getStockStatus(10), { label: 'Sắp hết hàng (còn 10 chiếc)', level: 'low_stock', showExactQuantity: true });
      assert.deepEqual(getStockStatus(3), { label: 'Sắp hết hàng (còn 3 chiếc)', level: 'low_stock', showExactQuantity: true });
      assert.deepEqual(getStockStatus(0), { label: 'Hết hàng', level: 'out_of_stock', showExactQuantity: false });

      const ts = Date.now();
      const createOne = async (suffix, stock) => {
        const res = await adminClient.post('/api/admin/products', {
          sku: `STK-${suffix}-${ts}`,
          name: `Stock Visibility ${suffix}`,
          brand: 'TechGear',
          category: 'ram',
          price: 1500000,
          stock
        });
        assert.equal(res.status, 201);
        return res.body.productId;
      };

      const idHigh = await createOne('HIGH', 25);
      const idLow = await createOne('LOW', 4);
      const idZero = await createOne('ZERO', 0);

      try {
        // 1. Public customer view: stock > 10 MUST hide exact stock number
        const pubHigh = await customerA.get(`/api/products/${idHigh}`);
        assert.equal(pubHigh.status, 200);
        assert.equal(pubHigh.body.product.stock, undefined);
        assert.equal(pubHigh.body.product.availableQuantity, null);
        assert.equal(pubHigh.body.product.inStock, true);
        assert.deepEqual(pubHigh.body.product.stockStatus, {
          label: 'Còn hàng',
          level: 'in_stock',
          showExactQuantity: false
        });

        // Admin still sees exact stock
        const admHigh = await adminClient.get(`/api/products/${idHigh}`);
        assert.equal(admHigh.body.product.stock, 25);

        // 2. Public view: stock 1..10 shows exact quantity & low_stock level
        const pubLow = await customerA.get(`/api/products/${idLow}`);
        assert.equal(pubLow.body.product.stock, 4);
        assert.deepEqual(pubLow.body.product.stockStatus, {
          label: 'Sắp hết hàng (còn 4 chiếc)',
          level: 'low_stock',
          showExactQuantity: true
        });

        // 3. Public view: stock 0 shows out_of_stock
        const pubZero = await customerA.get(`/api/products/${idZero}`);
        assert.equal(pubZero.body.product.stock, 0);
        assert.equal(pubZero.body.product.inStock, false);
        assert.deepEqual(pubZero.body.product.stockStatus, {
          label: 'Hết hàng',
          level: 'out_of_stock',
          showExactQuantity: false
        });

        // 4. Server-side check-stock endpoint validates against real DB stock
        const okHigh = await customerA.post(`/api/products/${idHigh}/check-stock`, { quantity: 15 });
        assert.equal(okHigh.status, 200);
        assert.equal(okHigh.body.available, true);
        assert.equal(okHigh.body.availableQuantity, null);

        const overHigh = await customerA.post(`/api/products/${idHigh}/check-stock`, { quantity: 30 });
        assert.equal(overHigh.status, 400);
        assert.equal(overHigh.body.available, false);
        assert.equal(overHigh.body.availableQuantity, null);

        const overLow = await customerA.post(`/api/products/${idLow}/check-stock`, { quantity: 5 });
        assert.equal(overLow.status, 400);
        assert.equal(overLow.body.availableQuantity, 4);

        const overZero = await customerA.post(`/api/products/${idZero}/check-stock`, { quantity: 1 });
        assert.equal(overZero.status, 400);
        assert.equal(overZero.body.availableQuantity, 0);
      } finally {
        await adminClient.delete(`/api/admin/products/${idHigh}`);
        await adminClient.delete(`/api/admin/products/${idLow}`);
        await adminClient.delete(`/api/admin/products/${idZero}`);
      }
    });

    test('Admin sidebar exposes product clusters right under Product Management and API filters by cluster accurately', async () => {
      const adminPages = [
        '../../frontend/admin/index.html',
        '../../frontend/admin/products.html',
        '../../frontend/admin/orders.html',
        '../../frontend/admin/users.html',
        '../../frontend/admin/reports.html'
      ];

      for (const relPath of adminPages) {
        const html = fs.readFileSync(require.resolve(relPath), 'utf8');
        assert.match(html, /id="admin-sidebar-product-clusters"/, `${relPath} should render sidebar product clusters`);
        assert.match(html, /data-cluster-filter="laptop"/);
        assert.match(html, /data-cluster-filter="pc"/);
        assert.match(html, /data-cluster-filter="linh-kien"/);
        assert.match(html, /data-cluster-filter="luu-tru"/);
        assert.match(html, /data-cluster-filter="ngoai-vi"/);
      }

      const laptopClusterRes = await adminClient.get('/api/admin/products?cat=laptop-gaming,laptop-van-phong');
      assert.equal(laptopClusterRes.status, 200);
      assert.equal(laptopClusterRes.body.success, true);
      assert.ok(laptopClusterRes.body.data.length >= 20);
      assert.ok(laptopClusterRes.body.data.every(p => p.category === 'laptop-gaming' || p.category === 'laptop-van-phong'));

      const partsClusterRes = await adminClient.get('/api/admin/products?cat=cpu,mainboard,vga');
      assert.equal(partsClusterRes.status, 200);
      assert.ok(partsClusterRes.body.data.length >= 20);
      assert.ok(partsClusterRes.body.data.every(p => ['cpu', 'mainboard', 'vga'].includes(p.category)));

      const storageClusterRes = await adminClient.get('/api/admin/products?cat=ram,ssd');
      assert.equal(storageClusterRes.status, 200);
      assert.ok(storageClusterRes.body.data.length >= 10);
      assert.ok(storageClusterRes.body.data.every(p => ['ram', 'ssd'].includes(p.category)));
    });
  });
});
