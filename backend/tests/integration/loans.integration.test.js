// Testes de integração com PostgreSQL real (banco "<nome>_test", criado automaticamente).
// Rodam dentro do container: docker compose exec backend npm test
// Sem DATABASE_URL/TEST_DATABASE_URL definidos, são ignorados (skip).
const request = require('supertest');
const { testDatabaseUrl, ensureDatabase } = require('../helpers/testDb');

const dbUrl = testDatabaseUrl();
const describeDb = dbUrl ? describe : describe.skip;

describeDb('Empréstimos e devoluções (integração com PostgreSQL)', () => {
  let pool;
  let loans;
  let app;
  let signToken;
  const ids = {};

  const TODAY = '2026-12-10';

  beforeAll(async () => {
    await ensureDatabase(dbUrl);
    process.env.DATABASE_URL = dbUrl;
    jest.resetModules();
    ({ pool } = require('../../src/db/pool'));
    await require('../../src/db/migrate').migrate(pool, () => {});
    loans = require('../../src/services/loanService');
    app = require('../../src/app').createApp();
    ({ signToken } = require('../../src/middleware/auth'));
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE reservations, loans, copies, books, users RESTART IDENTITY CASCADE'
    );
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

    // 5 livros com 2 exemplares cada: L1-A, L1-B, L2-A, ...
    ids.books = [];
    const isbns = ['9780132350884', '9780135957059', '9780134757599', '9780201633610', '9780321125217'];
    for (let i = 1; i <= 5; i += 1) {
      const book = await pool.query(
        `INSERT INTO books (isbn, title, authors) VALUES ($1, $2, 'Autor') RETURNING id`,
        [isbns[i - 1], `Livro ${i}`]
      );
      ids.books.push(book.rows[0].id);
      await pool.query("INSERT INTO copies (book_id, code) VALUES ($1, $2), ($1, $3)", [
        book.rows[0].id,
        `L${i}-A`,
        `L${i}-B`,
      ]);
    }
  });

  const borrow = (readerId, copyCode, date = TODAY) =>
    loans.createLoan({ readerId, copyCode, librarianId: ids.librarian }, date);

  test('empréstimo define devolução para 7 dias depois', async () => {
    const loan = await borrow(ids.ana, 'L1-A');
    expect(loan).toMatchObject({ loanDate: TODAY, dueDate: '2026-12-17', status: 'ACTIVE', renewals: 0 });
  });

  test('exemplar já emprestado não pode ser emprestado de novo (409)', async () => {
    await borrow(ids.ana, 'L1-A');
    await expect(borrow(ids.beto, 'L1-A')).rejects.toMatchObject({
      status: 409,
      code: 'COPY_ALREADY_LOANED',
    });
  });

  test('leitor não pode ter mais de 3 empréstimos ativos (422)', async () => {
    await borrow(ids.ana, 'L1-A');
    await borrow(ids.ana, 'L2-A');
    await borrow(ids.ana, 'L3-A');
    await expect(borrow(ids.ana, 'L4-A')).rejects.toMatchObject({
      status: 422,
      code: 'MAX_ACTIVE_LOANS',
    });
  });

  test('leitor com empréstimo atrasado não pode pegar novos livros (422)', async () => {
    await borrow(ids.ana, 'L1-A', '2026-12-01'); // venceu em 08/12
    await expect(borrow(ids.ana, 'L2-A', TODAY)).rejects.toMatchObject({
      status: 422,
      code: 'READER_HAS_OVERDUE',
    });
  });

  test('devolução com 3 dias de atraso gera multa de R$ 3,00, que bloqueia até ser paga', async () => {
    const loan = await borrow(ids.ana, 'L1-A', '2026-12-01'); // vence 08/12
    const returned = await loans.returnLoan({ loanId: loan.id }, '2026-12-11');
    expect(returned).toMatchObject({ status: 'RETURNED', fineCents: 300, fineOpen: true, daysLate: 3 });

    await expect(borrow(ids.ana, 'L2-A', '2026-12-11')).rejects.toMatchObject({
      code: 'READER_HAS_UNPAID_FINE',
    });

    await loans.payFine({ loanId: loan.id }, '2026-12-11');
    await expect(borrow(ids.ana, 'L2-A', '2026-12-11')).resolves.toMatchObject({ status: 'ACTIVE' });
  });

  test('renovação: +7 dias, no máximo 2 vezes', async () => {
    const loan = await borrow(ids.ana, 'L1-A', TODAY);
    const first = await loans.renewLoan({ loanId: loan.id }, TODAY);
    expect(first).toMatchObject({ dueDate: '2026-12-24', renewals: 1 });
    const second = await loans.renewLoan({ loanId: loan.id }, TODAY);
    expect(second).toMatchObject({ dueDate: '2026-12-31', renewals: 2, canRenew: false });
    await expect(loans.renewLoan({ loanId: loan.id }, TODAY)).rejects.toMatchObject({
      status: 422,
      code: 'MAX_RENEWALS',
    });
  });

  test('empréstimo atrasado não pode ser renovado (422)', async () => {
    const loan = await borrow(ids.ana, 'L1-A', '2026-12-01');
    await expect(loans.renewLoan({ loanId: loan.id }, TODAY)).rejects.toMatchObject({
      status: 422,
      code: 'LOAN_OVERDUE',
    });
  });

  test('leitor só renova os próprios empréstimos (403)', async () => {
    const loan = await borrow(ids.ana, 'L1-A');
    await expect(
      loans.renewLoan({ loanId: loan.id, user: { id: ids.beto, role: 'READER' } }, TODAY)
    ).rejects.toMatchObject({ status: 403 });
  });

  test('fila de reserva: exemplar devolvido fica para quem reservou primeiro (409)', async () => {
    const a = await borrow(ids.ana, 'L1-A');
    await pool.query('UPDATE copies SET active = FALSE WHERE code = $1', ['L1-B']);
    await pool.query('INSERT INTO reservations (book_id, reader_id) VALUES ($1, $2)', [
      ids.books[0],
      ids.beto,
    ]);
    await loans.returnLoan({ loanId: a.id }, TODAY);

    const third = await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ('caio', 'caio@teste.com', 'x', 'READER') RETURNING id"
    );
    await expect(borrow(third.rows[0].id, 'L1-A')).rejects.toMatchObject({
      status: 409,
      code: 'RESERVED_FOR_ANOTHER_READER',
    });
    await expect(borrow(ids.beto, 'L1-A')).resolves.toMatchObject({ status: 'ACTIVE' });
    const res = await pool.query('SELECT status FROM reservations WHERE reader_id = $1', [ids.beto]);
    expect(res.rows[0].status).toBe('FULFILLED');
  });

  test('HTTP: POST /api/loans responde 201 e depois 409 para o mesmo exemplar', async () => {
    const token = signToken({ id: ids.librarian, role: 'LIBRARIAN', name: 'bibliotecaria' });
    const first = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ readerId: ids.ana, copyCode: 'l1-a' });
    expect(first.status).toBe(201);
    expect(first.body.copyCode).toBe('L1-A');

    const second = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ readerId: ids.beto, copyCode: 'L1-A' });
    expect(second.status).toBe(409);
    expect(second.body.error.message).toBe('Este exemplar já está emprestado');
  });

  test('HTTP: livro com ISBN duplicado responde 409 e livro inexistente 404', async () => {
    const token = signToken({ id: ids.librarian, role: 'LIBRARIAN', name: 'bibliotecaria' });
    const dup = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send({ isbn: '978-0-13-235088-4', title: 'Outro', authors: 'Alguém' });
    expect(dup.status).toBe(409);

    const missing = await request(app).get('/api/books/9999').set('Authorization', `Bearer ${token}`);
    expect(missing.status).toBe(404);
  });
});
