import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { COPY_STATUS, formatDate } from '../format';
import { Alert, Badge, Empty, Feedback, Field, Loading, fieldError, useAction, useApi } from '../components/ui';

export default function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLibrarian } = useAuth();
  const { data: book, error, loading, reload } = useApi(() => api.book(id), [id]);
  const action = useAction();
  const [copy, setCopy] = useState({ code: '', notes: '' });

  if (loading && !book) return <Loading />;
  if (error) return <Alert message={error.message} />;

  const copyError = action.feedback?.error;

  async function addCopy(e) {
    e.preventDefault();
    const ok = await action.run(() => api.createCopy(book.id, copy), (c) => `Exemplar ${c.code} cadastrado.`);
    if (ok) {
      setCopy({ code: '', notes: '' });
      reload();
    }
  }

  async function toggleCopy(c) {
    const ok = await action.run(
      () => api.updateCopy(c.id, { code: c.code, notes: c.notes, active: !c.active }),
      `Exemplar ${c.code} ${c.active ? 'inativado' : 'reativado'}.`
    );
    if (ok) reload();
  }

  async function removeCopy(c) {
    if (!window.confirm(`Excluir o exemplar ${c.code}?`)) return;
    const ok = await action.run(() => api.deleteCopy(c.id).then(() => true), `Exemplar ${c.code} excluído.`);
    if (ok) reload();
  }

  async function removeBook() {
    if (!window.confirm(`Excluir o livro "${book.title}" e seus exemplares?`)) return;
    const ok = await action.run(() => api.deleteBook(book.id).then(() => true));
    if (ok) navigate('/acervo');
  }

  async function reserve() {
    const ok = await action.run(
      () => api.reserve(book.id),
      (r) => `Reserva feita! Você está na posição ${r.position} da fila.`
    );
    if (ok) reload();
  }

  async function cancelReservation() {
    const ok = await action.run(
      () => api.cancelReservation(book.myReservation.id).then(() => true),
      'Reserva cancelada.'
    );
    if (ok) reload();
  }

  const canReserve = !isLibrarian && !book.myReservation && book.availableCopies <= book.waitingReservations;

  return (
    <>
      <p>
        <Link to="/acervo">← Voltar ao acervo</Link>
      </p>
      <div className="page-header">
        <div>
          <h1>{book.title}</h1>
          <p className="muted">{book.authors}</p>
        </div>
        {isLibrarian && (
          <div className="actions">
            <Link className="btn" to={`/livros/${book.id}/editar`}>
              Editar
            </Link>
            <button className="btn btn-danger" onClick={removeBook} disabled={action.busy}>
              Excluir
            </button>
          </div>
        )}
      </div>

      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />

      <section className="card details">
        <dl>
          <dt>ISBN</dt>
          <dd>{book.isbn}</dd>
          <dt>Editora</dt>
          <dd>{book.publisher || '—'}</dd>
          <dt>Ano</dt>
          <dd>{book.year || '—'}</dd>
          <dt>Disponibilidade</dt>
          <dd>
            {book.availableCopies > 0 ? (
              <Badge tone="ok">
                {book.availableCopies} de {book.totalCopies} exemplar(es) disponível(is)
              </Badge>
            ) : (
              <Badge tone="danger">Nenhum exemplar disponível</Badge>
            )}
            {book.waitingReservations > 0 && (
              <Badge tone="warn">{book.waitingReservations} leitor(es) na fila</Badge>
            )}
          </dd>
        </dl>

        {!isLibrarian && (
          <div className="reserve-box">
            {book.myReservation ? (
              <>
                <p>
                  Você está na fila de reserva: <strong>posição {book.myReservation.position}</strong>.
                </p>
                <button className="btn" onClick={cancelReservation} disabled={action.busy}>
                  Cancelar reserva
                </button>
              </>
            ) : canReserve ? (
              <>
                <p>Todos os exemplares estão emprestados. Entre na fila para ter prioridade na devolução.</p>
                <button className="btn btn-primary" onClick={reserve} disabled={action.busy}>
                  Reservar livro
                </button>
              </>
            ) : (
              <p className="muted">Há exemplar disponível: peça o empréstimo no balcão da biblioteca.</p>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Exemplares</h2>
        {book.copies.length === 0 ? (
          <Empty>Nenhum exemplar cadastrado.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Situação</th>
                <th>Devolução prevista</th>
                {isLibrarian && <th>Com o leitor</th>}
                <th>Observação</th>
                {isLibrarian && <th />}
              </tr>
            </thead>
            <tbody>
              {book.copies.map((c) => (
                <tr key={c.id}>
                  <td>
                    <code>{c.code}</code>
                  </td>
                  <td>
                    <Badge tone={COPY_STATUS[c.status].tone}>{COPY_STATUS[c.status].label}</Badge>
                    {c.overdue && <Badge tone="danger">Atrasado</Badge>}
                  </td>
                  <td>{c.dueDate ? formatDate(c.dueDate) : '—'}</td>
                  {isLibrarian && (
                    <td>{c.readerId ? <Link to={`/leitores/${c.readerId}`}>{c.readerName}</Link> : '—'}</td>
                  )}
                  <td>{c.notes || '—'}</td>
                  {isLibrarian && (
                    <td className="row-actions">
                      {c.status === 'AVAILABLE' && (
                        <Link className="btn btn-sm btn-primary" to={`/emprestimos?novo=1&exemplar=${c.code}`}>
                          Emprestar
                        </Link>
                      )}
                      {c.status !== 'LOANED' && (
                        <button className="btn btn-sm" onClick={() => toggleCopy(c)} disabled={action.busy}>
                          {c.active ? 'Inativar' : 'Reativar'}
                        </button>
                      )}
                      {c.status !== 'LOANED' && (
                        <button className="btn btn-sm btn-danger" onClick={() => removeCopy(c)} disabled={action.busy}>
                          Excluir
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {isLibrarian && (
          <form className="inline-form" onSubmit={addCopy} noValidate>
            <h3>Adicionar exemplar</h3>
            <Field label="Código (tombo)" error={fieldError(copyError, 'code')}>
              <input
                value={copy.code}
                placeholder="Ex.: EX-001-4"
                onChange={(e) => setCopy({ ...copy, code: e.target.value })}
              />
            </Field>
            <Field label="Observação" error={fieldError(copyError, 'notes')}>
              <input
                value={copy.notes}
                placeholder="Opcional"
                onChange={(e) => setCopy({ ...copy, notes: e.target.value })}
              />
            </Field>
            <button className="btn btn-primary" disabled={action.busy}>
              Adicionar
            </button>
          </form>
        )}
      </section>
    </>
  );
}
