import { Link } from 'react-router-dom';
import { api } from '../api';
import { Alert, Empty, Loading, useApi } from '../components/ui';

export default function RankingPage() {
  const { data, error, loading } = useApi(() => api.topBooks(10), []);

  if (loading) return <Loading />;
  if (error) return <Alert message={error.message} />;

  const max = Math.max(1, ...data.map((b) => b.loanCount));

  return (
    <>
      <h1>Livros mais emprestados</h1>
      {data.length === 0 ? (
        <Empty>Ainda não há empréstimos registrados.</Empty>
      ) : (
        <ol className="card ranking">
          {data.map((b) => (
            <li key={b.id}>
              <span className="ranking-pos">{b.position}º</span>
              <div className="ranking-info">
                <Link to={`/livros/${b.id}`}>{b.title}</Link>
                <span className="small muted">{b.authors}</span>
                <div className="bar" aria-hidden="true">
                  <div className="bar-fill" style={{ width: `${(b.loanCount / max) * 100}%` }} />
                </div>
              </div>
              <span className="ranking-count">
                {b.loanCount} empréstimo{b.loanCount > 1 ? 's' : ''}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
