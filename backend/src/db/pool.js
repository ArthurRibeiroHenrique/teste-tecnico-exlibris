const { Pool, types } = require('pg');
const config = require('../config');

// Colunas DATE voltam como string "YYYY-MM-DD" (evita problemas de fuso horário).
types.setTypeParser(1082, (value) => value);

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

/** Executa `fn(client)` dentro de uma transação (COMMIT ou ROLLBACK automático). */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, withTransaction };
