import { Link } from 'react-router-dom';
import { api } from '../api';
import { RESERVATION_STATUS, formatDate } from '../format';
import { Alert, Badge, Empty, Feedback, Loading, useAction, useApi } from '../components/ui';

export default function MyReservationsPage() {
  const reservations = useApi(() => api.myReservations(), []);
  const action = useAction();

  if (reservations.loading && !reservations.data) return <Loading />;
  if (reservations.error) return <Alert message={reservations.error.message} />;

  async function cancel(r) {
    if (!window.confirm(`Sair da fila de "${r.bookTitle}"?`)) return;
    const ok = await action.run(() => api.cancelReservation(r.id).then(() => true), 'Reserva cancelada.');
    if (ok) reservations.reload();
  }

  return (
    <>
      <h1>Minhas reservas</h1>
      <p className="muted">
        Quando todos os exemplares de um livro estão emprestados, você pode entrar na fila pela página do livro.
        Quem reservou primeiro tem prioridade quando um exemplar é devolvido.
      </p>
      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />

      {reservations.data.length === 0 ? (
        <Empty>
          Você não tem reservas. <Link to="/acervo">Ver acervo</Link>
        </Empty>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Livro</th>
                <th>Reservado em</th>
                <th>Situação</th>
                <th>Posição na fila</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {reservations.data.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/livros/${r.bookId}`}>{r.bookTitle}</Link>
                    <div className="small muted">{r.bookAuthors}</div>
                  </td>
                  <td>{formatDate(r.createdAt)}</td>
                  <td>
                    <Badge tone={RESERVATION_STATUS[r.status].tone}>{RESERVATION_STATUS[r.status].label}</Badge>
                  </td>
                  <td>{r.position ? `${r.position}º` : '—'}</td>
                  <td>
                    {r.status === 'WAITING' && (
                      <button className="btn btn-sm" onClick={() => cancel(r)} disabled={action.busy}>
                        Cancelar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
