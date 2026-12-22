const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const statisticsController = require('../controllers/statisticsController');
const { authenticateToken, requireAdmin } = require('../middlewares/auth');

// Apply auth and admin check to all admin routes
router.use(authenticateToken, requireAdmin);

// Dashboard metrics
router.get('/metrics', adminController.getDashboardMetrics);

// Products CRUD & Bulk Discount
router.get('/products', adminController.getAdminProducts);
router.post('/products', adminController.createProduct);
router.put('/products/bulk-discount', adminController.bulkDiscountProducts);
router.put('/products/:id', adminController.updateProduct);
router.delete('/products/:id', adminController.deleteProduct);

// Orders management
router.get('/orders', adminController.getAdminOrders);
router.put('/orders/:id/status', adminController.updateOrderStatus);
router.post('/orders/import-local', adminController.importLocalOrders);

// Users management
router.get('/users', adminController.getAdminUsers);
router.post('/users', adminController.createUser);
router.post('/users/import-local', adminController.importLocalUsers);
router.put('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);
router.put('/users/:id/toggle-lock', adminController.toggleUserLock);

// Reports & CSV export
router.get('/reports', adminController.getReports);
router.get('/reports/csv', adminController.exportCsv);

// Time-series Revenue Statistics & Excel export
router.get('/statistics/revenue', statisticsController.getRevenueStatistics);
router.get('/statistics/revenue/export', statisticsController.exportRevenueExcel);

module.exports = router;
