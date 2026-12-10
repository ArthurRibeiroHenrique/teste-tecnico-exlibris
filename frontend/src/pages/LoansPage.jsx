import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { formatDate, formatMoney } from '../format';
import LoansTable from '../components/LoansTable';
import { Alert, Feedback, Field, Loading, fieldError, useAction, useApi } from '../components/ui';

const TABS = [
  ['active', 'Em aberto'],
  ['overdue', 'Atrasados'],
  ['fines', 'Multas em aberto'],
  ['returned', 'Devolvidos'],
  ['all', 'Todos'],
];

function NewLoanForm({ initialCopy, onCreated, onCancel }) {
  const readers = useApi(() => api.readers(), []);
  const [readerId, setReaderId] = useState('');
  const [copyCode, setCopyCode] = useState(initialCopy || '');
  const action = useAction();

  const selected = readers.data?.find((r) => String(r.id) === readerId);

  async function submit(e) {
    e.preventDefault();
    const loan = await action.run(() =>
      api.createLoan({ readerId: readerId ? Number(readerId) : undefined, copyCode: copyCode || undefined })
    );
    if (loan) onCreated(loan);
  }

  const err = action.feedback?.error;

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2>Registrar empréstimo</h2>
      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />
      {readers.error && <Alert message={readers.error.message} />}
      <div className="row">
        <Field label="Leitor *" error={fieldError(err, 'readerId')}>
          <select value={readerId} onChange={(e) => setReaderId(e.target.value)}>
            <option value="">Selecione o leitor...</option>
            {readers.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} {r.registration ? `(${r.registration})` : ''} — {r.activeLoans}/3 ativos
                {r.canBorrow ? '' : ' ⚠'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Código do exemplar *" error={fieldError(err, 'copyCode')} hint="Ex.: EX-001-2">
          <input value={copyCode} onChange={(e) => setCopyCode(e.target.value)} placeholder="EX-001-2" />
        </Field>
      </div>
      {selected && !selected.canBorrow && (
        <Alert type="warning" message={`Atenção: ${selected.blockReason}.`} />
      )}
      <p className="small muted">Prazo: 7 dias. Renovável 2 vezes por mais 7 dias, se não estiver atrasado.</p>
      <div className="actions">
        <button className="btn btn-primary" disabled={action.busy}>
          {action.busy ? 'Registrando...' : 'Registrar empréstimo'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function LoansPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'active';
  const showForm = params.get('novo') === '1';
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const loans = useApi(() => api.loans({ status, q: search }), [status, search]);
  const action = useAction();

  useEffect(() => setQ(search), [search]);

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'novo' && !value) next.delete('exemplar');
    setParams(next);
  }

  async function doAction(fn, message) {
    const result = await action.run(fn, message);
    if (result) loans.reload();
  }

  const actions = (l) => (
    <>
      {l.status !== 'RETURNED' && (
        <button
          className="btn btn-sm btn-primary"
          disabled={action.busy}
          onClick={() =>
            window.confirm(`Confirmar devolução de "${l.bookTitle}" (${l.copyCode})?`) &&
            doAction(() => api.returnLoan(l.id), (r) =>
              r.fineCents > 0
                ? `Devolução registrada com ${r.daysLate} dia(s) de atraso. Multa: ${formatMoney(r.fineCents)}.`
                : 'Devolução registrada sem multa.'
            )
          }
        >
          Devolver
        </button>
      )}
      {l.status !== 'RETURNED' && (
        <button
          className="btn btn-sm"
          disabled={action.busy}
          title={l.canRenew ? 'Renovar por mais 7 dias' : 'Renovação não permitida'}
          onClick={() =>
            doAction(() => api.renewLoan(l.id), (r) => `Renovado! Nova devolução: ${formatDate(r.dueDate)}.`)
          }
        >
          Renovar
        </button>
      )}
      {l.fineOpen && (
        <button
          className="btn btn-sm"
          disabled={action.busy}
          onClick={() =>
            window.confirm(`Confirmar pagamento da multa de ${formatMoney(l.fineCents)}?`) &&
            doAction(() => api.payFine(l.id), 'Multa quitada.')
          }
        >
          Quitar multa
        </button>
      )}
    </>
  );

  return (
    <>
      <div className="page-header">
        <h1>Empréstimos</h1>
        {!showForm && (
          <button className="btn btn-primary" onClick={() => setParam('novo', '1')}>
            + Registrar empréstimo
          </button>
        )}
      </div>

      {showForm && (
        <NewLoanForm
          initialCopy={params.get('exemplar')}
          onCancel={() => setParam('novo', '')}
          onCreated={(loan) => {
            action.setFeedback({
              type: 'success',
              message: `Empréstimo registrado: "${loan.bookTitle}" para ${loan.readerName}. Devolução até ${formatDate(loan.dueDate)}.`,
            });
            setParam('novo', '');
            loans.reload();
          }}
        />
      )}

      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />

      <div className="tabs">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            className={`tab ${status === value ? 'tab-active' : ''}`}
            onClick={() => setParam('status', value)}
          >
            {label}
          </button>
        ))}
        <form
          className="tabs-search"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
        >
          <input
            type="search"
            placeholder="Livro, leitor ou exemplar..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </form>
      </div>

      {loans.loading && <Loading />}
      {loans.error && <Alert message={loans.error.message} />}
      {loans.data && <LoansTable loans={loans.data} actions={actions} emptyText="Nenhum empréstimo neste filtro." />}
    </>
  );
}
