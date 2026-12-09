-- Diferencial: fila de reserva para livros sem exemplar disponível.

CREATE TABLE reservations (
  id         SERIAL PRIMARY KEY,
  book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  reader_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status     VARCHAR(20) NOT NULL DEFAULT 'WAITING'
             CHECK (status IN ('WAITING', 'FULFILLED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Um leitor só pode estar uma vez na fila de cada livro.
CREATE UNIQUE INDEX reservations_one_waiting ON reservations(book_id, reader_id) WHERE status = 'WAITING';
CREATE INDEX reservations_book_queue_idx ON reservations(book_id, created_at) WHERE status = 'WAITING';
