import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { Alert, Feedback, Field, Loading, fieldError, useAction } from '../components/ui';

const EMPTY = { isbn: '', title: '', authors: '', publisher: '', year: '' };

export default function BookFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(editing);
  const save = useAction();
  const lookup = useAction();

  useEffect(() => {
    if (!editing) return;
    api
      .book(id)
      .then((b) =>
        setForm({ isbn: b.isbn, title: b.title, authors: b.authors, publisher: b.publisher || '', year: b.year || '' })
      )
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }, [editing, id]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function searchIsbn() {
    const data = await lookup.run(
      () => api.lookupIsbn(form.isbn),
      (d) => `Dados encontrados na ${d.source}. Confira antes de salvar.`
    );
    if (data) {
      setForm({
        ...form,
        isbn: data.isbn,
        title: data.title || form.title,
        authors: data.authors || form.authors,
        publisher: data.publisher || form.publisher,
        year: data.year || form.year,
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = { ...form, year: form.year === '' ? null : form.year };
    const book = await save.run(() => (editing ? api.updateBook(id, payload) : api.createBook(payload)));
    if (book) navigate(`/livros/${book.id}`);
  }

  if (loading) return <Loading />;
  if (loadError) return <Alert message={loadError.message} />;

  const err = save.feedback?.error;

  return (
    <>
      <p>
        <Link to={editing ? `/livros/${id}` : '/acervo'}>← Voltar</Link>
      </p>
      <h1>{editing ? 'Editar livro' : 'Cadastrar livro'}</h1>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <Feedback feedback={save.feedback} onClose={() => save.setFeedback(null)} />
        <Feedback feedback={lookup.feedback} onClose={() => lookup.setFeedback(null)} />

        <div className="row">
          <Field label="ISBN *" error={fieldError(err, 'isbn')} hint="ISBN-10 ou ISBN-13 (com ou sem hífens)">
            <input value={form.isbn} onChange={set('isbn')} placeholder="978-85-7522-563-9" />
          </Field>
          <button
            type="button"
            className="btn btn-align"
            onClick={searchIsbn}
            disabled={lookup.busy || !form.isbn}
            title="Busca título, autores, editora e ano na Open Library"
          >
            {lookup.busy ? 'Buscando...' : '🔎 Buscar dados pelo ISBN'}
          </button>
        </div>
        <Field label="Título *" error={fieldError(err, 'title')}>
          <input value={form.title} onChange={set('title')} />
        </Field>
        <Field label="Autores *" error={fieldError(err, 'authors')} hint="Separe vários autores por vírgula">
          <input value={form.authors} onChange={set('authors')} />
        </Field>
        <div className="row">
          <Field label="Editora" error={fieldError(err, 'publisher')}>
            <input value={form.publisher} onChange={set('publisher')} />
          </Field>
          <Field label="Ano" error={fieldError(err, 'year')}>
            <input type="number" value={form.year} onChange={set('year')} />
          </Field>
        </div>
        <button className="btn btn-primary" disabled={save.busy}>
          {save.busy ? 'Salvando...' : 'Salvar'}
        </button>
      </form>
    </>
  );
}
