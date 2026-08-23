const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const { Op } = require('sequelize');

// GET /api/barcode/:code - Barkod veya Parça Numarası ile ürün sorgula
router.get('/:code', async (req, res, next) => {
  try {
    const { code } = req.params;

    const product = await Product.findOne({
      where: {
        [Op.or]: [
          { barcode: code },
          { part_number: code },
        ],
      },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `"${code}" barkodlu ürün bulunamadı`,
      });
    }

    // Son 10 stok hareketini de getir
    const recentMovements = await StockMovement.findAll({
      where: { product_id: product.id },
      order: [['created_at', 'DESC']],
      limit: 10,
    });

    // Düşük stok uyarısı
    const isLowStock = product.quantity <= product.min_stock;

    res.json({
      success: true,
      data: {
        product,
        isLowStock,
        recentMovements,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
