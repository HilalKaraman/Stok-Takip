const express = require('express');
const path = require('path');
const config = require('./config');
const db = require('./db');
const { requireUser } = require('./auth');
const { HttpError, errorHandler } = require('./errors');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
};

function createApi() {
  const api = express.Router();
  api.get('/health', async (req, res) => {
    await db.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  api.use('/auth', require('./routes/auth'));
  api.use(requireUser);
  api.use('/uploads', express.static(config.uploadDir, { immutable: true, maxAge: '30d' }));
  api.use('/products', require('./routes/products'));
  api.use(require('./routes/stock'));
  api.use('/documents', require('./routes/documents'));
  api.use('/customers', require('./routes/customers'));
  api.use('/reports', require('./routes/reports'));
  api.use(require('./routes/purchasing'));
  api.use(require('./routes/admin'));
  api.use(() => { throw new HttpError(404, 'Bulunamadı'); });
  return api;
}

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => { res.set(SECURITY_HEADERS); next(); });
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', createApi());
  app.use(express.static(config.webDir));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(config.webDir, 'index.html')));
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
