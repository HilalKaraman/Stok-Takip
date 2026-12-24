const config = require('./config');
const db = require('./db');
const { createApp } = require('./app');
const { prepareDatabase } = require('./seed');

async function start() {
  await prepareDatabase();
  const server = createApp().listen(config.port, () => console.log(`Sunucu ${config.port} portunda`));
  process.on('SIGTERM', () => server.close(() => db.pool.end()));
}

start().catch((error) => {
  console.error('Sunucu başlatılamadı:', error.message);
  process.exit(1);
});
