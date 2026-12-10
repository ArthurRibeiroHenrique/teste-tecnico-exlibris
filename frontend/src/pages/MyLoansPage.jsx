import { api } from '../api';
import { formatDate, formatMoney } from '../format';
import LoansTable from '../components/LoansTable';
import { Alert, Feedback, Loading, useAction, useApi } from '../components/ui';

export default function MyLoansPage() {
  const loans = useApi(() => api.myLoans(), []);
  const action = useAction();

  if (loans.loading && !loans.data) return <Loading />;
  if (loans.error) return <Alert message={loans.error.message} />;

  const open = loans.data.filter((l) => l.status !== 'RETURNED');
  const history = loans.data.filter((l) => l.status === 'RETURNED');
  const overdue = open.filter((l) => l.status === 'OVERDUE');
  const unpaid = loans.data.filter((l) => l.fineOpen).reduce((s, l) => s + l.fineCents, 0);

  async function renew(l) {
    const result = await action.run(
      () => api.renewLoan(l.id),
      (r) => `"${r.bookTitle}" renovado! Nova data de devolução: ${formatDate(r.dueDate)}.`
    );
    if (result) loans.reload();
  }

  return (
    <>
      <h1>Meus empréstimos</h1>

      {overdue.length > 0 && (
        <Alert
          message={`Você tem ${overdue.length} empréstimo(s) em atraso. Devolva o quanto antes: a multa é de R$ 1,00 por dia e você não pode pegar novos livros enquanto houver atraso.`}
        />
      )}
      {unpaid > 0 && (
        <Alert
          type="warning"
          message={`Multa em aberto: ${formatMoney(unpaid)}. Quite no balcão da biblioteca para voltar a pegar livros.`}
        />
      )}
      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />

      <section className="card">
        <h2>Em andamento ({open.length} de 3)</h2>
        <LoansTable
          loans={open}
          showReader={false}
          emptyText="Você não está com nenhum livro no momento."
          actions={(l) => (
            <button
              className="btn btn-sm btn-primary"
              disabled={action.busy}
              title={l.canRenew ? 'Renovar por mais 7 dias' : 'Renovação não permitida'}
              onClick={() => renew(l)}
            >
              Renovar
            </button>
          )}
        />
      </section>

      <section className="card">
        <h2>Histórico</h2>
        <LoansTable loans={history} showReader={false} emptyText="Nenhum empréstimo devolvido ainda." />
      </section>
    </>
  );
}
