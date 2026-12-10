import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { formatMoney } from '../format';
import LoansTable from '../components/LoansTable';
import { Alert, Badge, Loading, useApi } from '../components/ui';

export default function ReaderDetailPage() {
  const { id } = useParams();
  const { data: reader, error, loading } = useApi(() => api.reader(id), [id]);

  if (loading) return <Loading />;
  if (error) return <Alert message={error.message} />;

  return (
    <>
      <p>
        <Link to="/leitores">← Voltar aos leitores</Link>
      </p>
      <div className="page-header">
        <div>
          <h1>{reader.name}</h1>
          <p className="muted">
            {reader.email}
            {reader.registration ? ` · Matrícula ${reader.registration}` : ''}
          </p>
        </div>
        {reader.canBorrow && (
          <Link className="btn btn-primary" to="/emprestimos?novo=1">
            + Registrar empréstimo
          </Link>
        )}
      </div>

      <div className="stats">
        <div className="stat">
          <span className="stat-value">{reader.activeLoans} / 3</span>
          <span className="stat-label">Empréstimos ativos</span>
        </div>
        <div className={`stat ${reader.overdueLoans ? 'stat-danger' : ''}`}>
          <span className="stat-value">{reader.overdueLoans}</span>
          <span className="stat-label">Em atraso</span>
        </div>
        <div className={`stat ${reader.unpaidFineCents ? 'stat-warn' : ''}`}>
          <span className="stat-value">{formatMoney(reader.unpaidFineCents)}</span>
          <span className="stat-label">Multa em aberto</span>
        </div>
        <div className="stat">
          <span className="stat-value">
            {reader.canBorrow ? <Badge tone="ok">Liberado</Badge> : <Badge tone="danger">Bloqueado</Badge>}
          </span>
          <span className="stat-label">{reader.blockReason || 'Pode pegar novos livros'}</span>
        </div>
      </div>

      <section className="card">
        <h2>Histórico de empréstimos</h2>
        <LoansTable loans={reader.loans} showReader={false} />
      </section>
    </>
  );
}
