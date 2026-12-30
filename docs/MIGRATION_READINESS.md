# Migration readiness and cutover status

## Current status (cross-checked 2026-12-30)

The repository restructuring is complete: root is the only active NestJS backend,
`nestjs-backend/` is absent. Current build, lint and 22 tests pass; Prisma
validation passes with a process-only `DATABASE_URL`, not a live database.
OpenAPI/client generation passes (33 paths / 46 operations / 14 schemas) but
field-level client types remain incomplete. Formatting currently flags 63 files
in this Windows checkout; the earlier eight-file result is historical. Full
and production-only audit currently return 4 high package rows / 2 advisories.
See the [audit](AUDIT_REPORT.md) for current verification and pending fixes,
and the [restructuring report](PHASE_1_REPOSITORY_RESTRUCTURING_REPORT.md)
for the historical movement.

Production/data cutover is not ready. No migration or seed was run. The business,
identity, API contract, reconciliation, and live-service decision gates below
remain applicable.

## Phase 0 verdict (historical)

This section and its evidence table record the pre-restructuring Phase 0
snapshot. References to a root wrapper and nested `nestjs-backend/` describe
that earlier state, not the current package layout.

**Historical verdict: READY FOR PHASE 1 WITH DOCUMENTED BUSINESS DECISIONS**

At the time of the Phase 0 review, Phase 1 had not started. The verdict permitted
planning/implementation preparation only under the documented decision gates;
it did not approve API changes, data migration, dependency upgrades, production
cutover, or PostgreSQL installation.

## Phase 0 evidence snapshot (historical)

| Objective | Verification |
| --- | --- |
| Git baseline | Initial `git status --short --branch` was clean on `app-modernisation`; no user changes were overwritten. No commit was created in this review. |
| Route parity | Static parser found 45 legacy declarations and 45 matrix rows; all 42 counterparts matched Nest controller methods/paths; exactly 3 are missing: list/update/delete users. Nest has 49 controller operations including additions; dev-only `/docs` and `/openapi.json` are registered separately. |
| Legacy archive | Compared all legacy business files against `HEAD^`: zero content differences and no missing files. The archived `package.json`, `package-lock.json`, `yarn.lock`, `app.js` and `server.js` are byte-content identical to pre-Phase-0 Git; all 60 archived JS files pass `node --check`. No legacy runtime/DB was started. |
| Wrapper and locks | Root `package.json` is a private wrapper with no dependencies; root lock has one root package entry. It delegates build/lint/test/Prisma/OpenAPI/ETL commands to `nestjs-backend`. Root `npm run build`, `npm run lint` and `npm run prisma:validate` passed. The archived npm lock is v3 and `children-cloud-backend`; archived Yarn lock is v1. The active npm lock resolves Prisma CLI/client `6.19.3`, matching manifest `^6.19.3`. |
| Independent Nest installation | `cd nestjs-backend; npm ci` passed, generated Prisma Client `6.19.3`, and audited 380 packages. The npm output reported 4 high package rows; no packages were changed. |
| Independent build/lint/tests | `npm run build` and `npm run lint` passed; `npm test` passed **22/22 across 7 files**. Tests mock Prisma/PG; the listening Supertest case is not a live external integration. |
| Prisma validation | Root wrapper and active package both validated the schema with a disposable `DATABASE_URL`; Prisma reports valid without connecting. No PostgreSQL installation or live verification was performed. |
| Dependency security | Full npm audit: 4 high package rows, 2 distinct CVEs; production-only `npm audit --omit=dev`: zero in that historical run. Current root rerun reports four rows in both modes; see [security review](DEPENDENCY_SECURITY_REVIEW.md). No force upgrade was applied. |
| Migration script | Reviewed statically only; not executed. The script is retained; no database records were modified. See [reconciliation contract](MONGO_POSTGRES_RECONCILIATION.md). |

## Remaining gaps and business decisions

