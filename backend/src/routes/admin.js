const express = require('express');
const config = require('../config');
const db = require('../db');
const { hashPassword, requireAdmin } = require('../auth');
const { HttpError } = require('../errors');
const { z, parse, id, requiredText, optionalText } = require('../validate');

const router = express.Router();

const password = z.string().min(config.minPasswordLength, 'Şifre çok kısa').max(200);
const role = z.enum(['admin', 'staff']);
const newUser = z.object({
  username: requiredText('Kullanıcı adı', 50),
  password,
  role: role.default('staff'),
  branchId: id,
});
const userChange = z.object({
  password: password.optional(),
  active: z.boolean().optional(),
  role: role.optional(),
  branchId: id.optional(),
});
const branchFields = z.object({ name: requiredText('Şube adı', 60), address: optionalText, phone: optionalText });
const companyFields = z.object({ name: optionalText, vatEnabled: z.boolean().default(true) });

router.get('/branches', async (req, res) => {
  res.json(await db.query('SELECT id, name, address, phone FROM branches ORDER BY id'));
});

router.post('/branches', requireAdmin, async (req, res) => {
  const { name, address, phone } = parse(branchFields, req.body);
  const { count } = await db.queryOne('SELECT count(*)::int AS count FROM branches');
  if (count >= config.maxBranches) throw new HttpError(400, `En fazla ${config.maxBranches} şube eklenebilir`);
  res.status(201).json(await db.queryOne(
    'INSERT INTO branches (name, address, phone) VALUES ($1, $2, $3) RETURNING id', [name, address, phone]));
});

router.put('/branches/:id', requireAdmin, async (req, res) => {
  const { name, address, phone } = parse(branchFields, req.body);
  await db.query('UPDATE branches SET name = $2, address = $3, phone = $4 WHERE id = $1',
    [parse(id, req.params.id), name, address, phone]);
  res.status(204).end();
});

router.get('/company', async (req, res) => {
  res.json(await db.queryOne('SELECT name, vat_enabled AS "vatEnabled" FROM company')
    ?? { name: null, vatEnabled: true });
});

router.put('/company', requireAdmin, async (req, res) => {
  const { name, vatEnabled } = parse(companyFields, req.body);
  await db.query(
    'INSERT INTO company (name, vat_enabled) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET name = $1, vat_enabled = $2',
    [name, vatEnabled]);
  res.status(204).end();
});

router.get('/users', requireAdmin, async (req, res) => {
  res.json(await db.query(
    `SELECT u.id, u.username, u.role, u.active, u.branch_id AS "branchId", b.name AS "branchName"
       FROM users u LEFT JOIN branches b ON b.id = u.branch_id ORDER BY u.id`));
});

router.post('/users', requireAdmin, async (req, res) => {
  const user = parse(newUser, req.body);
  await db.query(
    'INSERT INTO users (username, password_hash, role, branch_id) VALUES ($1, $2, $3, $4)',
    [user.username, await hashPassword(user.password), user.role, user.branchId],
  );
  res.status(201).end();
});

router.patch('/users/:id', requireAdmin, async (req, res) => {
  const userId = parse(id, req.params.id);
  const change = parse(userChange, req.body);
  if (userId === req.user.id) throw new HttpError(400, 'Kendi hesabınızı buradan değiştiremezsiniz');
  await db.query(
    `UPDATE users SET password_hash = COALESCE($2, password_hash), active = COALESCE($3, active),
            role = COALESCE($4, role), branch_id = COALESCE($5, branch_id)
      WHERE id = $1`,
    [userId, change.password ? await hashPassword(change.password) : null, change.active ?? null,
      change.role ?? null, change.branchId ?? null],
  );
  await db.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
  res.status(204).end();
});

module.exports = router;
