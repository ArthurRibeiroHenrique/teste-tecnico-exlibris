// Gestão de leitores (somente bibliotecário).
const { Router } = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate, idParams } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { notFound, conflict } = require('../lib/errors');
const { today } = require('../lib/dates');
const loanService = require('../services/loanService');
const { checkCanBorrow } = require('../domain/loanRules');

const router = Router();
router.use(authenticate, authorize(ROLES.LIBRARIAN));

const READER_COLUMNS = `
  u.id, u.name, u.email, u.registration, u.created_at AS "createdAt",
  COUNT(l.id) FILTER (WHERE l.returned_at IS NULL)::int AS "activeLoans",
  COUNT(l.id) FILTER (WHERE l.returned_at IS NULL AND l.due_date < $1)::int AS "overdueLoans",
  COALESCE(SUM(l.fine_cents) FILTER (WHERE l.fine_paid_at IS NULL), 0)::int AS "unpaidFineCents"`;

function withStanding(reader) {
  const check = checkCanBorrow(reader);
  return { ...reader, canBorrow: check.ok, blockReason: check.ok ? null : check.message };
}

const readerSchema = z.object({
  name: z.string({ required_error: 'Nome é obrigatório' }).trim().min(3, 'Nome deve ter ao menos 3 caracteres').max(120),
  email: z.string({ required_error: 'E-mail é obrigatório' }).trim().toLowerCase().email('E-mail inválido'),
  registration: z
    .string()
    .trim()
    .max(30, 'Matrícula deve ter no máximo 30 caracteres')
    .optional()
    .nullable()
    .transform((v) => v || null),
});

const createSchema = readerSchema.extend({
  password: z.string({ required_error: 'Senha é obrigatória' }).min(6, 'Senha deve ter ao menos 6 caracteres'),
});

const listQuery = z.object({ q: z.string().trim().optional() });

router.get('/', validate({ query: listQuery }), async (req, res) => {
  const { q } = req.valid.query;
  const term = q ? `%${q}%` : null;
  const { rows } = await pool.query(
    `SELECT ${READER_COLUMNS}
       FROM users u LEFT JOIN loans l ON l.reader_id = u.id
      WHERE u.role = 'READER'
        AND ($2::text IS NULL OR u.name ILIKE $2 OR u.email ILIKE $2 OR u.registration ILIKE $2)
      GROUP BY u.id
      ORDER BY u.name`,
    [today(), term]
  );
  res.json(rows.map(withStanding));
});

router.get('/:id', validate({ params: idParams }), async (req, res) => {
  const refDate = today();
  const { rows } = await pool.query(
    `SELECT ${READER_COLUMNS}
       FROM users u LEFT JOIN loans l ON l.reader_id = u.id
      WHERE u.role = 'READER' AND u.id = $2
      GROUP BY u.id`,
    [refDate, req.valid.params.id]
  );
  if (!rows[0]) throw notFound('Leitor não encontrado');
  const loans = await loanService.listLoans({ readerId: rows[0].id, status: 'all' }, refDate);
  res.json({ ...withStanding(rows[0]), loans });
});

router.post('/', validate({ body: createSchema }), async (req, res) => {
  const { name, email, registration, password } = req.valid.body;
  const exists = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rowCount) throw conflict('Já existe um usuário com este e-mail', 'EMAIL_IN_USE');
  if (registration) {
    const reg = await pool.query('SELECT 1 FROM users WHERE registration = $1', [registration]);
    if (reg.rowCount) throw conflict('Já existe um leitor com esta matrícula', 'REGISTRATION_IN_USE');
  }
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, registration)
     VALUES ($1, $2, $3, 'READER', $4)
     RETURNING id, name, email, registration, role`,
    [name, email, hash, registration]
  );
  res.status(201).json(rows[0]);
});

router.put('/:id', validate({ params: idParams, body: readerSchema }), async (req, res) => {
  const { name, email, registration } = req.valid.body;
  const { id } = req.valid.params;
  const current = await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'READER'", [id]);
  if (!current.rowCount) throw notFound('Leitor não encontrado');
  const dup = await pool.query('SELECT 1 FROM users WHERE email = $1 AND id <> $2', [email, id]);
  if (dup.rowCount) throw conflict('Já existe um usuário com este e-mail', 'EMAIL_IN_USE');
  const { rows } = await pool.query(
    `UPDATE users SET name = $1, email = $2, registration = $3 WHERE id = $4
     RETURNING id, name, email, registration, role`,
    [name, email, registration, id]
  );
  res.json(rows[0]);
});

module.exports = { router };
