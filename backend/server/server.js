const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const chatRoutes = require('./routes/chatRoutes');
const errorHandler = require('./middlewares/errorHandler');
const db = require('./config/db');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5000;

// Security Headers with relaxed CSP for inline demo scripts and Google Fonts
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      // Existing storefront/admin controls use inline onclick handlers.
      // Helmet's default script-src-attr 'none' silently blocks every one of them.
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
      connectSrc: ["'self'", 'http:', 'https:']
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS Configuration
app.use(cors({
  origin: true,
  credentials: true
}));

// Request Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser(process.env.COOKIE_SECRET || 'webbanmt_secret'));

// Rate Limiter for Authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 auth requests per windowMs
  message: { success: false, message: 'Quá nhiều yêu cầu đăng nhập/đăng ký. Vui lòng thử lại sau 15 phút.' }
});

const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  message: { success: false, message: 'Bạn gửi tin nhắn quá nhanh. Vui lòng chờ một chút rồi thử lại.' }
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatLimiter, chatRoutes);

// Health check endpoint
app.get('/api/health', async (req, res) => {
  const isDbHealthy = await db.checkHealth();
  res.json({
    status: isDbHealthy ? 'healthy' : 'unhealthy',
    database: isDbHealthy ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// Static frontend file serving (points to ../frontend from backend/server)
const backendDir = path.resolve(__dirname, '..');
const publicDir = path.resolve(backendDir, '..', 'frontend');
app.get('/vendor/chart.umd.min.js', (req, res) => {
  res.sendFile(path.join(backendDir, 'node_modules', 'chart.js', 'dist', 'chart.umd.min.js'));
});
app.use(express.static(publicDir));

// Fallback for SPA/HTML routes
app.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// 404 for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint không tồn tại.' });
});

// Central Error Handler
app.use(errorHandler);

// Start Server if invoked directly
if (require.main === module) {
  app.listen(PORT, async () => {
    console.log(`=======================================================`);
    console.log(`🚀 TechGear Backend Server đang chạy tại: http://localhost:${PORT}`);
    console.log(`📦 Database: MySQL (${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME})`);
    console.log(`💳 Cổng thanh toán: VNPAY Sandbox Active`);
    console.log(`=======================================================`);
  });
}

module.exports = app;
