const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { optionalAuth } = require('../middlewares/auth');

router.get('/', optionalAuth, productController.getProducts);
router.get('/categories', productController.getCategories);
router.get('/:id', optionalAuth, productController.getProductById);
router.post('/:id/check-stock', productController.checkProductStock);

module.exports = router;
