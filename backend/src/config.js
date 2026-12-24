const path = require('path');

const DAY_MS = 24 * 60 * 60 * 1000;

module.exports = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, '../uploads'),
  webDir: process.env.WEB_DIR || path.join(__dirname, '../public'),
  secureCookies: process.env.SECURE_COOKIES !== 'false',
  branchNames: (process.env.BRANCH_NAMES || 'Merkez,Şube 2').split(',').map((name) => name.trim()),
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD,
  sessionLifetimeMs: 30 * DAY_MS,
  pageSize: 20,
  maxBranches: 8,
  timeZone: process.env.TZ_NAME || 'Europe/Istanbul',
  maxImportBytes: 5 * 1024 * 1024,
  maxImportRows: 5000,
  maxImageBytes: 10 * 1024 * 1024,
  maxImageEdgePx: 1200,
  minPasswordLength: 8,
  loginAttemptsPer15Min: 20,
};
