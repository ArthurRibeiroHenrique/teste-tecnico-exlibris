import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { formatMoney } from '../format';
import LoansTable from '../components/LoansTable';
import { Alert, Badge, Feedback, Field, Loading, fieldError, useAction, useApi } from '../components/ui';

export default function ReaderDetailPage() {
  const { id } = useParams();
  const { data: reader, error, loading, setData } = useApi(() => api.reader(id), [id]);
  const [form, setForm] = useState(null); // null = fora do modo de edição
  const action = useAction();

  if (loading) return <Loading />;
  if (error) return <Alert message={error.message} />;

  function startEdit() {
    action.setFeedback(null);
    setForm({ name: reader.name, email: reader.email, registration: reader.registration || '' });
  }

  async function submit(e) {
    e.preventDefault();
    const updated = await action.run(
      () => api.updateReader(id, form),
      (r) => `Dados de ${r.name} atualizados.`
    );
    if (updated) {
      // O PUT devolve só os dados cadastrais; mantém estatísticas e histórico já carregados.
      setData({ ...reader, ...updated });
      setForm(null);
    }
  }

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const err = action.feedback?.error;
  // 409 não vem com "details"; mostra no campo certo pelo código. No PUT, matrícula repetida
  // cai na constraint UNIQUE do banco e chega como DUPLICATE.
  const conflictError = (field, codes) =>
    fieldError(err, field) || (codes.includes(err?.code) ? err.message : undefined);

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
        <div className="actions">
          {!form && (
            <button className="btn" onClick={startEdit}>
              Editar
            </button>
          )}
          {reader.canBorrow && (
            <Link className="btn btn-primary" to="/emprestimos?novo=1">
              + Registrar empréstimo
            </Link>
          )}
        </div>
      </div>

      <Feedback feedback={action.feedback} onClose={() => action.setFeedback(null)} />

      {form && (
        <form className="card form" onSubmit={submit} noValidate>
          <h2>Editar leitor</h2>
          <div className="row">
            <Field label="Nome *" error={fieldError(err, 'name')}>
              <input value={form.name} onChange={set('name')} />
            </Field>
            <Field label="Matrícula" error={conflictError('registration', ['REGISTRATION_IN_USE', 'DUPLICATE'])}>
              <input value={form.registration} onChange={set('registration')} />
            </Field>
          </div>
          <div className="row">
            <Field label="E-mail *" error={conflictError('email', ['EMAIL_IN_USE'])}>
              <input type="email" value={form.email} onChange={set('email')} />
            </Field>
          </div>
          <div className="actions">
            <button className="btn btn-primary" disabled={action.busy}>
              Salvar
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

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
