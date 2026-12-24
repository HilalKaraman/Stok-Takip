const config = require('./config');
const db = require('./db');
const { hashPassword } = require('./auth');

async function seedBranches() {
  if (await db.queryOne('SELECT 1 FROM branches LIMIT 1')) return;
  for (const name of config.branchNames) {
    await db.query('INSERT INTO branches (name) VALUES ($1)', [name]);
  }
}

async function seedAdmin() {
  if (await db.queryOne("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1")) return;
  if (!config.adminPassword || config.adminPassword.length < config.minPasswordLength) {
    throw new Error(`ADMIN_PASSWORD en az ${config.minPasswordLength} karakter olmalı`);
  }
  await db.query("INSERT INTO users (username, password_hash, role) VALUES ($1, $2, 'admin')", [
    config.adminUsername,
    await hashPassword(config.adminPassword),
  ]);
}

async function prepareDatabase() {
  await db.createSchema();
  await seedBranches();
  await seedAdmin();
}

module.exports = { prepareDatabase };
