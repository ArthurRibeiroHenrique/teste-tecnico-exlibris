import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Alert, Badge, Empty, Loading, useApi } from '../components/ui';

export default function CatalogPage() {
  const { isLibrarian } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const field = params.get('field') || 'all';
  const onlyAvailable = params.get('available') === 'true';
  const page = Number(params.get('page') || 1);
  const [term, setTerm] = useState(q);

  const { data, error, loading } = useApi(
    () => api.books({ q, field, page, available: onlyAvailable ? 'true' : undefined }),
    [q, field, page, onlyAvailable]
  );

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  return (
    <>
      <div className="page-header">
        <h1>Acervo</h1>
        {isLibrarian && (
          <Link className="btn btn-primary" to="/livros/novo">
            + Cadastrar livro
          </Link>
        )}
      </div>

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: term.trim() });
        }}
      >
        <select value={field} onChange={(e) => update({ field: e.target.value === 'all' ? '' : e.target.value })}>
          <option value="all">Título, autor ou ISBN</option>
          <option value="title">Título</option>
          <option value="author">Autor</option>
          <option value="isbn">ISBN</option>
        </select>
        <input
          type="search"
          placeholder="Buscar no acervo..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <button className="btn btn-primary">Buscar</button>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => update({ available: e.target.checked ? 'true' : '' })}
          />
          Somente disponíveis
        </label>
      </form>

      {loading && <Loading />}
      {error && <Alert message={error.message} details={error.details} />}
      {data && data.data.length === 0 && <Empty>Nenhum livro encontrado.</Empty>}

      {data && data.data.length > 0 && (
        <>
          <div className="book-grid">
            {data.data.map((b) => (
              <Link key={b.id} to={`/livros/${b.id}`} className="card book-card">
                <h3>{b.title}</h3>
                <p className="muted">{b.authors}</p>
                <p className="small">
                  {b.publisher || 'Editora não informada'}
                  {b.year ? ` · ${b.year}` : ''} · ISBN {b.isbn}
                </p>
                <div className="book-card-footer">
                  {b.availableCopies > 0 ? (
                    <Badge tone="ok">
                      {b.availableCopies} de {b.totalCopies} disponível(is)
                    </Badge>
                  ) : (
                    <Badge tone="danger">
                      Indisponível{b.totalCopies === 0 ? ' (sem exemplares)' : ''}
                    </Badge>
                  )}
                  {b.waitingReservations > 0 && (
                    <Badge tone="warn">{b.waitingReservations} na fila</Badge>
                  )}
                </div>
              </Link>
            ))}
          </div>
          {data.totalPages > 1 && (
            <div className="pagination">
              <button className="btn" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                ← Anterior
              </button>
              <span>
                Página {page} de {data.totalPages} ({data.total} livros)
              </span>
              <button
                className="btn"
                disabled={page >= data.totalPages}
                onClick={() => update({ page: String(page + 1) })}
              >
                Próxima →
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
