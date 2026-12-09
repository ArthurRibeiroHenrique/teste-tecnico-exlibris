// Diferencial: fila de reserva para livros sem exemplar disponível.
const { Router } = require('express');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate, idParams, id } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { notFound, conflict, unprocessable, forbidden } = require('../lib/errors');

const router = Router();
router.use(authenticate);

const RESERVATION_SELECT = `
  SELECT r.id, r.book_id AS "bookId", r.reader_id AS "readerId", r.status,
         r.created_at AS "createdAt", b.title AS "bookTitle", b.authors AS "bookAuthors",
         u.name AS "readerName",
         CASE WHEN r.status = 'WAITING' THEN
           (SELECT COUNT(*)::int FROM reservations r2
             WHERE r2.book_id = r.book_id AND r2.status = 'WAITING'
               AND (r2.created_at, r2.id) <= (r.created_at, r.id))
         END AS position
    FROM reservations r
    JOIN books b ON b.id = r.book_id
    JOIN users u ON u.id = r.reader_id`;

const createSchema = z.object({ bookId: id });
const listQuery = z.object({ bookId: id.optional() });

// Leitor entra na fila de um livro
router.post('/', authorize(ROLES.READER), validate({ body: createSchema }), async (req, res) => {
  const { bookId } = req.valid.body;
  const book = await pool.query('SELECT id FROM books WHERE id = $1', [bookId]);
  if (!book.rowCount) throw notFound('Livro não encontrado');

  const available = await pool.query(
    `SELECT COUNT(*)::int AS n FROM copies c
      WHERE c.book_id = $1 AND c.active
        AND NOT EXISTS (SELECT 1 FROM loans l WHERE l.copy_id = c.id AND l.returned_at IS NULL)`,
    [bookId]
  );
  const waiting = await pool.query(
    "SELECT COUNT(*)::int AS n FROM reservations WHERE book_id = $1 AND status = 'WAITING'",
    [bookId]
  );
  if (available.rows[0].n > waiting.rows[0].n) {
    throw unprocessable(
      'Há exemplar disponível: retire o livro diretamente no balcão',
      'COPY_AVAILABLE'
    );
  }
  const hasBook = await pool.query(
    `SELECT 1 FROM loans l JOIN copies c ON c.id = l.copy_id
      WHERE l.reader_id = $1 AND c.book_id = $2 AND l.returned_at IS NULL`,
    [req.user.id, bookId]
  );
  if (hasBook.rowCount) throw unprocessable('Você já está com um exemplar deste livro', 'ALREADY_HAS_BOOK');

  const dup = await pool.query(
    "SELECT 1 FROM reservations WHERE book_id = $1 AND reader_id = $2 AND status = 'WAITING'",
    [bookId, req.user.id]
  );
  if (dup.rowCount) throw conflict('Você já está na fila deste livro', 'ALREADY_RESERVED');

  const { rows } = await pool.query(
    'INSERT INTO reservations (book_id, reader_id) VALUES ($1, $2) RETURNING id',
    [bookId, req.user.id]
  );
  const created = await pool.query(`${RESERVATION_SELECT} WHERE r.id = $1`, [rows[0].id]);
  res.status(201).json(created.rows[0]);
});

// Reservas do leitor logado
router.get('/me', authorize(ROLES.READER), async (req, res) => {
  const { rows } = await pool.query(
    `${RESERVATION_SELECT} WHERE r.reader_id = $1
      ORDER BY (r.status = 'WAITING') DESC, r.created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

// Fila de espera (bibliotecário)
router.get('/', authorize(ROLES.LIBRARIAN), validate({ query: listQuery }), async (req, res) => {
  const { bookId } = req.valid.query;
  const { rows } = await pool.query(
    `${RESERVATION_SELECT} WHERE r.status = 'WAITING' AND ($1::int IS NULL OR r.book_id = $1)
      ORDER BY b.title, r.created_at, r.id`,
    [bookId ?? null]
  );
  res.json(rows);
});

// Cancelar reserva (dono ou bibliotecário)
router.delete('/:id', validate({ params: idParams }), async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM reservations WHERE id = $1', [req.valid.params.id]);
  const reservation = rows[0];
  if (!reservation) throw notFound('Reserva não encontrada');
  if (req.user.role === ROLES.READER && reservation.reader_id !== req.user.id) {
    throw forbidden('Você só pode cancelar as suas próprias reservas');
  }
  if (reservation.status !== 'WAITING') {
    throw unprocessable('Somente reservas na fila podem ser canceladas', 'RESERVATION_NOT_WAITING');
  }
  await pool.query(
    "UPDATE reservations SET status = 'CANCELLED', updated_at = now() WHERE id = $1",
    [reservation.id]
  );
  res.status(204).end();
});

module.exports = { router };
