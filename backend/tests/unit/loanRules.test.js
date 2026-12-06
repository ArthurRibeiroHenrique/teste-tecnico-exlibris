const rules = require('../../src/domain/loanRules');

describe('Regras de empréstimo (unitário)', () => {
  test('prazo de devolução é de 7 dias após o empréstimo', () => {
    expect(rules.dueDateFor('2026-12-01')).toBe('2026-12-08');
    expect(rules.dueDateFor('2026-12-28')).toBe('2027-01-04'); // virada de ano
  });

  test('multa é R$ 1,00 (100 centavos) por dia de atraso', () => {
    expect(rules.calculateFineCents('2026-12-08', '2026-12-11')).toBe(300);
  });

  test('devolução no dia do vencimento ou antes não gera multa', () => {
    expect(rules.calculateFineCents('2026-12-08', '2026-12-08')).toBe(0);
    expect(rules.calculateFineCents('2026-12-08', '2026-12-05')).toBe(0);
  });

  test('empréstimo só fica atrasado depois do dia do vencimento', () => {
    const loan = { dueDate: '2026-12-08', returnedAt: null };
    expect(rules.isOverdue(loan, '2026-12-08')).toBe(false);
    expect(rules.isOverdue(loan, '2026-12-09')).toBe(true);
  });

  describe('checkCanBorrow', () => {
    const clean = { activeLoans: 0, overdueLoans: 0, unpaidFineCents: 0 };

    test('leitor sem pendências e com menos de 3 empréstimos pode pegar livro', () => {
      expect(rules.checkCanBorrow({ ...clean, activeLoans: 2 }).ok).toBe(true);
    });

    test('bloqueia o 4º empréstimo ativo (máximo de 3)', () => {
      const result = rules.checkCanBorrow({ ...clean, activeLoans: 3 });
      expect(result).toMatchObject({ ok: false, code: 'MAX_ACTIVE_LOANS' });
    });

    test('bloqueia leitor com empréstimo em atraso', () => {
      const result = rules.checkCanBorrow({ ...clean, activeLoans: 1, overdueLoans: 1 });
      expect(result).toMatchObject({ ok: false, code: 'READER_HAS_OVERDUE' });
    });

    test('bloqueia leitor com multa em aberto', () => {
      const result = rules.checkCanBorrow({ ...clean, unpaidFineCents: 100 });
      expect(result).toMatchObject({ ok: false, code: 'READER_HAS_UNPAID_FINE' });
    });
  });

  describe('checkCanRenew', () => {
    const loan = { dueDate: '2026-12-08', returnedAt: null, renewals: 0 };

    test('renovação adiciona mais 7 dias ao prazo atual', () => {
      expect(rules.checkCanRenew(loan, '2026-12-05')).toEqual({ ok: true, newDueDate: '2026-12-15' });
    });

    test('permite no máximo 2 renovações', () => {
      expect(rules.checkCanRenew({ ...loan, renewals: 1 }, '2026-12-05').ok).toBe(true);
      expect(rules.checkCanRenew({ ...loan, renewals: 2 }, '2026-12-05')).toMatchObject({
        ok: false,
        code: 'MAX_RENEWALS',
      });
    });

    test('não renova empréstimo atrasado', () => {
      expect(rules.checkCanRenew(loan, '2026-12-09')).toMatchObject({ ok: false, code: 'LOAN_OVERDUE' });
    });

    test('não renova empréstimo já devolvido', () => {
      expect(rules.checkCanRenew({ ...loan, returnedAt: '2026-12-04' }, '2026-12-05')).toMatchObject({
        ok: false,
        code: 'LOAN_ALREADY_RETURNED',
      });
    });
  });
});
