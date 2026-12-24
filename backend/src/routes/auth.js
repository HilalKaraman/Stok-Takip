const express = require('express');
const { rateLimit } = require('express-rate-limit');
const config = require('../config');
const db = require('../db');
const auth = require('../auth');
const { HttpError } = require('../errors');
const { z, parse, requiredText } = require('../validate');

const router = express.Router();

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.loginAttemptsPer15Min,
  skipSuccessfulRequests: true,
  message: { message: 'Çok fazla deneme. 15 dakika sonra tekrar deneyin.' },
});

const credentials = z.object({
  username: requiredText('Kullanıcı adı', 50),
  password: z.string().min(1).max(200),
});

const passwordChange = z.object({
  currentPassword: z.string().max(200),
  newPassword: z.string().min(config.minPasswordLength, 'Şifre çok kısa').max(200),
});

router.post('/login', loginLimit, async (req, res) => {
  const { username, password } = parse(credentials, req.body);
  const user = await db.queryOne(
    'SELECT id, password_hash FROM users WHERE username = $1 AND active', [username]);
  if (!user || !await auth.verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, 'Kullanıcı adı veya şifre hatalı');
  }
  await auth.startSession(res, user.id);
  res.status(204).end();
});

router.post('/logout', async (req, res) => {
  await auth.endSession(req, res);
  res.status(204).end();
});

router.get('/me', auth.requireUser, (req, res) => res.json(req.user));

router.put('/password', auth.requireUser, async (req, res) => {
  const { currentPassword, newPassword } = parse(passwordChange, req.body);
  const user = await db.queryOne('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!await auth.verifyPassword(currentPassword, user.password_hash)) {
    throw new HttpError(400, 'Mevcut şifre hatalı');
  }
  await db.query('UPDATE users SET password_hash = $2 WHERE id = $1',
    [req.user.id, await auth.hashPassword(newPassword)]);
  await db.query('DELETE FROM sessions WHERE user_id = $1', [req.user.id]);
  await auth.startSession(res, req.user.id);
  res.status(204).end();
});

module.exports = router;
