// Dados de exemplo carregados na primeira subida (somente se o banco estiver vazio).
// As datas são relativas a "hoje" para que sempre existam empréstimos em atraso na demonstração.
const bcrypt = require('bcryptjs');
const { today: todayFn, addDays } = require('../lib/dates');
const { LOAN_DAYS, calculateFineCents } = require('../domain/loanRules');

const USERS = [
  { key: 'ana', name: 'Ana Souza', email: 'bibliotecaria@biblioteca.com', password: 'biblio123', role: 'LIBRARIAN' },
  { key: 'carlos', name: 'Carlos Lima', email: 'leitor@biblioteca.com', password: 'leitor123', role: 'READER', registration: '2026001' },
  { key: 'maria', name: 'Maria Oliveira', email: 'maria@biblioteca.com', password: 'leitor123', role: 'READER', registration: '2026002' },
  { key: 'pedro', name: 'Pedro Santos', email: 'pedro@biblioteca.com', password: 'leitor123', role: 'READER', registration: '2026003' },
  { key: 'julia', name: 'Júlia Costa', email: 'julia@biblioteca.com', password: 'leitor123', role: 'READER', registration: '2026004' },
  { key: 'bruno', name: 'Bruno Almeida', email: 'bruno@biblioteca.com', password: 'leitor123', role: 'READER', registration: '2026005' },
];

