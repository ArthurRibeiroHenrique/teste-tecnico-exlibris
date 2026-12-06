// Casos de uso de empréstimo: registrar, renovar, devolver e quitar multa.
// Tudo roda em transação, com bloqueio de linha (FOR UPDATE) para evitar
// que dois atendimentos simultâneos furem os limites.
const { pool, withTransaction } = require('../db/pool');
const rules = require('../domain/loanRules');
const { today } = require('../lib/dates');
const { notFound, conflict, unprocessable, forbidden } = require('../lib/errors');

const LOAN_SELECT = `
  SELECT l.id, l.copy_id AS "copyId", l.reader_id AS "readerId", l.librarian_id AS "librarianId",
         l.loan_date AS "loanDate", l.due_date AS "dueDate", l.returned_at AS "returnedAt",
         l.renewals, l.fine_cents AS "fineCents", l.fine_paid_at AS "finePaidAt",
         c.code AS "copyCode", b.id AS "bookId", b.title AS "bookTitle", b.isbn AS "bookIsbn",
         b.authors AS "bookAuthors", u.name AS "readerName", u.email AS "readerEmail",
         u.registration AS "readerRegistration"
    FROM loans l
    JOIN copies c ON c.id = l.copy_id
    JOIN books b ON b.id = c.book_id
    JOIN users u ON u.id = l.reader_id`;

/** Acrescenta campos calculados (status, dias de atraso, multa estimada...). */
function presentLoan(loan, refDate) {
  const returned = Boolean(loan.returnedAt);
  const daysLate = rules.daysLate(loan.dueDate, returned ? loan.returnedAt : refDate);
  return {
    ...loan,
    status: returned ? 'RETURNED' : daysLate > 0 ? 'OVERDUE' : 'ACTIVE',
    daysLate,
    // Multa só é lançada na devolução; enquanto aberto, mostramos o valor estimado.
    estimatedFineCents: returned ? loan.fineCents : daysLate * rules.FINE_PER_DAY_CENTS,
    fineOpen: loan.fineCents > 0 && !loan.finePaidAt,
    renewalsLeft: rules.MAX_RENEWALS - loan.renewals,
    canRenew: rules.checkCanRenew(loan, refDate).ok,
  };
}

async function getLoan(id, refDate = today(), db = pool) {
  const { rows } = await db.query(`${LOAN_SELECT} WHERE l.id = $1`, [id]);
  if (!rows[0]) throw notFound('Empréstimo não encontrado');
  return presentLoan(rows[0], refDate);
}

/** Situação do leitor: empréstimos ativos, atrasados e multas em aberto. */
async function readerStanding(db, readerId, refDate) {
  const { rows } = await db.query(
    `SELECT COUNT(*) FILTER (WHERE returned_at IS NULL)::int AS "activeLoans",
            COUNT(*) FILTER (WHERE returned_at IS NULL AND due_date < $2)::int AS "overdueLoans",
            COALESCE(SUM(fine_cents) FILTER (WHERE fine_paid_at IS NULL), 0)::int AS "unpaidFineCents"
       FROM loans WHERE reader_id = $1`,
    [readerId, refDate]
  );
  return rows[0];
}

/**
 * Registra um empréstimo (bibliotecário).
 * Regras: exemplar ativo e livre (409), leitor sem atraso/multa e com menos de 3 ativos (422),
 * respeita a fila de reservas do livro (409).
 */
