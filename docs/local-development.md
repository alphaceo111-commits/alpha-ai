# Local development

## Requirements
- Node.js 22 or newer
- pnpm 10.12.1
- Docker with Docker Compose (or an existing PostgreSQL 16+ database)

## 1. Install dependencies

From the repository root:

```bash
corepack enable
pnpm install
```

## 2. Start PostgreSQL

The repository includes a local database service:

```bash
docker compose up -d postgres
```

The default local connection string is:

```text
postgresql://alpha:change-this-local-password@localhost:5432/alpha_ai
```

Change the local password before sharing the machine or exposing the database port.

## 3. Apply the schema

Apply the tracked migration from the API package (the runner records applied migrations and safely skips them on subsequent runs):

```bash
pnpm --filter @alpha/api db:migrate
```

## 4. Configure the API

Create `apps/api/.env` (do not commit it):

```dotenv
DATABASE_URL=postgresql://alpha:change-this-local-password@localhost:5432/alpha_ai
JWT_SECRET=replace-with-at-least-32-random-bytes
WEB_ORIGIN=http://localhost:3000
AI_API_KEY=replace-with-provider-key
AI_MODEL=replace-with-provider-model
AI_BASE_URL=https://api.openai.com/v1
# Optional: enables email verification and password reset delivery through Resend
RESEND_API_KEY=replace-with-resend-server-key
EMAIL_FROM=ALPHA AI <auth@your-verified-domain.com>
APP_URL=http://localhost:3000
API_PORT=4000
```

Generate a suitable local JWT secret with:

```bash
openssl rand -hex 32
```

The AI key and JWT secret belong only in the API server environment. Never put them in web or mobile public environment variables.

Email verification and password recovery use single-use, 30-minute links. The API stores only SHA-256 token hashes. To enable delivery, configure `RESEND_API_KEY` and a verified sender in `EMAIL_FROM`; `APP_URL` must point to the public web app. Without these values, the endpoints return generic responses but no email is sent. The web verification and reset pages still need to be connected to these API endpoints before this is a complete user-facing flow.

## 5. Start the API and web app

In separate terminals from the repository root:

```bash
pnpm dev:api
```

```bash
pnpm dev:web
```

Open the web app at http://localhost:3000. The API health endpoint is http://localhost:4000/health.

For a physical Android or iOS device, set `EXPO_PUBLIC_API_BASE_URL` to the development computer's LAN IP address (for example, `http://192.168.1.20:4000`), not localhost. Keep the phone and computer on the same trusted network.

## 6. Verify code

```bash
pnpm typecheck
pnpm --filter @alpha/api build
pnpm --filter @alpha/web build
```

## Important
This guide starts a local development environment; it does not deploy ALPHA AI. Public launch still requires managed production services, HTTPS, secure session design, email verification and recovery, abuse controls, monitoring, automated end-to-end tests, and a security review. Do not use the sample local database password in production.
