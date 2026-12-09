// Testes extras (Issue #8): fila de reservas e exemplares, via HTTP com PostgreSQL real.
// Rodam dentro do container: docker compose exec backend npm test
// Sem DATABASE_URL/TEST_DATABASE_URL definidos, são ignorados (skip).
const request = require('supertest');
const { testDatabaseUrl, ensureDatabase } = require('../helpers/testDb');

const dbUrl = testDatabaseUrl();
const describeDb = dbUrl ? describe : describe.skip;

describeDb('Reservas e exemplares (integração com PostgreSQL)', () => {
  let pool;
  let app;
  let signToken;
  const ids = {};
  const tokens = {};

  beforeAll(async () => {
    await ensureDatabase(dbUrl);
    process.env.DATABASE_URL = dbUrl;
    jest.resetModules();
    ({ pool } = require('../../src/db/pool'));
    await require('../../src/db/migrate').migrate(pool, () => {});
    app = require('../../src/app').createApp();
    ({ signToken } = require('../../src/middleware/auth'));
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE reservations, loans, copies, books, users RESTART IDENTITY CASCADE');
    const insertUser = async (name, role) =>
      (
        await pool.query(
          `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id`,
          [name, `${name}@teste.com`, role]
        )
      ).rows[0].id;
    ids.librarian = await insertUser('bibliotecaria', 'LIBRARIAN');
    ids.ana = await insertUser('ana', 'READER');
    ids.beto = await insertUser('beto', 'READER');

    tokens.librarian = signToken({ id: ids.librarian, role: 'LIBRARIAN', name: 'bibliotecaria' });
    tokens.ana = signToken({ id: ids.ana, role: 'READER', name: 'ana' });
    tokens.beto = signToken({ id: ids.beto, role: 'READER', name: 'beto' });

    // Um livro com um único exemplar (L1-A)
    const book = await pool.query(
      `INSERT INTO books (isbn, title, authors) VALUES ('9780132350884', 'Livro 1', 'Autor') RETURNING id`
    );
    ids.book = book.rows[0].id;
    const copy = await pool.query("INSERT INTO copies (book_id, code) VALUES ($1, 'L1-A') RETURNING id", [
      ids.book,
    ]);
    ids.copy = copy.rows[0].id;
  });

  const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

  // Empresta o único exemplar para a Ana, deixando o livro sem exemplar disponível.
  const lendToAna = () =>
    request(app).post('/api/loans').set(as('librarian')).send({ readerId: ids.ana, copyCode: 'L1-A' });

  const reserve = (who) => request(app).post('/api/reservations').set(as(who)).send({ bookId: ids.book });

  // ---------- Reservas ----------

  test('reserva com exemplar disponível é recusada (422)', async () => {
    const res = await reserve('beto');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('COPY_AVAILABLE');
  });

  test('leitor entra na fila quando não há exemplar disponível (201, posição 1)', async () => {
    await lendToAna();
    const res = await reserve('beto');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ bookId: ids.book, readerId: ids.beto, status: 'WAITING', position: 1 });
  });

  test('leitor não pode entrar duas vezes na fila do mesmo livro (409)', async () => {
    await lendToAna();
    await reserve('beto');
    const res = await reserve('beto');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_RESERVED');
  });

  test('leitor que já está com o livro não pode reservá-lo (422)', async () => {
    await lendToAna();
    const res = await reserve('ana');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('ALREADY_HAS_BOOK');
  });

  test('leitor não pode cancelar a reserva de outro leitor (403)', async () => {
    await lendToAna();
    const created = await reserve('beto');
    const res = await request(app).delete(`/api/reservations/${created.body.id}`).set(as('ana'));
    expect(res.status).toBe(403);
  });

  test('dono cancela a própria reserva (204) e não pode cancelar de novo (422)', async () => {
    await lendToAna();
    const created = await reserve('beto');
    const first = await request(app).delete(`/api/reservations/${created.body.id}`).set(as('beto'));
    expect(first.status).toBe(204);

    const again = await request(app).delete(`/api/reservations/${created.body.id}`).set(as('beto'));
    expect(again.status).toBe(422);
    expect(again.body.error.code).toBe('RESERVATION_NOT_WAITING');
  });

  test('reserva de livro inexistente responde 404', async () => {
    const res = await request(app).post('/api/reservations').set(as('beto')).send({ bookId: 9999 });
    expect(res.status).toBe(404);
  });

  // ---------- Exemplares ----------

  test('cadastrar exemplar com código repetido responde 409', async () => {
    const res = await request(app)
      .post(`/api/books/${ids.book}/copies`)
      .set(as('librarian'))
      .send({ code: 'l1-a' }); // o código é convertido para maiúsculas antes de comparar
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('COPY_CODE_IN_USE');
  });

  test('exemplar emprestado não pode ser inativado (422)', async () => {
    await lendToAna();
    const res = await request(app)
      .put(`/api/copies/${ids.copy}`)
      .set(as('librarian'))
      .send({ code: 'L1-A', active: false });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('COPY_ON_LOAN');
  });

  test('exemplar com histórico de empréstimos não pode ser excluído (409)', async () => {
    await lendToAna();
    const res = await request(app).delete(`/api/copies/${ids.copy}`).set(as('librarian'));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('COPY_HAS_LOANS');
  });

  test('exemplar sem histórico pode ser excluído (204)', async () => {
    const res = await request(app).delete(`/api/copies/${ids.copy}`).set(as('librarian'));
    expect(res.status).toBe(204);
    const left = await pool.query('SELECT 1 FROM copies WHERE id = $1', [ids.copy]);
    expect(left.rowCount).toBe(0);
  });

  test('leitor não pode gerenciar exemplares (403)', async () => {
    const res = await request(app).delete(`/api/copies/${ids.copy}`).set(as('ana'));
    expect(res.status).toBe(403);
  });
});
