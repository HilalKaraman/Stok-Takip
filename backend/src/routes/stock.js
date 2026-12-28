const express = require('express');
const { assertOwnBranch, requireAdmin } = require('../auth');
const stock = require('../stock');
const { listMovements } = require('../reports/movements');
const v = require('../validate');

const router = express.Router();

const common = { productId: v.id, quantity: v.quantity, note: v.optionalText };
const movement = v.z.object({ ...common, branchId: v.id, type: v.z.enum(['giris', 'cikis']) });
const transfer = v.z.object({ ...common, fromBranchId: v.id, toBranchId: v.id })
  .refine((t) => t.fromBranchId !== t.toBranchId, { message: 'Aynı şubeye transfer yapılamaz' });
const stockCount = v.z.object({ ...common, branchId: v.id, quantity: v.count });
const bulkCount = v.z.object({
  branchId: v.id,
  lines: v.z.array(v.z.object({ productId: v.id, quantity: v.count, expected: v.count }))
    .min(1, 'Sayılan ürün yok').max(1000),
});
const settings = v.z.object({
  productId: v.id, branchId: v.id, minStock: v.count, location: v.optionalText,
});
const movementQuery = v.z.object({ branchId: v.id.optional(), page: v.id.default(1) });

const receiving = v.z.object({
  branchId: v.id,
  supplierId: v.id.nullish().transform((value) => value ?? null),
  method: v.z.enum(['nakit', 'kart', 'havale', 'veresiye']).nullish(),
  note: v.optionalText,
  lines: v.z.array(v.z.object({ productId: v.id, quantity: v.quantity, unitCost: v.price }))
    .min(1, 'Ürün ekleyin').max(200),
});

// Gövdeyi doğrular, kullanıcının şubesini kontrol eder ve işlemi uygular.
const stockAction = (schema, branchField, action) => async (req, res) => {
  const input = v.parse(schema, req.body);
  assertOwnBranch(req.user, input[branchField]);
  await action({ ...input, userId: req.user.id });
  res.status(204).end();
};

router.post('/stock/move', stockAction(movement, 'branchId', stock.recordMovement));
router.post('/stock/transfer', stockAction(transfer, 'fromBranchId', stock.transferStock));
router.post('/stock/count', stockAction(stockCount, 'branchId', stock.countStock));
router.post('/stock/count-bulk', stockAction(bulkCount, 'branchId', stock.countMany));
router.get('/stock/count-sheet', async (req, res) => {
  res.json(await stock.countSheet(v.parse(v.id, req.query.branchId)));
});
router.put('/stock/settings', stockAction(settings, 'branchId', stock.saveStockSettings));

// Tedarikçi, ödeme ve alış fiyatı yöneticiye aittir: personel yalnızca adet girer.
function hidePurchasingFromStaff(req, res, next) {
  if (req.user.role === 'admin') return next();
  const lines = Array.isArray(req.body?.lines) ? req.body.lines.map((line) => ({ ...line, unitCost: 0 })) : [];
  req.body = { ...req.body, lines, supplierId: null, method: null };
  next();
}

router.post('/stock/receive', hidePurchasingFromStaff, stockAction(receiving, 'branchId', stock.receiveGoods));

router.get('/movements', requireAdmin, async (req, res) => {
  res.json(await listMovements(v.parse(movementQuery, req.query)));
});

module.exports = router;
