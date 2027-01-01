# Contributing to ALPHA AI

## Team responsibilities
- Founder / product owner: sets priorities, approves product direction, and makes release decisions.
- ChatGPT: architecture support, specifications, implementation assistance, testing strategy, and review.
- Claude: implementation assistance, debugging, refactoring, and code review.

AI tools are collaborators, not GitHub identities or autonomous maintainers. The repository owner remains accountable for permissions, reviews, merges, and releases.

## Branch and pull request workflow
1. Keep main releasable.
2. Use focused branches such as feat/model-router or fix/task-cancellation.
3. Make small, reviewable commits.
4. Run formatting, linting, type checks, unit tests, and relevant integration tests.
5. Open a pull request with summary, test evidence, risks, and screenshots where relevant.
6. Do not merge failing checks or commit secrets or private user data.

## Secrets
Use local environment files excluded from Git and the deployment platform secret manager. Commit only a sanitized .env.example with placeholder names. Rotate any credential accidentally exposed.

## Definition of done
A change includes tests and documentation where applicable, has no known critical security issue, and accurately distinguishes implemented behavior from planned integrations.
