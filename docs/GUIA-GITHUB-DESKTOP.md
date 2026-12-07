# 📘 Como fazer seu PR pelo GitHub Desktop

Guia rápido para quem vai contribuir com o projeto **Ex Libris** sem usar a linha de comando do Git.

✅ **Meta de cada integrante:** 1 PR próprio mergeado + 1 PR de colega revisado com comentário, **até 10/12**.

---

## 0. Antes de começar (só uma vez)

1. **Conta no GitHub:** quem ainda não tem, cria em <https://github.com> e manda o nome de usuário para o Arthur.
2. **Aceite o convite** do repositório `teste-tecnico-exlibris`. Ele chega por e-mail e nas notificações do GitHub.
3. **Instale o [GitHub Desktop](https://desktop.github.com).** Ao abrir, clique em **"Sign in to GitHub.com"** e autorize no navegador.
4. **Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop/)**, que serve para rodar o projeto e os testes. Não precisa fazer login: clique em **"Skip"**.
5. Para editar o código, o **[VS Code](https://code.visualstudio.com)** é recomendado.

## 1. Baixar o projeto (só uma vez)

1. No GitHub Desktop, vá em **File → Clone repository**.
2. Na aba **GitHub.com**, escolha `ArthurRibeiroHenrique/teste-tecnico-exlibris` e clique em **Clone**.

## 2. Criar a sua branch

1. No topo, clique em **Current branch** e escolha a branch de partida:
   - **`main`**, se ela já tiver as pastas `backend` e `frontend`;
   - senão, **`docs/readme`**, que é a mais completa enquanto os primeiros PRs não forem mergeados.
2. Vá em **Branch → New branch** e dê o nome da sua tarefa, por exemplo:
   - `feature/testes-reservas-exemplares` (Issue #8)
   - `feature/editar-leitor` (Issue #9)
   - `feature/indices-busca` (Issue #10)
3. Confirme em **Create branch** e depois clique em **Publish branch**.

> Nunca trabalhe direto na `main`. Confira sempre o nome que aparece em **Current branch**.

## 3. Programar e testar

1. Vá em **Repository → Open in Visual Studio Code**.
2. Faça o que a **sua Issue** pede.
3. Teste. Vá em **Repository → Open in Command Prompt** e rode:

   ```bash
   docker compose up --build -d
   docker compose exec backend npm test
   ```

   O site fica em <http://localhost:3000>. O login de teste é `bibliotecaria@biblioteca.com` / `biblio123`.

## 4. Salvar e enviar (commit + push)

1. Volte ao GitHub Desktop. A aba **Changes** mostra os arquivos alterados.
   ⚠️ **Confira a lista:** devem aparecer só os arquivos que você mexeu. Nunca envie `.env` nem a pasta `node_modules`.
2. No campo **Summary**, escreva uma mensagem curta, no padrão do [CONTRIBUTING.md](../CONTRIBUTING.md):
   - `test: adiciona teste de cancelamento de reserva`
   - `feat: cria tela de edição de leitor`
   - `feat: adiciona índices de busca no acervo`
3. Clique em **Commit to &lt;sua-branch&gt;**. Pode fazer vários commits pequenos; é até melhor.
4. Clique em **Push origin**.

## 5. Abrir o Pull Request

1. Clique em **Create Pull Request**, e o navegador abre.
2. ⚠️ **Importante:** em **base**, escolha **a mesma branch de onde você partiu** no passo 2 (`main` ou `docs/readme`). Se a base estiver errada, o PR vai mostrar o código do projeto inteiro.
3. Escreva um título e, na descrição, coloque `Closes #8` (ou `#9` ou `#10`, conforme a sua Issue).
4. Em **Reviewers**, escolha um colega e clique em **Create pull request**.
5. Se pedirem ajustes, altere o código, faça commit e push de novo. O PR se atualiza sozinho.

## 6. Revisar o PR de um colega

1. No site do GitHub, abra o repositório, vá em **Pull requests** e abra o PR.
2. Na aba **Files changed**, leia o código. Para comentar uma linha, passe o mouse sobre ela e clique no **"+"** azul.
3. Clique em **Review changes**, escreva um comentário geral (o que você conferiu ou testou), marque **Approve** e clique em **Submit review**.
4. **Não clique em "Merge".** Quem faz o merge é o Arthur, na ordem certa dos PRs.

## 7. Quando várias pessoas abrem PR ao mesmo tempo

Pode acontecer de vários colegas trabalharem ao mesmo tempo. O repositório está protegido para isso:

- A `main` **só aceita código por PR aprovado** por outra pessoa. Ninguém consegue enviar direto para ela.
- **Os PRs são mergeados um de cada vez**, pelo Arthur.
- Se dois PRs mexerem nas mesmas linhas, o GitHub **bloqueia o merge** e avisa que há conflito.
- **Comentário de revisão sem resolver** também bloqueia o merge.

**O que fazer quando outro PR foi mergeado antes do seu:**

1. Na página do seu PR, se aparecer o botão **Update branch**, clique nele. Ele traz para o seu PR o que entrou antes.
2. No GitHub Desktop, clique em **Fetch origin** e depois em **Pull origin**, e rode os testes de novo (`docker compose exec backend npm test`).
3. Se aparecer **"This branch has conflicts"**, não tente resolver sozinho no site: avise o Arthur.

> Para diminuir conflitos, mexa **só nos arquivos da sua Issue**.

## 8. Se algo der errado

Fique tranquilo: **nada se perde**. O Git guarda todo o histórico, e o grupo mantém cópias de segurança.

| Situação | O que fazer |
|---|---|
| Fiz commit errado e **ainda não dei push** | No GitHub Desktop: **History** → clique com o botão direito no commit → **Undo commit**. |
| Já dei push, mas o **PR ainda não foi mergeado** | Corrija o código, faça um novo commit e dê push. O PR se atualiza. Ou feche o PR e comece de novo. |
| Um **PR errado foi mergeado** | Avise o Arthur. Na página do PR mergeado há o botão **Revert**, que cria um PR desfazendo a mudança. |
| Apaguei ou baguncei uma branch | Avise o Arthur. Existem tags `backup/...` no repositório e uma cópia completa fora do GitHub. |

Nunca use **force push** nem apague branches dos colegas.
