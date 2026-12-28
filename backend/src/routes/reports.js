const express = require('express');
const { requireAdmin } = require('../auth');
const { getSalesReport } = require('../reports/sales');
const inventory = require('../reports/inventory');
const v = require('../validate');

const router = express.Router();

const day = v.z.iso.date('Geçersiz tarih');
const salesQuery = v.z.object({ from: day, to: day, branchId: v.id.optional() })
  .refine((q) => q.from <= q.to, { message: 'Başlangıç tarihi bitişten sonra olamaz' });
const DEFAULT_DEAD_STOCK_DAYS = 90;
const reorderQuery = v.z.object({ branchId: v.id.optional() });
const deadStockQuery = v.z.object({ days: v.id.default(DEFAULT_DEAD_STOCK_DAYS) });

router.use(requireAdmin);

router.get('/overview', async (req, res) => {
  res.json(await inventory.getOverview());
});

router.get('/sales', async (req, res) => {
  res.json(await getSalesReport(v.parse(salesQuery, req.query)));
});

router.get('/reorder', async (req, res) => {
  res.json(await inventory.reorderList(v.parse(reorderQuery, req.query).branchId));
});

router.get('/dead-stock', async (req, res) => {
  res.json(await inventory.deadStock(v.parse(deadStockQuery, req.query).days));
});

module.exports = router;
