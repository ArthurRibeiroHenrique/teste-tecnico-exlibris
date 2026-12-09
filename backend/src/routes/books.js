// Acervo: livros e seus exemplares.
const { Router } = require('express');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate, idParams } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { notFound, conflict } = require('../lib/errors');
const { normalizeIsbn, isValidIsbn } = require('../lib/isbn');
const { today } = require('../lib/dates');
const { copySchema } = require('./copies');

const router = Router();
router.use(authenticate);

const librarianOnly = authorize(ROLES.LIBRARIAN);
const MAX_YEAR = new Date().getFullYear() + 1;

const optionalText = (max, label) =>
  z
    .string()
    .trim()
    .max(max, `${label} deve ter no máximo ${max} caracteres`)
    .optional()
    .nullable()
    .transform((v) => v || null);

const bookSchema = z.object({
  isbn: z
    .string({ required_error: 'ISBN é obrigatório' })
    .transform(normalizeIsbn)
    .refine(isValidIsbn, 'ISBN inválido: informe um ISBN-10 ou ISBN-13 com dígito verificador correto'),
  title: z
    .string({ required_error: 'Título é obrigatório' })
    .trim()
    .min(1, 'Título é obrigatório')
    .max(255, 'Título deve ter no máximo 255 caracteres'),
  authors: z
    .string({ required_error: 'Informe ao menos um autor' })
    .trim()
    .min(1, 'Informe ao menos um autor')
    .max(255, 'Autores devem ter no máximo 255 caracteres'),
  publisher: optionalText(120, 'Editora'),
  year: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : Number(v)),
    z
      .number({ invalid_type_error: 'Ano deve ser um número' })
      .int('Ano deve ser um número inteiro')
      .min(1400, 'Ano deve ser a partir de 1400')
      .max(MAX_YEAR, `Ano não pode ser maior que ${MAX_YEAR}`)
      .nullable()
  ),
});

const listQuery = z.object({
  q: z.string().trim().optional(),
  field: z.enum(['all', 'title', 'author', 'isbn'], { message: 'Campo de busca inválido' }).default('all'),
  available: z
    .enum(['true', 'false'], { message: 'available deve ser true ou false' })
    .optional()
    .transform((v) => (v === undefined ? null : v === 'true')),
  page: z.coerce.number().int().min(1, 'Página deve ser >= 1').default(1),
  pageSize: z.coerce.number().int().min(1).max(100, 'pageSize máximo é 100').default(20),
});

const BOOK_AVAILABILITY = `
  SELECT b.id, b.isbn, b.title, b.authors, b.publisher, b.year,
         COUNT(c.id) FILTER (WHERE c.active)::int AS "totalCopies",
         COUNT(c.id) FILTER (WHERE c.active AND al.id IS NULL)::int AS "availableCopies",
         (SELECT COUNT(*)::int FROM reservations r
           WHERE r.book_id = b.id AND r.status = 'WAITING') AS "waitingReservations"
    FROM books b
    LEFT JOIN copies c ON c.book_id = b.id
    LEFT JOIN loans al ON al.copy_id = c.id AND al.returned_at IS NULL`;

router.get('/', validate({ query: listQuery }), async (req, res) => {
  const { q, field, available, page, pageSize } = req.valid.query;
  const term = q ? `%${q}%` : null;
  const isbnTerm = q ? `%${normalizeIsbn(q)}%` : null;
  const conditions = {
    all: '(b.title ILIKE $1 OR b.authors ILIKE $1 OR b.isbn ILIKE $2)',
    title: 'b.title ILIKE $1',
    author: 'b.authors ILIKE $1',
    isbn: 'b.isbn ILIKE $2',
  };
  const { rows } = await pool.query(
    `WITH base AS (
       ${BOOK_AVAILABILITY}
       WHERE ($1::text IS NULL OR $2::text IS NULL OR ${conditions[field]})
       GROUP BY b.id
     )
     SELECT *, COUNT(*) OVER()::int AS total FROM base
      WHERE ($3::boolean IS NULL OR ("availableCopies" > 0) = $3)
      ORDER BY title
      LIMIT $4 OFFSET $5`,
    [term, isbnTerm, available, pageSize, (page - 1) * pageSize]
  );
  const total = rows[0]?.total ?? 0;
  res.json({
    data: rows.map(({ total: _t, ...book }) => book),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  });
});

async function findBook(id) {
  const { rows } = await pool.query(`${BOOK_AVAILABILITY} WHERE b.id = $1 GROUP BY b.id`, [id]);
  if (!rows[0]) throw notFound('Livro não encontrado');
  return rows[0];
}

