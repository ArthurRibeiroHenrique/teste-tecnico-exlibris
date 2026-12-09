// Testes HTTP que não dependem do banco: autenticação, permissões e validação de entrada.
const request = require('supertest');
const { createApp } = require('../../src/app');
const { signToken } = require('../../src/middleware/auth');
const { pool } = require('../../src/db/pool');

const app = createApp();
const librarian = signToken({ id: 1, role: 'LIBRARIAN', name: 'Bibliotecária' });
const reader = signToken({ id: 2, role: 'READER', name: 'Leitor' });

afterAll(() => pool.end());

describe('API: autenticação, permissões e validação', () => {
  test('rota protegida sem token responde 401', async () => {
    const res = await request(app).get('/api/books');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('token inválido responde 401', async () => {
    const res = await request(app).get('/api/books').set('Authorization', 'Bearer token-falso');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('login com e-mail inválido responde 400 com detalhes do campo', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nao-e-email', password: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'email', message: 'E-mail inválido' })])
    );
  });

  test('leitor não pode cadastrar livro (403)', async () => {
    const res = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${reader}`)
      .send({ isbn: '9780132350884', title: 'Clean Code', authors: 'Robert C. Martin' });
    expect(res.status).toBe(403);
  });

  test('cadastro de livro com ISBN inválido responde 400', async () => {
    const res = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${librarian}`)
      .send({ isbn: '9780132350885', title: 'Clean Code', authors: 'Robert C. Martin' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('isbn');
  });

  test('empréstimo sem exemplar informado responde 400', async () => {
    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${librarian}`)
      .send({ readerId: 2 });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Informe o exemplar/);
  });

  test('leitor não pode registrar empréstimo (403)', async () => {
    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${reader}`)
      .send({ readerId: 2, copyCode: 'EX-001-1' });
    expect(res.status).toBe(403);
  });

  test('ID não numérico responde 400', async () => {
    const res = await request(app).get('/api/books/abc').set('Authorization', `Bearer ${librarian}`);
    expect(res.status).toBe(400);
  });

  test('JSON malformado responde 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  test('rota inexistente responde 404 em JSON', async () => {
    const res = await request(app).get('/api/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
