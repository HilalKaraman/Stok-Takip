const express = require('express');
const db = require('../db');
const { assertOwnBranch, requireAdmin } = require('../auth');
const { listSuppliers, getSupplier, listExpenses } = require('../purchasing');
const v = require('../validate');

const router = express.Router();

const method = v.z.enum(['nakit', 'kart', 'havale']);
const money = v.price.refine((amount) => amount > 0, 'Tutar sıfırdan büyük olmalı');
const supplierFields = v.z.object({ name: v.requiredText('Tedarikçi adı', 100), phone: v.optionalText });
const paymentFields = v.z.object({ branchId: v.id, amount: money, method, note: v.optionalText });
const expenseFields = v.z.object({
  branchId: v.id, category: v.requiredText('Gider türü', 60), amount: money, method, note: v.optionalText,
});
const expenseQuery = v.z.object({
  month: v.z.string().regex(/^\d{4}-\d{2}$/, 'Geçersiz ay'),
  branchId: v.id.optional(),
});

router.get('/suppliers', requireAdmin, async (req, res) => {
  res.json(await listSuppliers());
});

router.post('/suppliers', requireAdmin, async (req, res) => {
  const { name, phone } = v.parse(supplierFields, req.body);
  res.status(201).json(await db.queryOne(
    'INSERT INTO suppliers (name, phone) VALUES ($1, $2) RETURNING id', [name, phone]));
});

router.get('/suppliers/:id', requireAdmin, async (req, res) => {
  res.json(await getSupplier(v.parse(v.id, req.params.id)));
});

router.post('/suppliers/:id/payments', requireAdmin, async (req, res) => {
  const payment = v.parse(paymentFields, req.body);
  assertOwnBranch(req.user, payment.branchId);
  await db.query(
    `INSERT INTO supplier_payments (supplier_id, branch_id, user_id, amount, method, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [v.parse(v.id, req.params.id), payment.branchId, req.user.id, payment.amount, payment.method, payment.note]);
  res.status(201).end();
});

router.get('/expenses', requireAdmin, async (req, res) => {
  res.json(await listExpenses(v.parse(expenseQuery, req.query)));
});

router.post('/expenses', requireAdmin, async (req, res) => {
  const expense = v.parse(expenseFields, req.body);
  assertOwnBranch(req.user, expense.branchId);
  await db.query(
    'INSERT INTO expenses (branch_id, user_id, category, amount, method, note) VALUES ($1, $2, $3, $4, $5, $6)',
    [expense.branchId, req.user.id, expense.category, expense.amount, expense.method, expense.note]);
  res.status(201).end();
});

// Yanlış girilen kayıtları yalnızca yönetici silebilir.
const removeFrom = (table) => [requireAdmin, async (req, res) => {
  await db.query(`DELETE FROM ${table} WHERE id = $1`, [v.parse(v.id, req.params.id)]);
  res.status(204).end();
}];

router.delete('/expenses/:id', removeFrom('expenses'));
router.delete('/supplier-payments/:id', removeFrom('supplier_payments'));
// Yalnızca hesap kaydını siler; yanlış giren stok sayımla düzeltilir.
router.delete('/purchases/:id', removeFrom('purchases'));

module.exports = router;
