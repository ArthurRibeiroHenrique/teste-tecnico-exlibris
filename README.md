# 📚 Biblioteca — Empréstimos e Devoluções

Teste técnico Full Stack com Docker, **Proposta 6: Biblioteca (empréstimos e devoluções)**.

> 🚧 Em construção. Veja o [CONTRIBUTING.md](CONTRIBUTING.md) para o fluxo de trabalho do grupo.
## Modelo de dados

- **Índices de busca (`pg_trgm`):** A migration `backend/src/db/migrations/003_indices_busca.sql` habilita a extensão `pg_trgm` no PostgreSQL e cria índices GIN trigram (`gin_trgm_ops`) nas colunas `books.title` e `books.authors` (`idx_books_title_trgm` e `idx_books_authors_trgm`) para otimizar consultas parciais com `ILIKE`.