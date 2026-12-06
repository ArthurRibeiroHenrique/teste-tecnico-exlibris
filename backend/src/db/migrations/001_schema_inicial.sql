-- Esquema inicial: usuários, livros, exemplares e empréstimos.

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role          VARCHAR(20)  NOT NULL CHECK (role IN ('LIBRARIAN', 'READER')),
  registration  VARCHAR(30)  UNIQUE, -- matrícula (somente leitores)
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE books (
  id         SERIAL PRIMARY KEY,
  isbn       VARCHAR(13)  NOT NULL UNIQUE, -- ISBN-10 ou ISBN-13 sem hífens
  title      VARCHAR(255) NOT NULL,
  authors    VARCHAR(255) NOT NULL,        -- autores separados por vírgula
  publisher  VARCHAR(120),
  year       SMALLINT CHECK (year BETWEEN 1400 AND 2100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cada livro pode ter vários exemplares físicos (identificados pelo código/tombo).
CREATE TABLE copies (
  id         SERIAL PRIMARY KEY,
  book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  code       VARCHAR(30) NOT NULL UNIQUE,
  notes      VARCHAR(255),
  active     BOOLEAN NOT NULL DEFAULT TRUE, -- exemplar inativo (perdido, danificado) não é emprestado
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX copies_book_idx ON copies(book_id);

CREATE TABLE loans (
  id           SERIAL PRIMARY KEY,
  copy_id      INTEGER NOT NULL REFERENCES copies(id) ON DELETE RESTRICT,
  reader_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE RESTRICT,
  librarian_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  loan_date    DATE NOT NULL,
  due_date     DATE NOT NULL,
  returned_at  DATE,
  renewals     SMALLINT NOT NULL DEFAULT 0 CHECK (renewals BETWEEN 0 AND 2),
  fine_cents   INTEGER  NOT NULL DEFAULT 0 CHECK (fine_cents >= 0), -- multa em centavos (sem float)
  fine_paid_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (due_date > loan_date),
  CHECK (returned_at IS NULL OR returned_at >= loan_date)
);
-- Garante no banco que um exemplar não tenha dois empréstimos em aberto.
CREATE UNIQUE INDEX loans_one_active_per_copy ON loans(copy_id) WHERE returned_at IS NULL;
CREATE INDEX loans_reader_idx ON loans(reader_id);
CREATE INDEX loans_open_due_idx ON loans(due_date) WHERE returned_at IS NULL;