// [isbn, título, autores, editora, ano, quantidade de exemplares]
const BOOKS = [
  ['9780132350884', 'Clean Code', 'Robert C. Martin', 'Prentice Hall', 2008, 3],
  ['9788576082675', 'Código Limpo', 'Robert C. Martin', 'Alta Books', 2009, 2],
  ['9780135957059', 'The Pragmatic Programmer', 'David Thomas, Andrew Hunt', 'Addison-Wesley', 2019, 2],
  ['9780134757599', 'Refactoring', 'Martin Fowler', 'Addison-Wesley', 2018, 1],
  ['9780201633610', 'Design Patterns', 'Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides', 'Addison-Wesley', 1994, 2],
  ['9780321125217', 'Domain-Driven Design', 'Eric Evans', 'Addison-Wesley', 2003, 1],
  ['9780262033848', 'Introduction to Algorithms', 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein', 'MIT Press', 2009, 2],
  ['9788575225639', 'Entendendo Algoritmos', 'Aditya Y. Bhargava', 'Novatec', 2017, 3],
  ['9788535914849', '1984', 'George Orwell', 'Companhia das Letras', 2009, 2],
  ['9780547928227', 'The Hobbit', 'J. R. R. Tolkien', 'Houghton Mifflin Harcourt', 2012, 2],
  ['9780062316097', 'Sapiens', 'Yuval Noah Harari', 'Harper', 2015, 1],
];

// Empréstimos de exemplo. Offsets em dias relativos a hoje.
// returnOffset = null => empréstimo em aberto.
const LOANS = [
  // Carlos: 1 empréstimo ativo dentro do prazo (pode renovar e pegar mais 2)
  { copy: 'EX-008-1', reader: 'carlos', loanOffset: -2 },
  { copy: 'EX-001-1', reader: 'carlos', loanOffset: -40, returnOffset: -35 },
  // Maria: empréstimo em atraso (5 dias) => bloqueada para novos empréstimos
  { copy: 'EX-009-1', reader: 'maria', loanOffset: -12 },
  // Pedro: devolveu com 3 dias de atraso e não pagou a multa (R$ 3,00)
  { copy: 'EX-010-1', reader: 'pedro', loanOffset: -30, returnOffset: -20 },
  // Júlia: 3 empréstimos ativos => limite atingido
  { copy: 'EX-006-1', reader: 'julia', loanOffset: -1 },
  { copy: 'EX-003-1', reader: 'julia', loanOffset: -3 },
  { copy: 'EX-007-1', reader: 'julia', loanOffset: -4 },
  // Bruno: renovou 2 vezes e mesmo assim atrasou (4 dias)
  { copy: 'EX-004-1', reader: 'bruno', loanOffset: -25, renewals: 2 },
  // Histórico (devolvidos) para o ranking de mais emprestados
  { copy: 'EX-001-2', reader: 'maria', loanOffset: -60, returnOffset: -55 },
  { copy: 'EX-001-1', reader: 'pedro', loanOffset: -80, returnOffset: -75 },
  { copy: 'EX-001-3', reader: 'julia', loanOffset: -90, returnOffset: -84 },
  { copy: 'EX-010-2', reader: 'carlos', loanOffset: -70, returnOffset: -66 },
  { copy: 'EX-010-1', reader: 'bruno', loanOffset: -50, returnOffset: -45 },
  { copy: 'EX-008-2', reader: 'julia', loanOffset: -45, returnOffset: -40 },
  { copy: 'EX-009-2', reader: 'bruno', loanOffset: -100, returnOffset: -96 },
  // Multa já paga (histórico): devolveu 2 dias atrasado e quitou
  { copy: 'EX-005-1', reader: 'carlos', loanOffset: -120, returnOffset: -111, finePaid: true },
];

// Carlos está na fila do "Domain-Driven Design" (único exemplar está com a Júlia)
const RESERVATIONS = [{ isbn: '9780321125217', reader: 'carlos' }];

async function seed(pool, { log = console.log, today = todayFn() } = {}) {
  const client = await pool.connect();
  try {
    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM users');
    if (rows[0].n > 0) {
      log('[seed] banco já possui dados, seed ignorado');
      return false;
    }

    await client.query('BEGIN');
    const userIds = {};
    for (const u of USERS) {
      const hash = await bcrypt.hash(u.password, 10);
      const res = await client.query(
        `INSERT INTO users (name, email, password_hash, role, registration)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [u.name, u.email, hash, u.role, u.registration ?? null]
      );
      userIds[u.key] = res.rows[0].id;
    }

    const copyIds = {};
    const bookIdsByIsbn = {};
    for (let i = 0; i < BOOKS.length; i += 1) {
      const [isbn, title, authors, publisher, year, copies] = BOOKS[i];
      const res = await client.query(
        `INSERT INTO books (isbn, title, authors, publisher, year)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [isbn, title, authors, publisher, year]
      );
      const bookId = res.rows[0].id;
      bookIdsByIsbn[isbn] = bookId;
      for (let n = 1; n <= copies; n += 1) {
        const code = `EX-${String(i + 1).padStart(3, '0')}-${n}`;
        const c = await client.query(
          'INSERT INTO copies (book_id, code) VALUES ($1, $2) RETURNING id',
          [bookId, code]
        );
        copyIds[code] = c.rows[0].id;
      }
    }

    for (const l of LOANS) {
      const loanDate = addDays(today, l.loanOffset);
      const renewals = l.renewals ?? 0;
      const dueDate = addDays(loanDate, LOAN_DAYS * (1 + renewals));
      const returnedAt = l.returnOffset == null ? null : addDays(today, l.returnOffset);
      const fineCents = returnedAt ? calculateFineCents(dueDate, returnedAt) : 0;
      await client.query(
        `INSERT INTO loans (copy_id, reader_id, librarian_id, loan_date, due_date, returned_at,
                            renewals, fine_cents, fine_paid_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          copyIds[l.copy],
          userIds[l.reader],
          userIds.ana,
          loanDate,
          dueDate,
          returnedAt,
          renewals,
          fineCents,
          l.finePaid && fineCents > 0 ? `${returnedAt}T12:00:00Z` : null,
        ]
      );
    }

    for (const r of RESERVATIONS) {
      await client.query('INSERT INTO reservations (book_id, reader_id) VALUES ($1, $2)', [
        bookIdsByIsbn[r.isbn],
        userIds[r.reader],
      ]);
    }

    await client.query('COMMIT');
    log(
      `[seed] carregados ${USERS.length} usuários, ${BOOKS.length} livros, ` +
        `${Object.keys(copyIds).length} exemplares e ${LOANS.length} empréstimos`
    );
    return true;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { seed, USERS };
