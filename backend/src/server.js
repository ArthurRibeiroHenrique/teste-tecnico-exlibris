// Ponto de entrada: aplica migrations, carrega seed (se banco vazio) e sobe a API.
const config = require('./config');
const { pool } = require('./db/pool');
const { migrate } = require('./db/migrate');
const { seed } = require('./db/seed');
const { createApp } = require('./app');

async function start() {
  await migrate(pool);
  if (config.seedOnStart) await seed(pool);

  const server = createApp().listen(config.port, () => {
    console.log(`[api] Biblioteca API ouvindo na porta ${config.port}`);
  });

  const shutdown = () => {
    console.log('[api] encerrando...');
    server.close(() => pool.end().finally(() => process.exit(0)));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((error) => {
  console.error('[api] falha ao iniciar:', error);
  process.exit(1);
});
