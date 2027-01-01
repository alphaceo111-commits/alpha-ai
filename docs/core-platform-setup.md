# ALPHA AI Core Platform

## Supabase authentication and data

The web and Expo mobile clients use Supabase Auth email OTP. The clients call `signInWithOtp()` to request a code and `verifyOtp({ email, token, type: "email" })` to verify it. The API independently validates each bearer access token with Supabase Auth before handling a request.

The API accesses `profiles`, `conversations`, and `messages` through the Supabase Data API using the caller's access token. PostgreSQL Row Level Security therefore applies to every API data operation. Do not add a service-role or secret key to either client.

The Supabase project must have the ALPHA AI core migration applied. It creates:
- `profiles`, linked to `auth.users`, with a profile trigger for newly registered accounts.
- `conversations`, owned by a Supabase Auth user.
- `messages`, linked to a conversation.
- RLS policies restricting each user's data to that user.

## Environment variables

API hosting environment:
- `SUPABASE_URL`: ALPHA AI Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key. This key is not a secret, but keep it in the server environment for configuration consistency.
- `WEB_ORIGIN`: exact allowed web origin(s), comma-separated.
- `AI_API_KEY`: key for the chosen OpenAI-compatible provider; server-side only.
- `AI_MODEL`: model identifier supported by that provider.
- `AI_BASE_URL`: optional API root; defaults to `https://api.openai.com/v1`.
- `API_HOST` and `API_PORT`: optional bind settings.

Web client:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_API_BASE_URL`

Expo mobile client:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_API_BASE_URL`

Use the ALPHA AI project's URL and publishable key in the web and mobile environments. The publishable key is intended for client use. Never expose a Supabase secret/service-role key, AI provider key, or database password in client code or Git.

A physical mobile device cannot use localhost to reach a development computer. Set the API URL to the computer's LAN address during local device testing, or to the deployed HTTPS API origin.

## Supabase email template

For code-based verification, configure the Supabase **Magic Link** email template to render `{{ .Token }}` (not `{{ .ConfirmationURL }}`). Keep **Confirm email** enabled. The OTP expiry is configured in Supabase Auth settings. The application expects a six-digit email OTP.

## API endpoints

- `GET /health` — reports whether Supabase configuration is present and whether the AI provider is configured.
- `GET /v1/me` — validates the Supabase bearer token and returns the user's profile.
- `GET /v1/conversations` — lists the signed-in user's conversations.
- `GET /v1/conversations/:id/messages` — reads messages allowed by RLS.
- `POST /v1/chat` — validates the Supabase bearer token, calls the configured AI provider, and stores the user/assistant messages under RLS.

Registration, OTP delivery, OTP verification, session persistence, and sign-out are handled by Supabase Auth SDKs in the clients. The API no longer issues its own JWTs or stores application passwords.

## Legacy local PostgreSQL migrations

The files under `apps/api/migrations/` describe the earlier standalone PostgreSQL prototype. They are retained for historical/local reference and are not the schema for the Supabase-backed application. Do not apply those legacy migrations to the ALPHA AI Supabase project.

## Verification still required before public launch

- Set the real Supabase environment variables in the web, mobile, and API hosting environments.
- Run real registration, email OTP delivery, OTP verification, sign-in, sign-out, and cross-device session tests.
- Run API and client typechecks/builds with installed dependencies.
- Verify chat persistence and cross-account isolation using two real test accounts.
- Configure the production web Site URL and allowed redirect URLs in Supabase.
- Configure production API CORS origins, AI provider credentials, monitoring, and rate limits.
