import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Alert, Field, fieldError } from '../components/ui';

const DEMO_USERS = [
  ['Bibliotecária', 'bibliotecaria@biblioteca.com', 'biblio123'],
  ['Leitor (sem pendências)', 'leitor@biblioteca.com', 'leitor123'],
  ['Leitora com atraso', 'maria@biblioteca.com', 'leitor123'],
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login(email, password);
      navigate(user.role === 'LIBRARIAN' ? '/painel' : '/acervo', { replace: true });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={handleSubmit} noValidate>
        <h1>📚 Biblioteca</h1>
        <p className="muted">Empréstimos e devoluções</p>

        <Alert message={error?.message} />

        <Field label="E-mail" error={fieldError(error, 'email')}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus required />
        </Field>
        <Field label="Senha" error={fieldError(error, 'password')}>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Entrando...' : 'Entrar'}
        </button>

        <div className="demo-users">
          <p className="muted">Usuários de teste (clique para preencher):</p>
          {DEMO_USERS.map(([label, mail, pass]) => (
            <button
              key={mail}
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setEmail(mail);
                setPassword(pass);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
