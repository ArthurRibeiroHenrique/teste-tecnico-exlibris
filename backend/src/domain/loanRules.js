// Regras de negócio de empréstimo (funções puras, sem banco de dados).
const { addDays, diffDays } = require('../lib/dates');

const LOAN_DAYS = 7; // prazo de cada empréstimo e de cada renovação
const MAX_RENEWALS = 2; // renovações permitidas por empréstimo
const MAX_ACTIVE_LOANS = 3; // empréstimos simultâneos por leitor
const FINE_PER_DAY_CENTS = 100; // R$ 1,00 por dia de atraso

/** Data de devolução prevista para um empréstimo feito em `loanDate`. */
function dueDateFor(loanDate) {
  return addDays(loanDate, LOAN_DAYS);
}

/** Dias de atraso em relação ao prazo (0 se dentro do prazo). Vencer hoje não é atraso. */
function daysLate(dueDate, referenceDate) {
  return Math.max(0, diffDays(referenceDate, dueDate));
}

function isOverdue(loan, referenceDate) {
  return !loan.returnedAt && daysLate(loan.dueDate, referenceDate) > 0;
}

/** Multa calculada na devolução: R$ 1,00 por dia de atraso, em centavos. */
function calculateFineCents(dueDate, returnDate) {
  return daysLate(dueDate, returnDate) * FINE_PER_DAY_CENTS;
}

const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (code, message) => ({ ok: false, code, message });

/**
 * Verifica se o leitor pode pegar um novo livro.
 * @param {{activeLoans:number, overdueLoans:number, unpaidFineCents:number}} standing
 */
function checkCanBorrow(standing) {
  if (standing.overdueLoans > 0) {
    return fail('READER_HAS_OVERDUE', 'Leitor possui empréstimo em atraso e não pode pegar novos livros');
  }
  if (standing.unpaidFineCents > 0) {
    return fail('READER_HAS_UNPAID_FINE', 'Leitor possui multa em aberto e não pode pegar novos livros');
  }
  if (standing.activeLoans >= MAX_ACTIVE_LOANS) {
    return fail(
      'MAX_ACTIVE_LOANS',
      `Leitor já possui ${MAX_ACTIVE_LOANS} empréstimos ativos (limite máximo)`
    );
  }
  return ok();
}

/** Verifica se um empréstimo pode ser renovado e calcula o novo prazo. */
function checkCanRenew(loan, referenceDate) {
  if (loan.returnedAt) {
    return fail('LOAN_ALREADY_RETURNED', 'Este empréstimo já foi devolvido');
  }
  if (isOverdue(loan, referenceDate)) {
    return fail('LOAN_OVERDUE', 'Empréstimo em atraso não pode ser renovado');
  }
  if (loan.renewals >= MAX_RENEWALS) {
    return fail('MAX_RENEWALS', `Limite de ${MAX_RENEWALS} renovações atingido`);
  }
  return ok({ newDueDate: addDays(loan.dueDate, LOAN_DAYS) });
}

module.exports = {
  LOAN_DAYS,
  MAX_RENEWALS,
  MAX_ACTIVE_LOANS,
  FINE_PER_DAY_CENTS,
  dueDateFor,
  daysLate,
  isOverdue,
  calculateFineCents,
  checkCanBorrow,
  checkCanRenew,
};