async function createLoan({ readerId, copyId, copyCode, librarianId }, refDate = today()) {
  return withTransaction(async (client) => {
    const readerRes = await client.query(
      'SELECT id, name, role FROM users WHERE id = $1 FOR UPDATE',
      [readerId]
    );
    const reader = readerRes.rows[0];
    if (!reader) throw notFound('Leitor não encontrado');
    if (reader.role !== 'READER') {
      throw unprocessable('O usuário informado não é um leitor', 'NOT_A_READER');
    }

    const copyRes = await client.query(
      `SELECT id, book_id AS "bookId", code, active FROM copies
        WHERE ${copyId ? 'id = $1' : 'code = UPPER($1)'} FOR UPDATE`,
      [copyId ?? copyCode]
    );
    const copy = copyRes.rows[0];
    if (!copy) throw notFound('Exemplar não encontrado');
    if (!copy.active) {
      throw unprocessable('Exemplar inativo não pode ser emprestado', 'COPY_INACTIVE');
    }

    const busy = await client.query(
      'SELECT 1 FROM loans WHERE copy_id = $1 AND returned_at IS NULL',
      [copy.id]
    );
    if (busy.rowCount) throw conflict('Este exemplar já está emprestado', 'COPY_ALREADY_LOANED');

    const standing = await readerStanding(client, reader.id, refDate);
    const check = rules.checkCanBorrow(standing);
    if (!check.ok) throw unprocessable(check.message, check.code);

    const sameBook = await client.query(
      `SELECT 1 FROM loans l JOIN copies c ON c.id = l.copy_id
        WHERE l.reader_id = $1 AND l.returned_at IS NULL AND c.book_id = $2`,
      [reader.id, copy.bookId]
    );
    if (sameBook.rowCount) {
      throw unprocessable('Leitor já está com um exemplar deste livro', 'ALREADY_HAS_BOOK');
    }

    // Fila de reserva: leitores que reservaram antes têm prioridade nos exemplares livres.
    const queueRes = await client.query(
      `SELECT id, reader_id AS "readerId" FROM reservations
        WHERE book_id = $1 AND status = 'WAITING' ORDER BY created_at, id FOR UPDATE`,
      [copy.bookId]
    );
    const queue = queueRes.rows;
    if (queue.length) {
      const availableRes = await client.query(
        `SELECT COUNT(*)::int AS n FROM copies c
          WHERE c.book_id = $1 AND c.active
            AND NOT EXISTS (SELECT 1 FROM loans l WHERE l.copy_id = c.id AND l.returned_at IS NULL)`,
        [copy.bookId]
      );
      const available = availableRes.rows[0].n;
      const position = queue.findIndex((r) => r.readerId === reader.id);
      const ahead = position === -1 ? queue.length : position;
      if (ahead >= available) {
        throw conflict(
          'Este livro está reservado para outro leitor que está antes na fila de reservas',
          'RESERVED_FOR_ANOTHER_READER'
        );
      }
      if (position !== -1) {
        await client.query(
          "UPDATE reservations SET status = 'FULFILLED', updated_at = now() WHERE id = $1",
          [queue[position].id]
        );
      }
    }

    const { rows } = await client.query(
      `INSERT INTO loans (copy_id, reader_id, librarian_id, loan_date, due_date)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [copy.id, reader.id, librarianId ?? null, refDate, rules.dueDateFor(refDate)]
    );
    return getLoan(rows[0].id, refDate, client);
  });
}

async function lockLoan(client, loanId) {
  const { rows } = await client.query(
    `SELECT id, reader_id AS "readerId", due_date AS "dueDate", returned_at AS "returnedAt",
            renewals, fine_cents AS "fineCents", fine_paid_at AS "finePaidAt"
       FROM loans WHERE id = $1 FOR UPDATE`,
    [loanId]
  );
  if (!rows[0]) throw notFound('Empréstimo não encontrado');
  return rows[0];
}

/** Renova por mais 7 dias (máx. 2 vezes, só se não estiver atrasado). */
async function renewLoan({ loanId, user }, refDate = today()) {
  return withTransaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (user && user.role === 'READER' && loan.readerId !== user.id) {
      throw forbidden('Você só pode renovar os seus próprios empréstimos');
    }
    const check = rules.checkCanRenew(loan, refDate);
    if (!check.ok) throw unprocessable(check.message, check.code);
    await client.query('UPDATE loans SET due_date = $1, renewals = renewals + 1 WHERE id = $2', [
      check.newDueDate,
      loan.id,
    ]);
    return getLoan(loan.id, refDate, client);
  });
}

/** Registra a devolução e calcula a multa (R$ 1,00 por dia de atraso). */
async function returnLoan({ loanId }, refDate = today()) {
  return withTransaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (loan.returnedAt) {
      throw unprocessable('Este empréstimo já foi devolvido', 'LOAN_ALREADY_RETURNED');
    }
    const fineCents = rules.calculateFineCents(loan.dueDate, refDate);
    await client.query('UPDATE loans SET returned_at = $1, fine_cents = $2 WHERE id = $3', [
      refDate,
      fineCents,
      loan.id,
    ]);
    return getLoan(loan.id, refDate, client);
  });
}

/** Marca a multa do empréstimo como paga. */
async function payFine({ loanId }, refDate = today()) {
  return withTransaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (!loan.fineCents) throw unprocessable('Este empréstimo não possui multa', 'NO_FINE');
    if (loan.finePaidAt) throw conflict('A multa deste empréstimo já foi paga', 'FINE_ALREADY_PAID');
    await client.query('UPDATE loans SET fine_paid_at = now() WHERE id = $1', [loan.id]);
    return getLoan(loan.id, refDate, client);
  });
}

/**
 * Lista empréstimos com filtros.
 * status: active (em aberto, inclui atrasados) | overdue | returned | fines (multa em aberto) | all
 */
async function listLoans({ status = 'all', readerId, q } = {}, refDate = today()) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (status === 'active') where.push('l.returned_at IS NULL');
  if (status === 'returned') where.push('l.returned_at IS NOT NULL');
  if (status === 'overdue') add('l.returned_at IS NULL AND l.due_date < ?', refDate);
  if (status === 'fines') where.push('l.fine_cents > 0 AND l.fine_paid_at IS NULL');
  if (readerId) add('l.reader_id = ?', readerId);
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    where.push(`(b.title ILIKE ${p} OR u.name ILIKE ${p} OR c.code ILIKE ${p} OR u.email ILIKE ${p})`);
  }
  const { rows } = await pool.query(
    `${LOAN_SELECT}
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY (l.returned_at IS NULL) DESC, l.due_date ASC, l.id DESC
     LIMIT 500`,
    params
  );
  return rows.map((l) => presentLoan(l, refDate));
}

module.exports = {
  createLoan,
  renewLoan,
  returnLoan,
  payFine,
  listLoans,
  getLoan,
  readerStanding,
  presentLoan,
};
