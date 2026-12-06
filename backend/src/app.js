const express = require('express');
const cors = require('cors');
const config = require('./config');
const { pool } = require('./db/pool');
const { errorHandler } = require('./middleware/errorHandler');
const { notFound } = require('./lib/errors');

function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') }));
  app.use(express.json({ limit: '100kb' }));

  if (process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () =>
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`)
      );
      next();
    });
  }

  // Usado pelo healthcheck do Docker
  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'up' });
    } catch {
      res.status(503).json({ status: 'error', database: 'down' });
    }
  });

  app.use('/api/auth', require('./routes/auth').router);
  app.use('/api/books', require('./routes/books').router);
  app.use('/api/copies', require('./routes/copies').router);
  app.use('/api/readers', require('./routes/readers').router);
  app.use('/api/loans', require('./routes/loans').router);
  app.use('/api/reports', require('./routes/reports').router);
  app.use('/api/reservations', require('./routes/reservations').router);
  app.use('/api/isbn', require('./routes/isbn').router);

  app.use((req, _res, next) => next(notFound(`Rota não encontrada: ${req.method} ${req.path}`, 'ROUTE_NOT_FOUND')));
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
