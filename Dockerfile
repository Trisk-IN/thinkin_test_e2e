FROM mcr.microsoft.com/playwright:v1.66.1-noble

WORKDIR /app

# Instala dependências antes do código para aproveitar o cache do Docker.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV CI=true

CMD ["npm", "test"]
