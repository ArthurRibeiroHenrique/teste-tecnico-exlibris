# 📚 Biblioteca — Empréstimos e Devoluções

Teste técnico Full Stack com Docker. **Proposta 6: Biblioteca (empréstimos e devoluções)**. O desafio principal são os limites, os atrasos e as multas.

> Para subir: `git clone` + `docker compose up --build`. Só é preciso ter o Docker.

---

## 👥 Grupo

**Nome do grupo:** Ex Libris

| Integrante | GitHub | Papel principal |
|---|---|---|
| Arthur Ribeiro Henrique | [@ArthurRibeiroHenrique](https://github.com/ArthurRibeiroHenrique) | DevOps (Docker e compose) e Backend/API |
| Luiz Fernando Kérico | [@fernandokerico](https://github.com/fernandokerico) | Backend: regras de empréstimo e testes |
| Murilo Granemann Bonin | [@murilobonin](https://github.com/murilobonin) | Frontend |
| João Vitor Alves | [@joao9174](https://github.com/joao9174) | Banco de dados, modelagem e documentação |

O papel indica quem **lidera** cada parte. Todos programam, abrem PRs e revisam o código dos colegas.

---

## 🧩 O problema

A biblioteca da faculdade controlava os empréstimos em fichas de papel e não conseguia cobrar atrasos. O sistema registra empréstimos e devoluções, aplica automaticamente os limites e prazos, calcula as multas e mostra quem está em atraso.

### Funcionalidades entregues

**Obrigatórias**
- ✅ Login com dois perfis: **bibliotecário** e **leitor** (JWT).
- ✅ CRUD de **livros** (ISBN, título, autores, editora, ano), com validação do dígito verificador do ISBN.
- ✅ CRUD de **exemplares**: cada livro tem vários exemplares físicos, identificados por um código (tombo). Exemplares podem ser inativados.
- ✅ O bibliotecário **registra empréstimos e devoluções**, renova empréstimos e quita multas.
- ✅ O leitor **consulta o acervo** (busca por título, autor ou ISBN) com a disponibilidade de cada livro e vê **seus empréstimos**, podendo renovar.
- ✅ **Relatório de empréstimos em atraso**, com dias de atraso e multa estimada.
- ✅ Cadastro e consulta de leitores, com a situação de cada um (liberado ou bloqueado, e o motivo).

**Regras de negócio (todas validadas no backend)**

| Regra | Onde fica | Resposta da API |
|---|---|---|
| Prazo de **7 dias** | `domain/loanRules.js → dueDateFor` | — |
| Renovação de **+7 dias**, no máximo **2 vezes**, só se **não estiver atrasado** | `checkCanRenew` | `422 MAX_RENEWALS` / `422 LOAN_OVERDUE` |
| No máximo **3 empréstimos ativos** por leitor | `checkCanBorrow` | `422 MAX_ACTIVE_LOANS` |
| Leitor com **atraso** ou **multa em aberto** não pega novos livros | `checkCanBorrow` | `422 READER_HAS_OVERDUE` / `422 READER_HAS_UNPAID_FINE` |
| Multa de **R$ 1,00 por dia de atraso**, calculada **na devolução** (guardada em centavos, sem float) | `calculateFineCents` | — |
| Exemplar já emprestado não pode ser emprestado de novo (também garantido por índice único no banco) | `loanService.createLoan` | `409 COPY_ALREADY_LOANED` |
| Leitor só renova os próprios empréstimos | `loanService.renewLoan` | `403` |

> Vencer **hoje** não é atraso: o atraso começa no dia seguinte à data prevista de devolução.

**Diferenciais (bônus)**
- ⭐ **Fila de reserva:** quando todos os exemplares estão emprestados, o leitor entra na fila. Um exemplar devolvido fica com quem reservou primeiro; outro leitor recebe `409 RESERVED_FOR_ANOTHER_READER`.
- ⭐ **Busca de dados pelo ISBN na [Open Library](https://openlibrary.org/developers/api):** o botão "Buscar dados pelo ISBN" na tela de cadastro preenche título, autores, editora e ano.
- ⭐ **Ranking dos livros mais emprestados.**
- ➕ Painel do bibliotecário com indicadores, GitHub Actions rodando os testes a cada PR e relatório de atrasos pronto para impressão.

---

## 🛠 Tecnologias

| Camada | Tecnologia | Por quê |
|---|---|---|
| Backend | **Node.js 22 + Express 5** | Simples, conhecido pelo grupo; o Express 5 já trata erros de funções `async`. |
| Validação | **Zod** | Esquemas declarativos com mensagens em português e erros `400` por campo. |
| Autenticação | **JWT + bcryptjs** | Login sem estado (stateless) e senhas com hash. |
| Banco | **PostgreSQL 16** | Relacional, com transações e `SELECT ... FOR UPDATE` para não estourar os limites em atendimentos simultâneos, além de índice único parcial. |
| Acesso ao banco | **pg** (SQL puro) + migrations em `.sql` | SQL explícito, fácil de explicar na apresentação; sem "mágica" de ORM. |
| Frontend | **React 18 + Vite + React Router** | Build rápido e componentes reutilizáveis. |
| Servidor web | **Nginx** | Serve o build estático e repassa `/api` para o backend, sem problema de CORS. |
| Testes | **Jest + Supertest** | Testes unitários, de HTTP e de integração com PostgreSQL real. |
| Infra | **Docker + Docker Compose** | Tudo sobe com um único comando. |

---

## 🚀 Como rodar

### Pré-requisito
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou Docker Engine + Compose v2).

### Passo a passo

```bash
git clone https://github.com/ArthurRibeiroHenrique/teste-tecnico-exlibris.git
cd teste-tecnico-exlibris

# (opcional) personalizar portas e senhas; sem o .env, os valores padrão são usados
cp .env.example .env

docker compose up --build
```

Aguarde aparecer `Biblioteca API ouvindo na porta 8080` no log. A primeira subida leva alguns minutos por causa do download das imagens e do build.

| Serviço | URL |
|---|---|
| **Frontend** | http://localhost:3000 |
| **API** | http://localhost:8080/api |
| Healthcheck da API | http://localhost:8080/api/health |
| Banco (PostgreSQL) | só na rede interna do Docker: `docker compose exec db psql -U biblioteca` |

Na subida o backend **espera o banco ficar saudável** (`depends_on` + `healthcheck`), **aplica as migrations** e, se o banco estiver vazio, **carrega o seed**. Os dados ficam no volume nomeado `db_data` e não somem ao reiniciar.

```bash
docker compose down        # para os containers (mantém os dados)
docker compose down -v     # para e APAGA o banco (na próxima subida o seed roda de novo)
```

> **Porta ocupada?** Troque `FRONTEND_PORT` ou `BACKEND_PORT` no `.env`.

### 🔑 Usuários de teste

Todos são criados pelo seed. Na tela de login há botões que preenchem os dados.

| Perfil | E-mail | Senha | Situação no seed |
|---|---|---|---|
| Bibliotecária | `bibliotecaria@biblioteca.com` | `biblio123` | — |
| Leitor | `leitor@biblioteca.com` | `leitor123` | Carlos: 1 empréstimo no prazo e está na fila do *Domain-Driven Design* |
| Leitora | `maria@biblioteca.com` | `leitor123` | **Em atraso** (5 dias) → bloqueada |
| Leitor | `pedro@biblioteca.com` | `leitor123` | **Multa em aberto** de R$ 3,00 → bloqueado |
| Leitora | `julia@biblioteca.com` | `leitor123` | **3 empréstimos ativos** → no limite |
| Leitor | `bruno@biblioteca.com` | `leitor123` | Renovou 2 vezes e mesmo assim **atrasou** (4 dias) |

As datas do seed são calculadas a partir do **dia em que o banco é criado**, então sempre há atrasos para demonstrar.

### Roteiro rápido para avaliar
1. Entre como **bibliotecária** e veja o painel: 2 empréstimos atrasados e R$ 3,00 em multas abertas.
2. Em **Empréstimos → Registrar empréstimo**, tente emprestar para a **Maria** (`422`, atraso), o **Pedro** (`422`, multa) e a **Júlia** (`422`, limite de 3). Depois tente o exemplar `EX-009-1` para o Carlos (`409`, já emprestado).
3. Devolva o empréstimo da Maria: multa de R$ 5,00. Clique em **Quitar multa**, e ela volta a ficar liberada.
4. Tente renovar o empréstimo do Bruno (`422`, atrasado).
5. Abra **Atrasos** para ver o relatório.
6. Entre como **leitor** (Carlos): busque no acervo, renove o próprio empréstimo e veja a reserva em **Minhas reservas**.

---

## 🧪 Testes

São **49 testes automatizados** no backend:

| Arquivo | Tipo | O que cobre |
|---|---|---|
| `tests/unit/loanRules.test.js` | Unitário | Prazo, multa, limite de 3, bloqueio por atraso ou multa, renovação |
| `tests/unit/isbn.test.js` | Unitário | Validação de ISBN-10 e ISBN-13 |
| `tests/api/validation.test.js` | HTTP (sem banco) | `401`, `403`, `400` de validação, JSON inválido, `404` |
| `tests/integration/loans.integration.test.js` | Integração (PostgreSQL) | Fluxo real: empréstimo, `409`, `422`, multa e quitação, renovações, fila de reserva |
| `tests/integration/reservations-copies.integration.test.js` | Integração (PostgreSQL) | Fila de reservas (`422`, `409`, `403`, cancelamento) e regras de exemplar (código repetido, exemplar emprestado, exclusão), Issue #8 |

**Com o ambiente no ar (recomendado):**

```bash
docker compose exec backend npm test
```

Os testes de integração criam e usam um banco separado (`biblioteca_test`), então **não mexem nos dados da aplicação**.

**Sem Docker** (só os unitários e os de HTTP; os de integração são pulados sem banco):

```bash
cd backend && npm install && npm test
```

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda todos os testes, com PostgreSQL, e o build do frontend a cada Pull Request.

---

## 🔌 Endpoints da API

Base: `http://localhost:8080/api`. Rotas protegidas exigem o header `Authorization: Bearer <token>`.
Os erros seguem sempre o formato `{ "error": { "status", "code", "message", "details?" } }`.

| Método | Rota | Perfil | Descrição |
|---|---|---|---|
| GET | `/health` | público | Situação da API e do banco |
| POST | `/auth/login` | público | Login `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | logado | Usuário atual |
| GET | `/books?q=&field=all\|title\|author\|isbn&available=true&page=&pageSize=` | logado | Busca no acervo com disponibilidade |
| GET | `/books/:id` | logado | Detalhe do livro, exemplares e posição na fila |
| POST | `/books` | bibliotecário | Cadastra livro (`409` se o ISBN já existe) |
| PUT | `/books/:id` | bibliotecário | Edita livro |
| DELETE | `/books/:id` | bibliotecário | Exclui livro (`409` se tem histórico de empréstimos) |
| GET | `/books/:id/copies` | logado | Exemplares do livro |
| POST | `/books/:id/copies` | bibliotecário | Cadastra exemplar `{ code, notes?, active? }` |
| PUT | `/copies/:id` | bibliotecário | Edita ou inativa exemplar (`422` se está emprestado) |
| DELETE | `/copies/:id` | bibliotecário | Exclui exemplar (`409` se tem histórico) |
| GET | `/readers?q=` | bibliotecário | Leitores com situação (ativos, atrasos, multa, bloqueio) |
| GET | `/readers/:id` | bibliotecário | Leitor e histórico de empréstimos |
| POST | `/readers` | bibliotecário | Cadastra leitor `{ name, email, password, registration? }` |
| PUT | `/readers/:id` | bibliotecário | Edita leitor |
| GET | `/loans?status=active\|overdue\|returned\|fines\|all&readerId=&q=` | bibliotecário | Lista empréstimos |
| GET | `/loans/me` | leitor | Empréstimos do leitor logado |
| GET | `/loans/:id` | logado | Detalhe (o leitor só vê os seus) |
| POST | `/loans` | bibliotecário | Registra empréstimo `{ readerId, copyCode }` ou `{ readerId, copyId }` |
| POST | `/loans/:id/renew` | bibliotecário ou dono | Renova por mais 7 dias |
| POST | `/loans/:id/return` | bibliotecário | Registra devolução e calcula a multa |
| POST | `/loans/:id/pay-fine` | bibliotecário | Quita a multa |
| GET | `/reports/overdue` | bibliotecário | Relatório de atrasos |
| GET | `/reports/summary` | bibliotecário | Indicadores do painel |
| GET | `/reports/top-books?limit=10` | logado | ⭐ Ranking dos mais emprestados |
| POST | `/reservations` | leitor | ⭐ Entra na fila `{ bookId }` |
| GET | `/reservations/me` | leitor | ⭐ Minhas reservas e posição |
| GET | `/reservations?bookId=` | bibliotecário | ⭐ Fila de espera |
| DELETE | `/reservations/:id` | dono ou bibliotecário | ⭐ Cancela a reserva |
| GET | `/isbn/:isbn` | bibliotecário | ⭐ Dados do livro na Open Library |

**Códigos HTTP usados:** `200`, `201`, `204`, `400` (dados inválidos), `401` (sem login), `403` (sem permissão), `404` (não encontrado), `409` (conflito: duplicado ou exemplar ocupado), `422` (regra de negócio violada), `502` (Open Library fora do ar).

<details>
<summary>Exemplo com curl</summary>

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"bibliotecaria@biblioteca.com","password":"biblio123"}' | sed -E 's/.*"token":"([^"]+)".*/\1/')

curl -X POST http://localhost:8080/api/loans \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"readerId": 3, "copyCode": "EX-002-1"}'
# => 422 {"error":{"code":"READER_HAS_OVERDUE","message":"Leitor possui empréstimo em atraso..."}}
```
</details>

---

## 🏗 Arquitetura

```mermaid
flowchart LR
    U[👤 Navegador] -->|http://localhost:3000| F
    subgraph Docker Compose
        F[frontend<br/>Nginx + React build] -->|/api/* proxy| B[backend<br/>Node.js + Express<br/>:8080]
        B -->|SQL| D[(db<br/>PostgreSQL 16)]
        D --- V[[volume db_data]]
    end
    B -.->|HTTPS opcional| OL[(Open Library API)]
    U -.->|http://localhost:8080/api| B
```

- **Ordem de subida:** `db` (healthcheck `pg_isready`) → `backend` (migrations + seed, healthcheck `/api/health`) → `frontend`.
- **Camadas do backend:** `routes/` (HTTP e validação Zod) → `services/` (transações) → `domain/` (regras puras, testáveis sem banco) → `db/`.

```
backend/src
├── app.js / server.js     # Express e inicialização (migrate + seed + listen)
├── config.js              # variáveis de ambiente
├── domain/loanRules.js    # regras de prazo, limite, renovação e multa (funções puras)
├── services/loanService.js# empréstimo, renovação, devolução e multa (transações)
├── routes/                # auth, books, copies, readers, loans, reports, reservations, isbn
├── middleware/            # autenticação JWT, validação, tratamento de erros
└── db/                    # pool, migrations .sql, runner e seed
frontend/src
├── pages/                 # uma tela por arquivo
├── components/            # Layout, LoansTable, componentes de UI
└── api.js                 # cliente HTTP
```

## 🗄 Modelo de dados

```mermaid
erDiagram
    USERS ||--o{ LOANS : "pega (leitor)"
    USERS ||--o{ LOANS : "registra (bibliotecário)"
    USERS ||--o{ RESERVATIONS : faz
    BOOKS ||--|{ COPIES : possui
    BOOKS ||--o{ RESERVATIONS : "tem fila"
    COPIES ||--o{ LOANS : "é emprestado em"

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role "LIBRARIAN | READER"
        varchar registration UK "matrícula"
    }
    BOOKS {
        int id PK
        varchar isbn UK
        varchar title
        varchar authors
        varchar publisher
        smallint year
    }
    COPIES {
        int id PK
        int book_id FK
        varchar code UK "tombo"
        varchar notes
        boolean active
    }
    LOANS {
        int id PK
        int copy_id FK
        int reader_id FK
        int librarian_id FK
        date loan_date
        date due_date
        date returned_at "null = em aberto"
        smallint renewals "0..2"
        int fine_cents "multa em centavos"
        timestamptz fine_paid_at "null = multa em aberto"
    }
    RESERVATIONS {
        int id PK
        int book_id FK
        int reader_id FK
        varchar status "WAITING | FULFILLED | CANCELLED"
        timestamptz created_at "ordem da fila"
    }
```

Pontos de modelagem:
- A **disponibilidade não é um campo digitado**: um exemplar está disponível se está ativo e não tem empréstimo com `returned_at IS NULL`.
- O índice único parcial `loans_one_active_per_copy (copy_id) WHERE returned_at IS NULL` garante **no banco** que um exemplar nunca tenha dois empréstimos abertos.
- O status "atrasado" é calculado (`due_date < hoje`), então não fica desatualizado.
- A multa é guardada em **centavos (inteiro)**.
- As migrations ficam em [`backend/src/db/migrations`](backend/src/db/migrations) e são aplicadas uma única vez cada (tabela `schema_migrations`).
- **Índices de busca (`pg_trgm`):** a migration `003_indices_busca.sql` habilita a extensão `pg_trgm` e cria índices GIN trigram (`gin_trgm_ops`) em `books.title` e `books.authors` (`idx_books_title_trgm` e `idx_books_authors_trgm`), o que acelera a busca parcial com `ILIKE` no acervo (Issue #10, João Vitor).

---

## 🤝 Divisão de tarefas

| Tarefa | Branch / PR | Responsável | Revisor |
|---|---|---|---|
| Estrutura do backend, banco, migrations e seed | `feature/backend-base-banco` / PR #11 | Arthur | Luiz Fernando |
| API: autenticação, acervo, exemplares e leitores | `feature/api-auth-acervo` / PR #12 | Arthur | Luiz Fernando |
| API: empréstimos, devoluções, multas, relatórios e diferenciais | `feature/api-emprestimos` / PR #13 | Arthur | Luiz Fernando |
| Testes automatizados e CI | `feature/testes-backend` / PR #14 | Arthur | João Vitor |
| Frontend (todas as telas) | `feature/frontend` / PR #15 | Arthur | Murilo |
| Docker: Dockerfiles, compose, `.env.example` | `feature/docker-ambiente` / PR #16 | Arthur | Luiz Fernando |
| README e documentação | `docs/readme` / PR #17 | Arthur | Murilo |
| Índices de busca no acervo (`pg_trgm`), Issue #10 | `feat/indices-busca-pg-trgm` / PR #18 | João Vitor | Arthur |
| Tela de edição de leitor, Issue #9 | `feature/editar-leitor` / PR #20 | Murilo | Arthur |
| Testes extras de reservas e exemplares, Issue #8 | `fernandokerico-patch-1` / PR #19 | Luiz Fernando | Arthur |

Fluxo de trabalho: veja [CONTRIBUTING.md](CONTRIBUTING.md). Quem prefere não usar o terminal pode seguir o [guia do GitHub Desktop](docs/GUIA-GITHUB-DESKTOP.md). Resumindo, não há commit direto na `main`: cada tarefa vira uma branch e um PR com pelo menos uma revisão. As tarefas ficam nas Issues do repositório.
