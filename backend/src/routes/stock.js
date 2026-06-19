const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const sequelize = require('../config/db');

// POST /api/stock/in - Stok giriş
router.post('/in', async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { product_id, barcode, quantity, note } = req.body;

    // Ürünü bul (id veya barkod ile)
    let product;
    if (product_id) {
      product = await Product.findByPk(product_id, { transaction });
    } else if (barcode) {
      product = await Product.findOne({ where: { barcode }, transaction });
    }

    if (!product) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Ürün bulunamadı',
      });
    }

    if (!quantity || quantity < 1) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Miktar en az 1 olmalıdır',
      });
    }

    // Stok hareketi oluştur
    const movement = await StockMovement.create({
      product_id: product.id,
      type: 'giris',
      quantity,
      note: note || 'Stok girişi',
    }, { transaction });

    // Ürün stok miktarını güncelle
    await product.update({
      quantity: product.quantity + quantity,
    }, { transaction });

    await transaction.commit();

    res.status(201).json({
      success: true,
      message: `${quantity} adet "${product.name}" stoğa eklendi`,
      data: {
        movement,
        product: await Product.findByPk(product.id),
      },
    });
  } catch (err) {
    await transaction.rollback();
    next(err);
  }
});

// POST /api/stock/out - Stok çıkış
router.post('/out', async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { product_id, barcode, quantity, note } = req.body;

    // Ürünü bul (id veya barkod ile)
    let product;
    if (product_id) {
      product = await Product.findByPk(product_id, { transaction });
    } else if (barcode) {
      product = await Product.findOne({ where: { barcode }, transaction });
    }

    if (!product) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Ürün bulunamadı',
      });
    }

    if (!quantity || quantity < 1) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Miktar en az 1 olmalıdır',
      });
    }

    // Yeterli stok var mı kontrol et
    if (product.quantity < quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Yetersiz stok! Mevcut: ${product.quantity}, İstenen: ${quantity}`,
      });
    }

    // Stok hareketi oluştur
    const movement = await StockMovement.create({
      product_id: product.id,
      type: 'cikis',
      quantity,
      note: note || 'Stok çıkışı',
    }, { transaction });

    // Ürün stok miktarını güncelle
    await product.update({
      quantity: product.quantity - quantity,
    }, { transaction });

    await transaction.commit();

    // Düşük stok uyarısı
    const updatedProduct = await Product.findByPk(product.id);
    const warning = updatedProduct.quantity <= updatedProduct.min_stock
      ? `⚠️ Dikkat: "${product.name}" minimum stok seviyesinin altında! (Mevcut: ${updatedProduct.quantity}, Minimum: ${updatedProduct.min_stock})`
      : null;

    res.status(201).json({
      success: true,
      message: `${quantity} adet "${product.name}" stoktan düşüldü`,
      warning,
      data: {
        movement,
        product: updatedProduct,
      },
    });
  } catch (err) {
    await transaction.rollback();
    next(err);
  }
});

// GET /api/stock/movements - Stok hareketlerini listele
router.get('/movements', async (req, res, next) => {
  try {
    const { product_id, type, page = 1, limit = 10 } = req.query;
    const where = {};
    const offset = (page - 1) * limit;

    if (product_id) where.product_id = product_id;
    if (type) where.type = type;

    const { count, rows } = await StockMovement.findAndCountAll({
      where,
      include: [
        {
          model: Product,
          as: 'product',
          attributes: ['id', 'barcode', 'name', 'category', 'quantity'],
        },
      ],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      data: rows,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page)
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
