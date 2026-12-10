export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function formatMoney(cents) {
  return brl.format((cents || 0) / 100);
}

export const LOAN_STATUS = {
  ACTIVE: { label: 'No prazo', tone: 'ok' },
  OVERDUE: { label: 'Atrasado', tone: 'danger' },
  RETURNED: { label: 'Devolvido', tone: 'muted' },
};

export const COPY_STATUS = {
  AVAILABLE: { label: 'Disponível', tone: 'ok' },
  LOANED: { label: 'Emprestado', tone: 'warn' },
  INACTIVE: { label: 'Inativo', tone: 'muted' },
};

export const RESERVATION_STATUS = {
  WAITING: { label: 'Na fila', tone: 'warn' },
  FULFILLED: { label: 'Atendida', tone: 'ok' },
  CANCELLED: { label: 'Cancelada', tone: 'muted' },
};
