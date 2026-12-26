# Migration readiness (Phase 0 only)

## Status

**Recommendation: Phase 1 can begin as a scoped design/implementation phase
only after stakeholders confirm the user-administration and Bills/Terms
decisions and provide disposable migration data. Do not start it automatically.
This is not a production-cutover recommendation.** The active Nest backend
is identified and its source/validation are separated from archived Express.

## Prerequisites and blockers

| Item | Current evidence / decision needed |
| --- | --- |
| Legacy business source | Retained at `migration-reference/`; no business logic removed. Static inventory complete; no legacy executable tests. |
| Bills/Terms | Retained models/repositories; no routes, controllers, services or Nest/Prisma/ETL counterpart. Business owner must decide whether to implement or explicitly retire. |
| User administration | Legacy list/update/delete are missing in Nest; registration and role policy differ. Confirm intended UX, ownership and edit/delete behavior. |
| Identity/data migration | Existing bcrypt hashes are copied without Argon2 compatibility; supplier string mappings, order dedup and product base64 need review; run ETL only with approved disposable data. |
| API consumers | No frontend checkout; route changes, Mongo IDs vs UUIDs, envelopes, dashboard shape and password reset link shape must be coordinated. |
| PostgreSQL 18 | Selected/documented major version; no live PostgreSQL 18 verification or database writes were performed. The schema check needs `DATABASE_URL` but does not connect. |
| Prisma baseline | Only manual index SQL is checked in; no initial migration SQL exists. Generate/review baseline in a disposable database before applying anything; do not run seeds or ETL against actual records. |
| Notifications | WebSocket no handshake authentication/recipient filtering; FCM optional/stub; SMTP failures logged and swallowed. Multi-instance state remains in-memory. |
| Active package advisories | Fresh npm install reported 4 high-severity advisories; dependency upgrades were not requested and were not performed. Review separately; do not treat the audit count as zero. |
| Existing configuration | Root `.env` untouched/ignored; active env template is development-only. Production config and records were not changed. Docker/Compose was not run. |

## Validation

Commands are run from `nestjs-backend/` unless noted. PostgreSQL 18, MongoDB,
MinIO and Mailpit data/records were not modified. Existing tests use mocked
Prisma/PG; the listening Supertest test is an in-process mock-backed E2E test,
not live external-service integration.

| Check | Result |
| --- | --- |
| Root wrapper lock regeneration (`npm install --package-lock-only --ignore-scripts`) | Passed; one package, zero vulnerabilities for the dependency-free wrapper. |
| Active dependency install (`npm --prefix nestjs-backend install`) | Passed; 380 audited packages and 4 high advisories reported. The unused `drizzle-orm` dependency was removed. |
| Fresh install (`npm ci`, via runtime validation) | Initial clean install failed to generate Prisma client; explicit `postinstall: prisma generate` was added, then clean-install client generation verified. |
| TypeScript build (`npm run build`) | Passed after Prisma client generation. |
| Lint (`npm run lint`) | Passed; oxlint did not report failures. |
| Unit/in-process integration/E2E tests (`npm test`) | Passed: 22 tests, 7 files. |
| Prisma validation (`npm run prisma:validate`) | Passed with disposable local `DATABASE_URL`; Prisma reports schema valid, no DB connection made. |
| HTTP startup (`npm start`, compiled entry) | `/` returned HTML; `/health` returned HTTP 200 with disconnected dependency details. No live PostgreSQL/MinIO/Mailpit verification. |
| Runtime plan (`.tsupgrader/runtime-validation/eval-plan.json`) | Passed: 6/6 assertions; build, lint, 22 tests, Prisma validation, `/` and `/health`. Initial dev probes exposed tsx decorator-metadata incompatibility; dev now builds with TypeScript and watches compiled output, independently verified on port 5108. |
| Legacy runtime, seed, ETL, migrations | Not run; would touch MongoDB/PostgreSQL or need approval and disposable data. |

## Phase 1 boundaries

1. Confirm Bills/Terms and required user-administration functionality with
   business owners; do not assume old template origin means obsolete.
2. Agree the API compatibility strategy (aliases/adapters vs client migration),
   identity and old password cutover, and order data reconciliation.
3. Generate/review a Prisma migration baseline and exercise ETL dry-run and
   data reconciliation against approved disposable copies only.
4. Add focused parity tests for the confirmed missing/partial behavior;
   validate against a real PostgreSQL 18 instance before production decisions.

No Phase 1 code, data migration, production configuration changes or database
record modifications were performed in this phase.
