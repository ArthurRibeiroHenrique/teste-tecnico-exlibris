// Uso: node src/db/cli.js migrate | seed
const { pool } = require('./pool');
const { migrate } = require('./migrate');
const { seed } = require('./seed');

async function main() {
  const command = process.argv[2];
  if (command === 'migrate') await migrate(pool);
  else if (command === 'seed') await seed(pool);
  else throw new Error('Comando inválido. Use: migrate | seed');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
