const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const sequelize = require('../config/db');
const { Op, fn, col, literal } = require('sequelize');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

// Multer yapılandırması
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const filename = `${crypto.randomUUID()}${ext}`;
    cb(null, filename);
  }
});
const upload = multer({ storage: storage });

// GET /api/products - Tüm ürünleri listele (arama & filtreleme destekli)
router.get('/', async (req, res, next) => {
  try {
    const { search, category, brand, low_stock, page = 1, limit = 10 } = req.query;
    const where = {};

    const offset = (page - 1) * limit;

    // Arama (isim, barkod veya açıklamada)
    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { barcode: { [Op.iLike]: `%${search}%` } },
        { part_number: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
        { compatible_model: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Kategori filtresi
    if (category) {
      where.category = category;
    }

    // Marka filtresi
    if (brand) {
      where.brand = { [Op.iLike]: `%${brand}%` };
    }

    // Düşük stok filtresi
    if (low_stock === 'true') {
      where[Op.and] = [literal('"quantity" <= "min_stock"')];
    }

    const { count, rows } = await Product.findAndCountAll({
      where,
      order: [['updated_at', 'DESC']],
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

// GET /api/products/stats - İstatistikler (Dashboard için)
router.get('/stats', async (req, res, next) => {
  try {

    const totalProducts = await Product.count();

    const totalStockValueResult = await Product.findOne({
      attributes: [
        [fn('SUM', literal('quantity * sale_price')), 'totalValue']
      ],
      raw: true,
    });
    const totalStockValue = totalStockValueResult ? parseFloat(totalStockValueResult.totalValue || 0) : 0;

    const lowStockProducts = await Product.findAll({
      where: literal('"quantity" <= "min_stock"'),
      order: [['quantity', 'ASC']],
    });

    const categories = await Product.findAll({
      attributes: [
        'category',
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', col('quantity')), 'total_quantity'],
      ],
      group: ['category'],
      order: [[literal('count'), 'DESC']],
    });

    res.json({
      success: true,
      data: {
        totalProducts,
        totalStockValue: totalStockValue || 0,
        lowStockCount: lowStockProducts.length,
        lowStockProducts,
        categories,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/categories - Benzersiz kategorileri listele
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await Product.findAll({
      attributes: ['category'],
      group: ['category'],
      order: [['category', 'ASC']],
    });

    res.json({
      success: true,
      data: categories.map((c) => c.category),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id - Tek ürün detayı
router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Ürün bulunamadı',
      });
    }

    res.json({
      success: true,
      data: product,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/products - Yeni ürün ekle
router.post('/', upload.single('image'), async (req, res, next) => {
  try {
    const {
      barcode, name, category, brand, compatible_model,
      description, quantity, purchase_price, sale_price,
      min_stock, location, part_number,
    } = req.body;

    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const product = await Product.create({
      barcode,
      part_number,
      name,
      category,
      brand,
      compatible_model,
      description,
      quantity: quantity || 0,
      purchase_price: purchase_price || 0,
      sale_price: sale_price || 0,
      min_stock: min_stock || 5,
      location,
      image_url: imageUrl,
    });

    res.status(201).json({
      success: true,
      message: 'Ürün başarıyla eklendi',
      data: product,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/products/:id - Ürün güncelle
router.put('/:id', upload.single('image'), async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Ürün bulunamadı',
      });
    }

    const updateData = { ...req.body };
    if (req.file) {
      updateData.image_url = `/uploads/${req.file.filename}`;
    }

    await product.update(updateData);

    res.json({
      success: true,
      message: 'Ürün başarıyla güncellendi',
      data: product,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id - Ürün sil
router.delete('/:id', async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Ürün bulunamadı',
      });
    }

    await product.destroy();

    res.json({
      success: true,
      message: 'Ürün başarıyla silindi',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
