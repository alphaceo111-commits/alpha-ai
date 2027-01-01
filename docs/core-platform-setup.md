# ALPHA AI Core Platform

## Implemented in this milestone
- PostgreSQL schema for users, conversations, and messages.
- Email/password registration and login.
- Password hashing with Node.js scrypt and random per-user salts.
- Seven-day signed bearer tokens.
- User-owned conversation listing and message history.
- OpenAI-compatible chat-completions adapter configured with server-only environment variables.
- Request validation, security headers, rate limits, and conversation ownership checks.

## Server environment
Configure these values in the API hosting environment, never in client code or Git:
- DATABASE_URL: PostgreSQL connection string.
- JWT_SECRET: cryptographically random secret of at least 32 bytes.
- WEB_ORIGIN: exact allowed web origin(s), comma-separated.
- AI_API_KEY: key for the chosen OpenAI-compatible provider.
- AI_MODEL: model identifier supported by that provider.
- AI_BASE_URL: optional API root; defaults to https://api.openai.com/v1.
- API_HOST and API_PORT: optional bind settings.

## Database
Apply apps/api/migrations/0001_core.sql to a new PostgreSQL database using its SQL editor or psql. The API does not create or alter production tables at startup. Use TLS and a trusted certificate chain for hosted database connections.

## Endpoints
- GET /health — checks database and authentication configuration.
- POST /v1/auth/register — { email, password, displayName }; password minimum 12 characters.
- POST /v1/auth/login — { email, password }.
- GET /v1/me — bearer token required.
- GET /v1/conversations — bearer token required.
- GET /v1/conversations/:id/messages — owner-only.
- POST /v1/chat — bearer token and configured AI provider required; body { conversationId?, message }.

The chat adapter is currently non-streaming and OpenAI-compatible. Streaming, provider failover, token/cost metering, email verification, password recovery, refresh-token rotation, and production abuse monitoring remain future work. Do not launch publicly until these controls and automated tests are complete.
