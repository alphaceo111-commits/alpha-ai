# ALPHA AI — Initial Stack Decision

**Status:** Initial implementation baseline; validate in CI and revise through an architecture decision record when evidence requires it.

## Selected baseline
- **Monorepo:** pnpm workspaces and TypeScript.
- **Web:** Next.js App Router with React.
- **Mobile:** React Native CLI with native Android Gradle project; no Expo or EAS. iOS native project is not part of this Android migration.
- **API:** Fastify on Node.js, with Zod-backed shared contracts.
- **Contracts:** Shared TypeScript/Zod package to keep client and server payloads aligned.
- **CI:** GitHub Actions for install and type checking.

## Why this baseline
It shares TypeScript across web, mobile, and backend; supports native mobile builds without maintaining two separate native codebases; and keeps the API independently deployable. The API is deliberately provider-neutral.

## Deliberately not included yet
- No database or authentication provider has been selected or connected.
- No AI model credentials or provider adapters are configured.
- No payment, media generation, code execution, or autonomous tool integrations are claimed.
- No production hosting or deployment environment has been provisioned.

## Next engineering gates
1. Confirm clean dependency installation and CI type checks.
2. Add database migrations and persistence after choosing a managed PostgreSQL environment.
3. Implement identity and workspace authorization before storing user conversations.
4. Add the first model adapter behind server-side secrets, streaming, timeouts, and usage accounting.
5. Add automated tests and deployment environments before exposing production endpoints.
