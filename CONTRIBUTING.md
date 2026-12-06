# Como contribuir

## Regras do grupo
1. **Nada de commit direto na `main`.**
2. Cada tarefa tem uma **Issue** atribuída a alguém e vira uma **branch**:
   - `feature/<descricao-curta>` para funcionalidades (ex.: `feature/cadastro-exemplar`)
   - `fix/<descricao>` para correções
   - `docs/<descricao>` para documentação
3. Abra um **Pull Request** para a `main` e marque um colega como revisor.
4. O PR só é mergeado depois de **pelo menos 1 aprovação** de outro integrante e com o CI verde.
5. No merge, use **"Create a merge commit"**. Não use "Squash", porque isso quebra as branches que dependem do PR.
6. Cada integrante precisa ter **pelo menos 1 PR próprio mergeado** e **pelo menos 1 PR revisado com comentário**.

## Mensagens de commit
Use commits pequenos, no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/):

```
feat: cria endpoint de devolução
fix: corrige cálculo de multa no dia do vencimento
test: adiciona teste do limite de 3 empréstimos
docs: atualiza endpoints no README
chore: ajusta healthcheck do compose
```

## Passo a passo
```bash
git checkout main && git pull
git checkout -b feature/minha-tarefa
# ... código ...
git add -A && git commit -m "feat: descrição curta"
git push -u origin feature/minha-tarefa
gh pr create --fill --reviewer <usuario-do-colega>   # ou pelo site do GitHub
```

## Revisando um PR
- Rode localmente: `git fetch && git checkout <branch> && docker compose up --build`.
- Confira as regras de negócio e os códigos HTTP.
- Deixe pelo menos **um comentário útil** (dúvida, sugestão ou confirmação do que testou) e aprove.

## Rodando os testes
```bash
docker compose exec backend npm test
```
