const express = require('express');
const config = require('../config');
const db = require('../db');
const { requireAdmin } = require('../auth');
const { uploadImage, saveImage } = require('../images');
const products = require('../products');
const sheets = require('../sheets');
const { changePrices } = require('../pricing');
const { listMovements } = require('../reports/movements');
const v = require('../validate');

const router = express.Router();

const codeList = v.z.string().max(2000).default('')
  .transform((text) => [...new Set(text.split(/[,;\n]/).map((code) => code.trim()).filter(Boolean))]);

const productFields = v.z.object({
  barcode: v.z.string().trim().max(500).default(''),
  name: v.requiredText('Ürün adı', 255),
  partNumber: v.optionalText,
  category: v.requiredText('Kategori', 100).default('Genel'),
  brand: v.optionalText,
  compatibleModel: v.optionalText,
  description: v.optionalText,
  altCodes: codeList,
  supplierId: v.z.preprocess((value) => value || null, v.id.nullable()),
  purchasePrice: v.price.default(0),
  salePrice: v.price.default(0),
  vatRate: v.z.coerce.number().int().min(0).max(100).default(20),
  removeImage: v.z.string().optional(),
});

const listQuery = v.z.object({
  search: v.z.string().max(200).default(''),
  category: v.z.string().max(100).optional(),
  low: v.z.string().optional(),
  branchId: v.id.optional(),
  page: v.id.default(1),
});

const lookupQuery = v.z.object({ code: v.requiredText('Kod') });
const anyText = v.z.string().trim().max(100).optional().transform((value) => value || null);
const priceChange = v.z.object({
  category: anyText,
  brand: anyText,
  supplierId: v.z.preprocess((value) => value || null, v.id.nullable()),
  percent: v.z.coerce.number().min(-90).max(500).refine((n) => n !== 0, 'Yüzde sıfır olamaz'),
  field: v.z.enum(['sale', 'purchase']),
  round: v.z.boolean().default(false),
  apply: v.z.boolean().default(false),
});

const ADMIN_ONLY_FIELDS = ['purchasePrice', 'supplierId', 'supplierName'];
const isAdmin = (user) => user.role === 'admin';

function visibleTo(user, product) {
  if (isAdmin(user)) return product;
  return Object.fromEntries(Object.entries(product).filter(([key]) => !ADMIN_ONLY_FIELDS.includes(key)));
}

async function readProductForm(req) {
  const { removeImage, ...input } = v.parse(productFields, req.body);
  // Personelin göremediği alanlar kayıtta olduğu gibi korunur.
  const fields = visibleTo(req.user, input);
  const imageFile = await saveImage(req.file);
  return { ...fields, imageFile: imageFile ?? (removeImage ? null : undefined) };
}

router.get('/', async (req, res) => {
  const page = await products.listProducts(v.parse(listQuery, req.query));
  res.json({ ...page, items: page.items.map((product) => visibleTo(req.user, product)) });
});

router.get('/lookup', async (req, res) => {
  const matches = await products.findByCode(v.parse(lookupQuery, req.query).code);
  res.json(matches.map((product) => visibleTo(req.user, product)));
});

router.get('/categories', async (req, res) => {
  res.json(await products.listCategories());
});

router.get('/export', requireAdmin, async (req, res) => {
  res.attachment('urunler.csv').type('text/csv; charset=utf-8').send(await sheets.exportProducts());
});

router.post('/import', requireAdmin, sheets.uploadSheet, async (req, res) => {
  res.json(await sheets.importProducts(req.file, req.user.id));
});

router.post('/prices', requireAdmin, async (req, res) => {
  res.json(await changePrices(v.parse(priceChange, req.body)));
});

router.get('/:id', async (req, res) => {
  const productId = v.parse(v.id, req.params.id);
  const product = visibleTo(req.user, await products.getProduct(productId));
  if (!isAdmin(req.user)) return res.json(product);
  const { items } = await listMovements({ productId });
  res.json({ ...product, movements: items.slice(0, config.pageSize) });
});

router.post('/', uploadImage, async (req, res) => {
  const fields = await readProductForm(req);
  res.status(201).json({ id: await db.transaction((client) => products.insertProduct(client, fields)) });
});

router.put('/:id', uploadImage, async (req, res) => {
  const productId = v.parse(v.id, req.params.id);
  const current = await products.getProduct(productId);
  const fields = await readProductForm(req);
  await db.transaction((client) => products.updateProduct(
    client, productId, { ...fields, barcode: fields.barcode || current.barcode }));
  res.json({ id: productId });
});

// Ürün silinmez, arşivlenir: stok hareket geçmişi korunur.
router.delete('/:id', requireAdmin, async (req, res) => {
  await db.query('UPDATE products SET archived_at = now() WHERE id = $1',
    [v.parse(v.id, req.params.id)]);
  res.status(204).end();
});

module.exports = router;
