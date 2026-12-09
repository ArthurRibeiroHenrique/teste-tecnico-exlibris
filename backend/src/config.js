// Configurações lidas de variáveis de ambiente (veja .env.example na raiz).
const config = {
  port: Number(process.env.PORT || 8080),
  databaseUrl:
    process.env.DATABASE_URL || 'postgres://biblioteca:biblioteca@localhost:5432/biblioteca',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-troque-em-producao',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  // Fuso usado para decidir "que dia é hoje" (prazos e multas são contados em dias).
  timezone: process.env.LIBRARY_TIMEZONE || 'America/Sao_Paulo',
  // Carrega dados de exemplo na primeira subida (banco vazio).
  seedOnStart: (process.env.SEED_ON_START || 'true') === 'true',
  openLibraryUrl: process.env.OPEN_LIBRARY_URL || 'https://openlibrary.org',
};

module.exports = config;
