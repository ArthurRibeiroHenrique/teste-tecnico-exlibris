// Exemplares físicos (edição e exclusão). A criação fica em POST /api/books/:id/copies.
const { Router } = require('express');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate, idParams } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { notFound, conflict, unprocessable } = require('../lib/errors');

const copySchema = z.object({
  code: z
    .string({ required_error: 'Código do exemplar é obrigatório' })
    .trim()
    .toUpperCase()
    .min(1, 'Código do exemplar é obrigatório')
    .max(30, 'Código deve ter no máximo 30 caracteres'),
  notes: z
    .string()
    .trim()
    .max(255, 'Observação deve ter no máximo 255 caracteres')
    .optional()
    .nullable()
    .transform((v) => v || null),
  active: z.boolean({ invalid_type_error: 'active deve ser verdadeiro ou falso' }).default(true),
});

const router = Router();
router.use(authenticate, authorize(ROLES.LIBRARIAN));

async function findCopy(id) {
  const { rows } = await pool.query(
    `SELECT c.id, c.book_id AS "bookId", c.code, c.notes, c.active,
            EXISTS (SELECT 1 FROM loans l WHERE l.copy_id = c.id AND l.returned_at IS NULL) AS "onLoan",
            EXISTS (SELECT 1 FROM loans l WHERE l.copy_id = c.id) AS "hasHistory"
       FROM copies c WHERE c.id = $1`,
    [id]
  );
  if (!rows[0]) throw notFound('Exemplar não encontrado');
  return rows[0];
}

router.put('/:id', validate({ params: idParams, body: copySchema }), async (req, res) => {
  const { id } = req.valid.params;
  const { code, notes, active } = req.valid.body;
  const copy = await findCopy(id);
  if (!active && copy.onLoan) {
    throw unprocessable('Exemplar emprestado não pode ser inativado antes da devolução', 'COPY_ON_LOAN');
  }
  const dup = await pool.query('SELECT 1 FROM copies WHERE code = $1 AND id <> $2', [code, id]);
  if (dup.rowCount) throw conflict('Já existe um exemplar com este código', 'COPY_CODE_IN_USE');
  const { rows } = await pool.query(
    `UPDATE copies SET code = $1, notes = $2, active = $3 WHERE id = $4
     RETURNING id, book_id AS "bookId", code, notes, active`,
    [code, notes, active, id]
  );
  res.json(rows[0]);
});

router.delete('/:id', validate({ params: idParams }), async (req, res) => {
  const copy = await findCopy(req.valid.params.id);
  if (copy.hasHistory) {
    throw conflict(
      'Exemplar possui histórico de empréstimos e não pode ser excluído. Inative-o.',
      'COPY_HAS_LOANS'
    );
  }
  await pool.query('DELETE FROM copies WHERE id = $1', [copy.id]);
  res.status(204).end();
});

module.exports = { router, copySchema };
