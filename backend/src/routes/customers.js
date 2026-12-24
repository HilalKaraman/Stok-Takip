const express = require('express');
const db = require('../db');
const { assertOwnBranch } = require('../auth');
const { searchCustomers, getCustomer } = require('../customers');
const v = require('../validate');

const router = express.Router();

const customerFields = v.z.object({
  name: v.requiredText('Müşteri adı', 150),
  phone: v.optionalText,
  address: v.optionalText,
  note: v.optionalText,
});
const vehicleFields = v.z.object({
  model: v.requiredText('Traktör modeli', 150),
  plate: v.optionalText,
  serialNo: v.optionalText,
});
const paymentFields = v.z.object({
  branchId: v.id,
  amount: v.price.refine((amount) => amount > 0, 'Tutar sıfırdan büyük olmalı'),
  method: v.z.enum(['nakit', 'kart', 'havale']),
  note: v.optionalText,
});

const searchQuery = v.z.object({ search: v.z.string().max(100).default('') });

const customerValues = (c) => [c.name, c.phone, c.address, c.note];

router.get('/', async (req, res) => {
  res.json(await searchCustomers(v.parse(searchQuery, req.query).search));
});

router.post('/', async (req, res) => {
  res.status(201).json(await db.queryOne(
    'INSERT INTO customers (name, phone, address, note) VALUES ($1, $2, $3, $4) RETURNING id',
    customerValues(v.parse(customerFields, req.body))));
});

router.get('/:id', async (req, res) => {
  res.json(await getCustomer(v.parse(v.id, req.params.id)));
});

router.put('/:id', async (req, res) => {
  const customerId = v.parse(v.id, req.params.id);
  await db.query('UPDATE customers SET name = $1, phone = $2, address = $3, note = $4 WHERE id = $5',
    [...customerValues(v.parse(customerFields, req.body)), customerId]);
  res.json({ id: customerId });
});

router.post('/:id/vehicles', async (req, res) => {
  const vehicle = v.parse(vehicleFields, req.body);
  res.status(201).json(await db.queryOne(
    'INSERT INTO vehicles (customer_id, model, plate, serial_no) VALUES ($1, $2, $3, $4) RETURNING id',
    [v.parse(v.id, req.params.id), vehicle.model, vehicle.plate, vehicle.serialNo]));
});

router.post('/:id/payments', async (req, res) => {
  const payment = v.parse(paymentFields, req.body);
  assertOwnBranch(req.user, payment.branchId);
  await db.query(
    'INSERT INTO payments (customer_id, branch_id, user_id, amount, method, note) VALUES ($1, $2, $3, $4, $5, $6)',
    [v.parse(v.id, req.params.id), payment.branchId, req.user.id, payment.amount, payment.method, payment.note]);
  res.status(201).end();
});

module.exports = router;
