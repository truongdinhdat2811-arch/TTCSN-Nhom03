const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { optionalAuth } = require('../middlewares/auth');

// Generate signed VNPAY URL
router.post('/create-vnpay-url', optionalAuth, paymentController.createVnpayUrl);

// VNPAY Return URL (browser redirect callback)
router.get('/vnpay-return', paymentController.handleVnpayReturn);

// VNPAY IPN webhook (server-to-server)
router.get('/vnpay-ipn', paymentController.handleVnpayIpn);

// VNPAY Sandbox simulator endpoint
router.post('/sandbox-checkout', optionalAuth, paymentController.simulateSandboxPayment);

module.exports = router;
