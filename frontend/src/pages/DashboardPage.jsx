import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatMoney } from '../format';
import { Alert, Empty, Loading, useApi } from '../components/ui';

export default function DashboardPage() {
  const summary = useApi(() => api.summary(), []);
  const queue = useApi(() => api.reservations(), []);

  if (summary.loading) return <Loading />;
  if (summary.error) return <Alert message={summary.error.message} />;
  const s = summary.data;

  const cards = [
    ['Livros', s.books, '/acervo'],
    ['Exemplares ativos', s.copies, '/acervo'],
    ['Leitores', s.readers, '/leitores'],
    ['Empréstimos ativos', s.activeLoans, '/emprestimos'],
    ['Em atraso', s.overdueLoans, '/relatorios/atrasos', s.overdueLoans > 0 ? 'danger' : ''],
    ['Multas em aberto', formatMoney(s.unpaidFineCents), '/emprestimos?status=fines', s.unpaidFineCents > 0 ? 'warn' : ''],
  ];

  return (
    <>
      <div className="page-header">
        <h1>Painel</h1>
        <div className="actions">
          <Link className="btn btn-primary" to="/emprestimos?novo=1">
            + Registrar empréstimo
          </Link>
          <Link className="btn" to="/livros/novo">
            + Cadastrar livro
          </Link>
        </div>
      </div>

      <div className="stats">
        {cards.map(([label, value, to, tone]) => (
          <Link key={label} to={to} className={`stat ${tone ? `stat-${tone}` : ''}`}>
            <span className="stat-value">{value}</span>
            <span className="stat-label">{label}</span>
          </Link>
        ))}
      </div>

      <section className="card">
        <h2>Fila de reservas</h2>
        {queue.loading && <Loading />}
        {queue.error && <Alert message={queue.error.message} />}
        {queue.data && queue.data.length === 0 && <Empty>Nenhum leitor aguardando livros.</Empty>}
        {queue.data && queue.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Livro</th>
                <th>Leitor</th>
                <th>Posição</th>
              </tr>
            </thead>
            <tbody>
              {queue.data.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/livros/${r.bookId}`}>{r.bookTitle}</Link>
                  </td>
                  <td>{r.readerName}</td>
                  <td>{r.position}º</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
