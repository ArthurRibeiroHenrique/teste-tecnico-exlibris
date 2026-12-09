const { Router } = require('express');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { today } = require('../lib/dates');
const loanService = require('../services/loanService');

const router = Router();
router.use(authenticate);

// Relatório de empréstimos em atraso (bibliotecário)
router.get('/overdue', authorize(ROLES.LIBRARIAN), async (_req, res) => {
  const refDate = today();
  const loans = await loanService.listLoans({ status: 'overdue' }, refDate);
  loans.sort((a, b) => b.daysLate - a.daysLate);
  res.json({
    referenceDate: refDate,
    totalLoans: loans.length,
    totalReaders: new Set(loans.map((l) => l.readerId)).size,
    totalEstimatedFineCents: loans.reduce((sum, l) => sum + l.estimatedFineCents, 0),
    loans,
  });
});

// Números para o painel do bibliotecário
router.get('/summary', authorize(ROLES.LIBRARIAN), async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT (SELECT COUNT(*)::int FROM books) AS books,
            (SELECT COUNT(*)::int FROM copies WHERE active) AS copies,
            (SELECT COUNT(*)::int FROM users WHERE role = 'READER') AS readers,
            (SELECT COUNT(*)::int FROM loans WHERE returned_at IS NULL) AS "activeLoans",
            (SELECT COUNT(*)::int FROM loans WHERE returned_at IS NULL AND due_date < $1) AS "overdueLoans",
            (SELECT COALESCE(SUM(fine_cents), 0)::int FROM loans
              WHERE fine_cents > 0 AND fine_paid_at IS NULL) AS "unpaidFineCents",
            (SELECT COUNT(*)::int FROM reservations WHERE status = 'WAITING') AS "waitingReservations"`,
    [today()]
  );
  res.json(rows[0]);
});

// Diferencial: ranking dos livros mais emprestados (todos os perfis)
const rankingQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50, 'limit máximo é 50').default(10),
});

router.get('/top-books', validate({ query: rankingQuery }), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT b.id, b.title, b.authors, b.isbn, COUNT(l.id)::int AS "loanCount"
       FROM books b
       JOIN copies c ON c.book_id = b.id
       JOIN loans l ON l.copy_id = c.id
      GROUP BY b.id
      ORDER BY "loanCount" DESC, b.title
      LIMIT $1`,
    [req.valid.query.limit]
  );
  res.json(rows.map((r, i) => ({ position: i + 1, ...r })));
});

module.exports = { router };
