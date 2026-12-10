FROM node:22-alpine

WORKDIR /app

# Instala dependências primeiro (aproveita cache do Docker).
# Inclui as devDependencies para permitir rodar os testes dentro do container:
#   docker compose exec backend npm test
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force

COPY src ./src
COPY tests ./tests

ENV NODE_ENV=production \
    PORT=8080

EXPOSE 8080

# Roda como usuário sem privilégios
USER node

# Na subida: aplica migrations, carrega seed (se o banco estiver vazio) e inicia a API
CMD ["node", "src/server.js"]
