# ALPHA AI Development Roadmap

## Phase 1 — Foundation
- [x] Product vision, architecture, and collaboration documentation.
- [x] TypeScript monorepo with web, mobile, API, and shared contracts.
- [x] GitHub Actions type-check workflow.

## Phase 2 — Core platform
- [x] PostgreSQL schema for users, conversations, and messages.
- [x] Email/password API with scrypt password hashing and signed bearer tokens.
- [x] Owner-scoped conversation and message endpoints.
- [x] Configurable OpenAI-compatible chat adapter.
- [x] Web account and chat workspace interface.
- [x] Mobile account and chat client with secure token storage.
- [ ] Apply database migration and configure real database, JWT secret, and model provider.
- [ ] Run end-to-end tests and production security review.
- [ ] Add email verification, recovery, token rotation, streaming, and usage metering.

## Phase 3 — Agent platform
- [ ] Durable task orchestration and cancellation.
- [ ] Tool registry, permissions, approvals, and audit trail.
- [ ] Research and writing workers.
- [ ] Document generation worker.

## Phase 4 — Creation and development
- [ ] Isolated code workspace and automated validation.
- [ ] Website and mobile app project workflows.
- [ ] Image, video, and audio provider integrations.
- [ ] PDF, presentation, and spreadsheet export.

## Phase 5 — JARVIS experience
- [ ] Voice input and speech output.
- [ ] User-controlled memory and personalized workspaces.
- [ ] Cross-platform mobile clients and notifications.
- [ ] Connected tools and business workflows with approval gates.

## Phase 6 — Scale and proprietary intelligence
- [ ] Evaluation datasets and model quality benchmarks.
- [ ] Cost, latency, reliability, and security hardening.
- [ ] Research feasibility of fine-tuning and training ALPHA-owned models.

A checked item means code has been committed, not necessarily deployed or production-verified. External services require credentials and environment provisioning before they can run.
