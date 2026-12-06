import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatMoney } from '../format';
import { Alert, Badge, Empty, Feedback, Field, Loading, fieldError, useAction, useApi } from '../components/ui';

const EMPTY = { name: '', email: '', registration: '', password: '' };

export default function ReadersPage() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const readers = useApi(() => api.readers({ q: search }), [search]);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const action = useAction();

  async function submit(e) {
    e.preventDefault();
    const created = await action.run(() => api.createReader(form), (r) => `Leitor ${r.name} cadastrado.`);
    if (created) {
      setForm(EMPTY);
      setShowForm(false);
      readers.reload();
    }
  }

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const err = action.feedback?.error;

  return (
    <>
      <div className="page-header">
        <h1>Leitores</h1>
        {!showForm && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            + Cadastrar leitor
          </button>
        )}
      </div>

      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />

      {showForm && (
        <form className="card form" onSubmit={submit} noValidate>
          <h2>Novo leitor</h2>
          <div className="row">
            <Field label="Nome *" error={fieldError(err, 'name')}>
              <input value={form.name} onChange={set('name')} />
            </Field>
            <Field label="Matrícula" error={fieldError(err, 'registration')}>
              <input value={form.registration} onChange={set('registration')} />
            </Field>
          </div>
          <div className="row">
            <Field label="E-mail *" error={fieldError(err, 'email')}>
              <input type="email" value={form.email} onChange={set('email')} />
            </Field>
            <Field label="Senha inicial *" error={fieldError(err, 'password')} hint="Mínimo de 6 caracteres">
              <input type="password" value={form.password} onChange={set('password')} />
            </Field>
          </div>
          <div className="actions">
            <button className="btn btn-primary" disabled={action.busy}>
              Salvar
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(q.trim());
        }}
      >
        <input type="search" placeholder="Nome, e-mail ou matrícula..." value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn">Buscar</button>
      </form>

      {readers.loading && <Loading />}
      {readers.error && <Alert message={readers.error.message} />}
      {readers.data?.length === 0 && <Empty>Nenhum leitor encontrado.</Empty>}
      {readers.data?.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Matrícula</th>
                <th>E-mail</th>
                <th>Ativos</th>
                <th>Atrasados</th>
                <th>Multa em aberto</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {readers.data.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/leitores/${r.id}`}>{r.name}</Link>
                  </td>
                  <td>{r.registration || '—'}</td>
                  <td>{r.email}</td>
                  <td>{r.activeLoans} / 3</td>
                  <td>{r.overdueLoans}</td>
                  <td>{r.unpaidFineCents ? formatMoney(r.unpaidFineCents) : '—'}</td>
                  <td>
                    {r.canBorrow ? (
                      <Badge tone="ok">Liberado</Badge>
                    ) : (
                      <Badge tone="danger" title={r.blockReason}>
                        Bloqueado
                      </Badge>
                    )}
                    {!r.canBorrow && <div className="small muted">{r.blockReason}</div>}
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
