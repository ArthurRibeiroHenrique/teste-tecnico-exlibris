import { useCallback, useEffect, useState } from 'react';

/** Mensagem de erro/sucesso visível ao usuário, com detalhes de validação por campo. */
export function Alert({ type = 'error', message, details, onClose }) {
  if (!message) return null;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <div>
        <strong>{type === 'error' ? 'Erro: ' : ''}</strong>
        {message}
        {details?.length > 1 && (
          <ul>
            {details.map((d, i) => (
              <li key={i}>{d.message}</li>
            ))}
          </ul>
        )}
      </div>
      {onClose && (
        <button type="button" className="alert-close" onClick={onClose} aria-label="Fechar">
          ×
        </button>
      )}
    </div>
  );
}

export function Badge({ tone = 'muted', children, ...props }) {
  return (
    <span className={`badge badge-${tone}`} {...props}>
      {children}
    </span>
  );
}

export function Loading({ text = 'Carregando...' }) {
  return <p className="loading">{text}</p>;
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

/** Retorna a mensagem de erro de um campo específico (vinda do 400 da API). */
export function fieldError(error, field) {
  return error?.details?.find((d) => d.field === field)?.message;
}

export function Field({ label, error, children, hint }) {
  return (
    <label className={`field ${error ? 'field-invalid' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <small className="field-hint">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

/** Carrega dados da API com estados de loading/erro e função para recarregar. */
export function useApi(loader, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await load());
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}

/** Executa ações (POST/PUT/DELETE) guardando a mensagem de sucesso ou erro. */
export function useAction() {
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (fn, successMessage) => {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await fn();
      if (successMessage) {
        setFeedback({
          type: 'success',
          message: typeof successMessage === 'function' ? successMessage(result) : successMessage,
        });
      }
      return result;
    } catch (e) {
      setFeedback({ type: 'error', message: e.message, details: e.details, error: e });
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  return { feedback, setFeedback, busy, run };
}

export function Feedback({ feedback, onClose }) {
  if (!feedback) return null;
  return <Alert type={feedback.type} message={feedback.message} details={feedback.details} onClose={onClose} />;
}
