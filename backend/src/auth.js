const crypto = require('crypto');
const { promisify } = require('util');
const config = require('./config');
const db = require('./db');
const { HttpError } = require('./errors');

const scrypt = promisify(crypto.scrypt);
const COOKIE_NAME = 'stok_session';
const KEY_LENGTH = 64;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `${salt}:${key.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  const candidate = await scrypt(password, salt, KEY_LENGTH);
  return crypto.timingSafeEqual(candidate, Buffer.from(key, 'hex'));
}

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

function readToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  return cookie?.slice(COOKIE_NAME.length + 1);
}

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: config.secureCookies,
  maxAge: config.sessionLifetimeMs,
});

async function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.query('DELETE FROM sessions WHERE expires_at < now()');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
    hashToken(token),
    userId,
    new Date(Date.now() + config.sessionLifetimeMs),
  ]);
  res.cookie(COOKIE_NAME, token, cookieOptions());
}

async function endSession(req, res) {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(readToken(req) || '')]);
  res.clearCookie(COOKIE_NAME);
}

async function requireUser(req, res, next) {
  const token = readToken(req);
  const user = token && await db.queryOne(
    `SELECT u.id, u.username, u.role, u.branch_id AS "branchId"
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`,
    [hashToken(token)],
  );
  if (!user) throw new HttpError(401, 'Oturum açmanız gerekiyor');
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Bu işlem için yönetici yetkisi gerekiyor');
  next();
}

function assertOwnBranch(user, branchId) {
  if (user.role !== 'admin' && user.branchId !== branchId) {
    throw new HttpError(403, 'Yalnızca kendi şubenizin stoğunu değiştirebilirsiniz');
  }
}

module.exports = {
  hashPassword, verifyPassword, startSession, endSession, requireUser, requireAdmin, assertOwnBranch,
};