router.get('/:id', validate({ params: idParams }), async (req, res) => {
  const book = await findBook(req.valid.params.id);
  const isLibrarian = req.user.role === ROLES.LIBRARIAN;
  const { rows: copies } = await pool.query(
    `SELECT c.id, c.code, c.notes, c.active,
            l.id AS "loanId", l.due_date AS "dueDate",
            l.reader_id AS "readerId", u.name AS "readerName"
       FROM copies c
       LEFT JOIN loans l ON l.copy_id = c.id AND l.returned_at IS NULL
       LEFT JOIN users u ON u.id = l.reader_id
      WHERE c.book_id = $1
      ORDER BY c.code`,
    [book.id]
  );
  const refDate = today();
  const presentCopy = (c) => {
    const status = !c.active ? 'INACTIVE' : c.loanId ? 'LOANED' : 'AVAILABLE';
    const base = { id: c.id, code: c.code, notes: c.notes, active: c.active, status, dueDate: c.dueDate };
    if (!isLibrarian) return base; // leitor não vê quem está com o exemplar
    return { ...base, loanId: c.loanId, readerId: c.readerId, readerName: c.readerName, overdue: Boolean(c.dueDate && c.dueDate < refDate) };
  };

  let myReservation = null;
  if (!isLibrarian) {
    const { rows } = await pool.query(
      `SELECT r.id, (SELECT COUNT(*)::int FROM reservations r2
                      WHERE r2.book_id = r.book_id AND r2.status = 'WAITING'
                        AND (r2.created_at, r2.id) <= (r.created_at, r.id)) AS position
         FROM reservations r
        WHERE r.book_id = $1 AND r.reader_id = $2 AND r.status = 'WAITING'`,
      [book.id, req.user.id]
    );
    myReservation = rows[0] ?? null;
  }

  res.json({ ...book, copies: copies.map(presentCopy), myReservation });
});

router.post('/', librarianOnly, validate({ body: bookSchema }), async (req, res) => {
  const b = req.valid.body;
  const dup = await pool.query('SELECT id FROM books WHERE isbn = $1', [b.isbn]);
  if (dup.rowCount) throw conflict('Já existe um livro cadastrado com este ISBN', 'ISBN_IN_USE');
  const { rows } = await pool.query(
    `INSERT INTO books (isbn, title, authors, publisher, year)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [b.isbn, b.title, b.authors, b.publisher, b.year]
  );
  res.status(201).json(await findBook(rows[0].id));
});

router.put('/:id', librarianOnly, validate({ params: idParams, body: bookSchema }), async (req, res) => {
  const { id } = req.valid.params;
  const b = req.valid.body;
  await findBook(id);
  const dup = await pool.query('SELECT 1 FROM books WHERE isbn = $1 AND id <> $2', [b.isbn, id]);
  if (dup.rowCount) throw conflict('Já existe outro livro com este ISBN', 'ISBN_IN_USE');
  await pool.query(
    `UPDATE books SET isbn = $1, title = $2, authors = $3, publisher = $4, year = $5, updated_at = now()
      WHERE id = $6`,
    [b.isbn, b.title, b.authors, b.publisher, b.year, id]
  );
  res.json(await findBook(id));
});

router.delete('/:id', librarianOnly, validate({ params: idParams }), async (req, res) => {
  const { id } = req.valid.params;
  await findBook(id);
  const used = await pool.query(
    'SELECT 1 FROM loans l JOIN copies c ON c.id = l.copy_id WHERE c.book_id = $1 LIMIT 1',
    [id]
  );
  if (used.rowCount) {
    throw conflict(
      'Livro possui histórico de empréstimos e não pode ser excluído. Inative os exemplares.',
      'BOOK_HAS_LOANS'
    );
  }
  await pool.query('DELETE FROM books WHERE id = $1', [id]);
  res.status(204).end();
});

// ---- Exemplares de um livro ----

router.get('/:id/copies', validate({ params: idParams }), async (req, res) => {
  const book = await findBook(req.valid.params.id);
  const { rows } = await pool.query(
    `SELECT c.id, c.code, c.notes, c.active,
            CASE WHEN NOT c.active THEN 'INACTIVE'
                 WHEN l.id IS NOT NULL THEN 'LOANED' ELSE 'AVAILABLE' END AS status
       FROM copies c LEFT JOIN loans l ON l.copy_id = c.id AND l.returned_at IS NULL
      WHERE c.book_id = $1 ORDER BY c.code`,
    [book.id]
  );
  res.json(rows);
});

router.post(
  '/:id/copies',
  librarianOnly,
  validate({ params: idParams, body: copySchema }),
  async (req, res) => {
    const book = await findBook(req.valid.params.id);
    const { code, notes, active } = req.valid.body;
    const dup = await pool.query('SELECT 1 FROM copies WHERE code = $1', [code]);
    if (dup.rowCount) throw conflict('Já existe um exemplar com este código', 'COPY_CODE_IN_USE');
    const { rows } = await pool.query(
      `INSERT INTO copies (book_id, code, notes, active) VALUES ($1, $2, $3, $4)
       RETURNING id, book_id AS "bookId", code, notes, active`,
      [book.id, code, notes, active]
    );
    res.status(201).json(rows[0]);
  }
);

module.exports = { router };
