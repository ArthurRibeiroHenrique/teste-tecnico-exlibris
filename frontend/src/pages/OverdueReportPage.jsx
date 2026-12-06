import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatDate, formatMoney } from '../format';
import { Alert, Empty, Loading, useApi } from '../components/ui';

export default function OverdueReportPage() {
  const { data, error, loading } = useApi(() => api.overdueReport(), []);

  if (loading) return <Loading />;
  if (error) return <Alert message={error.message} />;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Relatório de empréstimos em atraso</h1>
          <p className="muted">Posição em {formatDate(data.referenceDate)}</p>
        </div>
        <button className="btn no-print" onClick={() => window.print()}>
          🖨 Imprimir
        </button>
      </div>

      <div className="stats">
        <div className="stat stat-danger">
          <span className="stat-value">{data.totalLoans}</span>
          <span className="stat-label">Empréstimos atrasados</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data.totalReaders}</span>
          <span className="stat-label">Leitores com atraso</span>
        </div>
        <div className="stat stat-warn">
          <span className="stat-value">{formatMoney(data.totalEstimatedFineCents)}</span>
          <span className="stat-label">Multas estimadas (se devolvidos hoje)</span>
        </div>
      </div>

      {data.loans.length === 0 ? (
        <Empty>Nenhum empréstimo em atraso. 🎉</Empty>
      ) : (
        <div className="table-wrap card">
          <table>
            <thead>
              <tr>
                <th>Leitor</th>
                <th>Contato</th>
                <th>Livro</th>
                <th>Exemplar</th>
                <th>Emprestado em</th>
                <th>Venceu em</th>
                <th>Dias de atraso</th>
                <th>Multa estimada</th>
              </tr>
            </thead>
            <tbody>
              {data.loans.map((l) => (
                <tr key={l.id} className="row-danger">
                  <td>
                    <Link to={`/leitores/${l.readerId}`}>{l.readerName}</Link>
                    {l.readerRegistration && <div className="small muted">Matrícula {l.readerRegistration}</div>}
                  </td>
                  <td>{l.readerEmail}</td>
                  <td>
                    <Link to={`/livros/${l.bookId}`}>{l.bookTitle}</Link>
                  </td>
                  <td>
                    <code>{l.copyCode}</code>
                  </td>
                  <td>{formatDate(l.loanDate)}</td>
                  <td>{formatDate(l.dueDate)}</td>
                  <td>
                    <strong>{l.daysLate}</strong>
                  </td>
                  <td>{formatMoney(l.estimatedFineCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