| ID | Decision / blocker | Disposition for Phase 1 |
| --- | --- | --- |
| B1 | Three missing user operations: list, general update and delete. Old list exposes password/refresh token; old update allows un-hashed password and role edits. | Confirm whether all are required and which roles may administer others; approve safe DTOs, field-level authorization and soft-delete/FK policy. Recommended canonical paths align with existing auth role PATCH: `GET /api/v1/auth/users`, `PUT /api/v1/auth/users/:id`, `DELETE /api/v1/auth/users/:id`. No endpoint was added. |
| B2 | Bills/Terms: models and repositories exist; no routes/services/controllers, Nest module, Prisma model or ETL support. | Business owner must decide retain/archive, explicit retirement, or implement. Check actual Mongo collection/data and external consumers before deciding; no assumption of obsolescence. |
| B3 | Old `/order` overwrites supplier with manager user ID and never sets manager; `/orderNew` sets manager and preserves supplier. Both share Mongo `Order`. | Approve canonical behavior and treatment of historical misassigned records. Do not silently repair IDs or choose a supplier without evidence. |
| B4 | Identity, supplier references and images are migration blockers: bcrypt vs Argon2, supplier labels/unresolved IDs, and base64 bytes not transferred. | Choose lazy bcrypt verification/re-hash versus forced reset; approve supplier alias rules and image/object policy. No migration may start until these are resolved. |
| B5 | API client contracts differ: paths, IDs, DTOs, auth transport, list shapes, dashboard, roles and response envelopes. | Confirm client adaptation/aliases vs migration, plus role ownership and whether missing user admin endpoints must ship before client cutover. Do not implement unapproved API changes. |
| B6 | Prisma migration baseline and live data validation are absent. | Later, generate/review baseline and exercise disposable data only with approval. PostgreSQL installation/configuration is explicitly not part of this review; absence of a live PostgreSQL 18 instance is not a blocker to planning Phase 1. |
| B7 | npm has 4 high package rows (2 underlying advisories); current production-only audit also reports them. | Do not force `prisma@8.0.1`: the current Prisma 6 client is not a verified 8 counterpart; an earlier Prisma 7.10.1 check pinned vulnerable `effect@3.20.0`. Approve a compatible patch/override or major migration separately; see security review. |
| B8 | ETL currently reports false dry-run equality, silently skips/merges some records, and lacks comprehensive relationship/inventory/financial reconciliation. | Implement/verify the proposed report contract in a later authorized phase; block live execution until all critical mismatches are resolved or explicitly signed off. |
| B9 | The WebSocket is unauthenticated and broadcasts all events; idempotency is process-local and unscoped; unlinked supplier and order/advice authorization cases are unsafe. | Resolve the current [audit](AUDIT_REPORT.md) priorities and add negative tests before exposing production traffic. |

## Next-phase decision gates

1. Use the [API inventory](LEGACY_API_INVENTORY.md), [parity matrix](API_PARITY_MATRIX.md)
   and [gap register](LEGACY_FUNCTIONALITY_GAPS.md) as the source of requirements.
2. Assign owners for B1-B5 and record approvals before implementing their
   dependent API/business behavior; B2 must have an explicit disposition before
   any Bills/Terms implementation or retirement.
3. Keep follow-up API and business changes scoped to an approved task list; do not modify production
   config, execute ETL or upgrade packages as an implicit side effect.
4. Before any migration rehearsal, provide disposable Mongo/PostgreSQL datasets
   and approved read-only/reporting access; PostgreSQL installation is separate
   and not authorized by this review.
5. Use the [reconciliation contract](MONGO_POSTGRES_RECONCILIATION.md) to require
   independently measured counts, relationships, inventory and financial totals.
6. For dependency fixes, approve a compatible strategy from the
   [security review](DEPENDENCY_SECURITY_REVIEW.md), then rerun audit, Prisma
   generation/validation, build and tests. No force upgrades now.

Production cutover remains **not ready**: live PostgreSQL 18, Mongo snapshot/ETL, object storage, SMTP, client integration, and operational security remain unverified. Repository restructuring and local verification are complete, but no migration execution, database record change, PostgreSQL installation, or Docker/Compose operation was performed.
