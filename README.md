# Thinkin E2E

Suíte Playwright para os repositórios `thinkin-frontend` e `thinkin-backend`.

## Executar

Com o frontend e a API já iniciados:

```bash
cp .env.example .env
npm test
```

O Playwright carrega `.env` automaticamente. Para executar sem arquivo, use o formato abaixo, sem barras invertidas:

```bash
export FRONTEND_URL=http://localhost:3000
export API_BASE_URL=http://localhost:3333
npm test
```

### API real de autenticação

O teste de login usa `POST /auth/login` com `E2E_LOGIN` e `E2E_PASSWORD`. O reset usa `E2E_LOGIN` e, por padrão, aplica `E2E_PASSWORD` como nova senha. Ele altera a senha do usuário no STG.

```bash
npx playwright test login.spec.ts -g "API real"
npx playwright test recovery.spec.ts -g "API real"
```

Para executar o CRUD de covers pela API real:

```bash
npx playwright test covers.spec.ts -g "API real"
```

Os testes criam registros com título único e removem os registros criados ao final. Por padrão, todos os módulos usam `E2E_LOGIN` e `E2E_PASSWORD`.

## Executar no Docker

Construa e execute a suíte usando a imagem oficial do Playwright:

```bash
cp .env.example .env
docker compose run --rm e2e
```

O compose assume que o frontend está em `3000` e a API em `3333` na máquina host. Se eles estiverem em containers da mesma rede, altere o `.env` para os nomes dos serviços, por exemplo `http://frontend:3000` e `http://backend:3333`.

Para gerar a imagem separadamente:

```bash
docker compose build
docker compose run --rm e2e
```

O relatório fica em `playwright-report/`; abra-o com `npm run report` após uma execução local ou publique essa pasta como artefato no CI.

Para executar somente a suíte de um produto:

```bash
npx playwright test frontend.smoke.spec.ts
npx playwright test backend.health.spec.ts
```

Os testes de health são marcados como `skipped` quando `API_BASE_URL` não está definida. Nenhuma credencial é armazenada no projeto; os fluxos autenticados devem receber credenciais de teste por variáveis de ambiente quando forem adicionados.

## Estrutura por módulos

```text
thinkin-e2e/
├── modules/
│   └── auth/
│       ├── pages/login.page.ts
│       ├── login.spec.ts
│       └── session.spec.ts
└── backend/backend.health.spec.ts
```

## Escopo atual

- Módulo `auth`: login público, validações, recuperação de senha e proteção de sessão.
- Validação client-side de e-mail e senha.
- Redirecionamento de rota protegida sem sessão.
- Acesso público à recuperação de senha.
- Liveness (`/health`, `/live`) e readiness (`/ready`) da API.

O cadastro público não existe no frontend atual. O cadastro administrativo de usuários fica em `/team/users`; ele será criado em um módulo separado, usando usuário QA e limpeza/seed controlados para não alterar dados reais.
