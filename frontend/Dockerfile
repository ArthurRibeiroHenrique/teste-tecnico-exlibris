# Etapa 1: build da aplicação React (Vite)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# Etapa 2: Nginx servindo os arquivos estáticos e repassando /api para o backend
FROM nginx:1.27-alpine
# O template é processado com envsubst na subida (substitui ${BACKEND_URL})
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
ENV BACKEND_URL=http://backend:8080
EXPOSE 80
