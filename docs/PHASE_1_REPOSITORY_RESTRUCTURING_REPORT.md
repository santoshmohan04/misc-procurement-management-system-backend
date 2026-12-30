# Final Repository Restructuring Report

Report date: 2026-12-28
Scope: Move the active NestJS backend from `nestjs-backend/` to repository root and verify the resulting repository.

This is the retained historical movement record. The separate pre-move
inspection and redundant codebase overview were removed in the 2026-12-30
cross-check; this report retains the complete movement mapping, and
[the legacy inventory](LEGACY_API_INVENTORY.md) covers legacy behavior.
See [the current audit](AUDIT_REPORT.md) and [readiness](MIGRATION_READINESS.md)
for current validation and pending work. The historical eight-file formatting
result and the earlier documentation-retention decision are not current claims.

## 1. Executive summary

The repository root is the only active NestJS backend. Source, Prisma, scripts, tests, generated API types, OpenAPI, package configuration, and backend tooling are at root. The old `nestjs-backend/` directory has been removed. Its PostgreSQL 17 Compose example was retained unchanged at `docs/historical/backend-compose.postgres17.yml`. `migration-reference/` remains intact as the archived Express/Mongoose application.

The root package and lockfile are the active NestJS manifests. Root install, generation, build, lint, tests, OpenAPI export, client generation, and development startup were exercised. Structural migration checks pass. Formatting reports existing violations, npm reported four high severity advisories, and client generation retains generic response/schema types; details appear below. No business behavior, dependency version, Prisma schema, or migration logic was changed.

## 2. Initial repository state

### Git baseline

At the Phase 1 inspection start:

- Branch: `app-modernisation`, tracking `origin/app-modernisation`.
- HEAD: `9f56ada Phase 0: Repository Cleanup and Migration Readiness`.
- Modified tracked files: `.github/modernize/rearchitecture/artifacts/spec.md`, `README.md`, `docs/API_PARITY_MATRIX.md`, `docs/LEGACY_API_INVENTORY.md`, `docs/LEGACY_FUNCTIONALITY_GAPS.md`, `docs/MIGRATION_READINESS.md`, and `docs/REPOSITORY_STRUCTURE.md`.
- Untracked files: `docs/DEPENDENCY_SECURITY_REVIEW.md` and `docs/MONGO_POSTGRES_RECONCILIATION.md`.
- Deleted files: none.

These changes were preserved. At Phase 2 entry, Git showed a clean working tree at a later HEAD, indicating the initial changes had entered history before the move. The final HEAD observed during Phase 7 was `799523c`.

### Original package configuration

The original root `package.json` was a private wrapper named `misc-procurement-management-system-repository@2.0.0`; it declared no application dependencies and delegated commands with `npm --prefix nestjs-backend`. Its `postinstall` recursively installed the nested backend. The root lockfile was lockfile v3 and contained only the wrapper package record.

The nested active manifest was `misc-procurement-management-system-backend@2.0.0`, private ESM (`type: module`), with the application scripts and dependencies listed in section 4. Its lockfile was also v3. Neither manifest declared `engines.node` or `engines.npm`; README documented supported Node versions.

## 3. File movement report

### Directories moved

- `nestjs-backend/src/` → `src/` (52 tracked files).
- `nestjs-backend/prisma/` → `prisma/` (4 tracked files).
- `nestjs-backend/scripts/` → `scripts/` (3 tracked files).
- `nestjs-backend/test/` → `test/` (7 tracked files).
- `nestjs-backend/generated/` → `generated/` (1 tracked file).

### Complete tracked backend file mapping

The following is the full list of the 79 tracked files that were present under `nestjs-backend/` at the Phase 1 baseline and their final destinations/actions.

| Original path | Final path | Action |
| --- | --- | --- |
| `nestjs-backend/.env.example` | `.env.example` | Move |
| `nestjs-backend/.oxlintrc.json` | `.oxlintrc.json` | Move |
| `nestjs-backend/.prettierignore` | `.prettierignore` | Move |
| `nestjs-backend/.prettierrc` | `.prettierrc` | Move |
| `nestjs-backend/.tsupgrader/runtime-validation/eval-plan.json` | `.tsupgrader/runtime-validation/eval-plan.json` | Move |
| `nestjs-backend/docker-compose.yml` | `docs/historical/backend-compose.postgres17.yml` | Retain as historical file (content hash preserved) |
| `nestjs-backend/docs/CLIENT_GENERATION.md` | `docs/CLIENT_GENERATION.md` | Merge into root docs |
| `nestjs-backend/generated/api-types.ts` | `generated/api-types.ts` | Move |
| `nestjs-backend/openapi.json` | `openapi.json` | Move |
| `nestjs-backend/package-lock.json` | `package-lock.json` | Replace root wrapper lockfile |
| `nestjs-backend/package.json` | `package.json` | Replace root wrapper manifest |
| `nestjs-backend/prisma/README.md` | `prisma/README.md` | Move |
| `nestjs-backend/prisma/migrations/manual_search_indexes.sql` | `prisma/migrations/manual_search_indexes.sql` | Move |
| `nestjs-backend/prisma/schema.prisma` | `prisma/schema.prisma` | Move |
| `nestjs-backend/prisma/seed.ts` | `prisma/seed.ts` | Move |
| `nestjs-backend/scripts/dev.mjs` | `scripts/dev.mjs` | Move |
| `nestjs-backend/scripts/generate-clients.mjs` | `scripts/generate-clients.mjs` | Move |
| `nestjs-backend/scripts/migrate-mongo-to-postgres.ts` | `scripts/migrate-mongo-to-postgres.ts` | Move |
| `nestjs-backend/src/app.module.ts` | `src/app.module.ts` | Move |
| `nestjs-backend/src/auth/auth.controller.ts` | `src/auth/auth.controller.ts` | Move |
| `nestjs-backend/src/auth/auth.dto.ts` | `src/auth/auth.dto.ts` | Move |
| `nestjs-backend/src/auth/auth.module.ts` | `src/auth/auth.module.ts` | Move |
| `nestjs-backend/src/auth/auth.service.ts` | `src/auth/auth.service.ts` | Move |
| `nestjs-backend/src/auth/auth.types.ts` | `src/auth/auth.types.ts` | Move |
| `nestjs-backend/src/auth/decorators/current-user.decorator.ts` | `src/auth/decorators/current-user.decorator.ts` | Move |
| `nestjs-backend/src/auth/decorators/public.decorator.ts` | `src/auth/decorators/public.decorator.ts` | Move |
| `nestjs-backend/src/auth/decorators/roles.decorator.ts` | `src/auth/decorators/roles.decorator.ts` | Move |
| `nestjs-backend/src/auth/guards/jwt-auth.guard.ts` | `src/auth/guards/jwt-auth.guard.ts` | Move |
| `nestjs-backend/src/auth/guards/roles.guard.ts` | `src/auth/guards/roles.guard.ts` | Move |
| `nestjs-backend/src/auth/guards/supplier-ownership.guard.ts` | `src/auth/guards/supplier-ownership.guard.ts` | Move |
| `nestjs-backend/src/common/decorators/raw-response.decorator.ts` | `src/common/decorators/raw-response.decorator.ts` | Move |
| `nestjs-backend/src/common/filters/all-exceptions.filter.ts` | `src/common/filters/all-exceptions.filter.ts` | Move |
| `nestjs-backend/src/common/interceptors/idempotency.interceptor.ts` | `src/common/interceptors/idempotency.interceptor.ts` | Move |
| `nestjs-backend/src/common/interceptors/response.interceptor.ts` | `src/common/interceptors/response.interceptor.ts` | Move |
| `nestjs-backend/src/config/env.ts` | `src/config/env.ts` | Move |
| `nestjs-backend/src/dashboard/dashboard.controller.ts` | `src/dashboard/dashboard.controller.ts` | Move |
| `nestjs-backend/src/dashboard/dashboard.module.ts` | `src/dashboard/dashboard.module.ts` | Move |
| `nestjs-backend/src/dashboard/dashboard.service.ts` | `src/dashboard/dashboard.service.ts` | Move |
| `nestjs-backend/src/database/database.module.ts` | `src/database/database.module.ts` | Move |
| `nestjs-backend/src/database/prisma.service.ts` | `src/database/prisma.service.ts` | Move |
| `nestjs-backend/src/delivery-advices/delivery-advices.controller.ts` | `src/delivery-advices/delivery-advices.controller.ts` | Move |
| `nestjs-backend/src/delivery-advices/delivery-advices.module.ts` | `src/delivery-advices/delivery-advices.module.ts` | Move |
| `nestjs-backend/src/delivery-advices/delivery-advices.service.ts` | `src/delivery-advices/delivery-advices.service.ts` | Move |
| `nestjs-backend/src/health/health.controller.ts` | `src/health/health.controller.ts` | Move |
| `nestjs-backend/src/health/health.module.ts` | `src/health/health.module.ts` | Move |
| `nestjs-backend/src/main.ts` | `src/main.ts` | Move |
| `nestjs-backend/src/notifications/notifications.gateway.ts` | `src/notifications/notifications.gateway.ts` | Move |
| `nestjs-backend/src/notifications/notifications.interfaces.ts` | `src/notifications/notifications.interfaces.ts` | Move |
| `nestjs-backend/src/notifications/notifications.module.ts` | `src/notifications/notifications.module.ts` | Move |
| `nestjs-backend/src/notifications/notifications.service.ts` | `src/notifications/notifications.service.ts` | Move |
| `nestjs-backend/src/openapi-export.ts` | `src/openapi-export.ts` | Move |
| `nestjs-backend/src/openapi.ts` | `src/openapi.ts` | Move |
| `nestjs-backend/src/orders/orders.controller.ts` | `src/orders/orders.controller.ts` | Move |
| `nestjs-backend/src/orders/orders.module.ts` | `src/orders/orders.module.ts` | Move |
| `nestjs-backend/src/orders/orders.service.ts` | `src/orders/orders.service.ts` | Move |
| `nestjs-backend/src/payments/payments.controller.ts` | `src/payments/payments.controller.ts` | Move |
| `nestjs-backend/src/payments/payments.module.ts` | `src/payments/payments.module.ts` | Move |
| `nestjs-backend/src/payments/payments.service.ts` | `src/payments/payments.service.ts` | Move |
| `nestjs-backend/src/products/products.controller.ts` | `src/products/products.controller.ts` | Move |
| `nestjs-backend/src/products/products.module.ts` | `src/products/products.module.ts` | Move |
| `nestjs-backend/src/products/products.service.ts` | `src/products/products.service.ts` | Move |
| `nestjs-backend/src/suppliers/suppliers.controller.ts` | `src/suppliers/suppliers.controller.ts` | Move |
| `nestjs-backend/src/suppliers/suppliers.module.ts` | `src/suppliers/suppliers.module.ts` | Move |
| `nestjs-backend/src/suppliers/suppliers.service.ts` | `src/suppliers/suppliers.service.ts` | Move |
| `nestjs-backend/src/system/system.controller.ts` | `src/system/system.controller.ts` | Move |
| `nestjs-backend/src/system/system.module.ts` | `src/system/system.module.ts` | Move |
| `nestjs-backend/src/system/system.service.ts` | `src/system/system.service.ts` | Move |
| `nestjs-backend/src/uploads/uploads.controller.ts` | `src/uploads/uploads.controller.ts` | Move |
| `nestjs-backend/src/uploads/uploads.module.ts` | `src/uploads/uploads.module.ts` | Move |
| `nestjs-backend/src/uploads/uploads.service.ts` | `src/uploads/uploads.service.ts` | Move |
| `nestjs-backend/test/app.spec.ts` | `test/app.spec.ts` | Move |
| `nestjs-backend/test/auth.spec.ts` | `test/auth.spec.ts` | Move |
| `nestjs-backend/test/e2e/app.e2e-spec.ts` | `test/e2e/app.e2e-spec.ts` | Move |
| `nestjs-backend/test/procurement.spec.ts` | `test/procurement.spec.ts` | Move |
| `nestjs-backend/test/unit/auth.service.spec.ts` | `test/unit/auth.service.spec.ts` | Move |
| `nestjs-backend/test/unit/orders.service.spec.ts` | `test/unit/orders.service.spec.ts` | Move |
| `nestjs-backend/test/unit/ownership.guard.spec.ts` | `test/unit/ownership.guard.spec.ts` | Move |
| `nestjs-backend/tsconfig.json` | `tsconfig.json` | Move |
| `nestjs-backend/vitest.config.ts` | `vitest.config.ts` | Move |

### Documentation merged or updated

- Moved `nestjs-backend/docs/CLIENT_GENERATION.md` to `docs/CLIENT_GENERATION.md`; no destination collision existed.
- Updated root `README.md` to document root-based commands and paths.
- Updated `docs/REPOSITORY_STRUCTURE.md` to document root ownership and the historical Compose location.
- Updated active source-path references in `docs/LEGACY_API_INVENTORY.md`, `docs/LEGACY_FUNCTIONALITY_GAPS.md`, and `docs/MONGO_POSTGRES_RECONCILIATION.md`.
- Updated historical architecture/audit headings to say their nested layout describes the state at the time of writing.
- Updated machine-readable source locations in `.github/modernize/rearchitecture/artifacts/` to root-relative paths.
- Updated `.gitignore` for root environment examples and runtime paths.
- Consolidated this report with all phase evidence.

### Replaced, deleted, excluded, and retained

**Files replaced:** Root `package.json` and `package-lock.json` were replaced by the nested active manifest pair. Before removing nested copies, SHA-256 checks confirmed byte-for-byte equality. No dependency ranges were upgraded.

**Files deleted or removed:** Root `node_modules/` was deleted before moving the backend, then root `npm ci` regenerated it. Nested `node_modules/`, compiled `nestjs-backend/dist/`, duplicate nested package manifests, and empty `nestjs-backend/` directories were removed after payload verification. The unused temporary `standalone-result.json` and generated root `dist/` from an earlier verification were cleaned. No active source or tracked generated API asset was deleted.

**Excluded from movement:** Neither `node_modules/` tree was moved. `dist/`, `coverage/`, caches, and temporary runtime output were excluded from source movement. The tracked tsupgrader plan was moved to root; disposable standalone runtime output was removed. Root `.env` and all of `migration-reference/` were excluded from edits.

**Retained:** `migration-reference/` and its source/manifests/assets remain. Root `.env` remains local and ignored. `openapi.json`, `generated/api-types.ts`, and `.tsupgrader/runtime-validation/eval-plan.json` remain tracked. The PostgreSQL 17 Compose file is retained byte-for-byte as `docs/historical/backend-compose.postgres17.yml`, clearly marked non-authoritative.

## 4. Package configuration

Root `package.json` and `package-lock.json` identify `misc-procurement-management-system-backend@2.0.0`. Root scripts are the direct active scripts: `postinstall`, `dev`, `build`, `start`, `lint`, `format`, `format:check`, `test`, `test:watch`, `openapi:export`, `prisma:generate`, `prisma:validate`, `prisma:seed`, `migrate:mongo`, and `clients:generate`. No wrapper script references the former nested path.

Declared direct dependencies:

`@aws-sdk/client-s3 ^3.1197.0`, `@aws-sdk/s3-request-presigner ^3.1197.0`, `@fastify/cookie ^11.1.6`, `@fastify/cors ^11.4.3`, `@fastify/helmet ^13.2.1`, `@nestjs/common ^12.7.6`, `@nestjs/config ^12.1.2`, `@nestjs/core ^12.7.6`, `@nestjs/platform-fastify ^12.7.6`, `@nestjs/platform-ws ^12.7.6`, `@nestjs/swagger ^12.2.0`, `@nestjs/terminus ^12.2.1`, `@nestjs/throttler ^6.8.0`, `@nestjs/websockets ^12.7.6`, `@prisma/client ^6.19.3`, `@scalar/nestjs-api-reference ^1.2.51`, `argon2 ^0.45.3`, `jsonwebtoken ^9.0.3`, `nestjs-pino ^5.3.2`, `nodemailer ^11.3.0`, `pdfkit ^0.21.0`, `pg ^8.23.1`, `pino-http ^11.0.0`, `reflect-metadata ^0.2.2`, `rxjs ^7.8.2`, `ws ^8.23.4`, and `zod ^4.6.7`.

Declared devDependencies:

`@nestjs/testing ^12.7.6`, `@types/jsonwebtoken ^9.0.10`, `@types/node ^26.6.12`, `@types/nodemailer ^8.0.2`, `@types/pdfkit ^0.17.7`, `@types/pg ^8.23.1`, `@types/supertest ^7.2.1`, `@types/ws ^8.18.2`, `@vitest/coverage-v8 ^5.1.2`, `mongodb ^8.0.0`, `openapi-typescript ^7.13.0`, `oxlint ^1.99.0`, `pino-pretty ^13.2.0`, `prettier ^3.10.3`, `prisma ^6.19.3`, `supertest ^7.3.2`, `tsx ^4.23.16`, `typescript ^7.1.2`, `vite ^8.4.6`, and `vitest ^5.1.2`.

`mongodb` remains for the migration utility. No direct Express or Mongoose dependency is active at root. Prisma CLI and Client resolved aligned at `6.19.3`.

Runtime used for verification: Node.js `v24.15.0`, npm `11.12.1`. The manifest does not machine-declare engines; README documents Node `20.19+`, `22.12+`, or `24+`.

## 5. Environment safety

- Root `.env` is ignored and untracked. It remains 609 bytes, matching initial inspection, and no phase command wrote it. Its values were never printed.
- Root `.env.example` is tracked and line-for-line equal to the active backend baseline. All 23 names in `src/config/env.ts` are present.
- `MONGODB_URI` and `UI_SEED_PASSWORD` are auxiliary optional script variables with defaults/fallbacks; they are not central schema requirements and are not listed in `.env.example`. No conflicting names were found.
- No production environment was changed. `.env` was not committed.

## 6. Configuration updates

- **TypeScript:** NodeNext module and resolution, ESM package type, ES2023 target, root `src`, `dist` output, strict typing, and decorator metadata remain intact. No aliases are configured or needed.
- **Vitest:** Root test patterns include `test/**/*.spec.ts` and `test/**/*.e2e-spec.ts`; Node environment and V8 coverage remain configured.
- **Prisma:** Root `prisma/schema.prisma`, scripts, seed, manual SQL, and migration utility use root paths. Schema definitions and migration logic were not changed.
- **OpenAPI:** Export writes root `openapi.json` from the root working directory.
- **Client generation:** Reads root `openapi.json` and writes `generated/api-types.ts`.
- **GitHub Actions:** No `.github/workflows/` directory or deployment workflow exists. Modernization artifacts now use root-relative source locations.
- **Husky:** `.husky/` contains only runtime shims; no active hook or `prepare` script exists.
- **README/docs:** Root instructions and links use root paths; historical docs are labeled. PostgreSQL 18 is the selected active major version. The PostgreSQL 17 Compose file is documented only as historical.
- **Git ignore:** Ignores node_modules, dist/build/coverage, cache directories, logs, `.env` and `.env.*`; `.env.example` remains trackable. Existing project-specific rules were preserved.

## 7. Verification evidence

| Check | Result | Evidence |
| --- | --- | --- |
| `npm ci` | PASS | Root install completed; 379 packages added, 380 audited. Four high-severity advisories reported. |
| Prisma generate | PASS | `npm run prisma:generate` generated Prisma Client v6.19.3 at root. |
| Prisma validate | PASS WITH ENVIRONMENT CONDITION | Direct invocation failed P1012 because local `.env` lacks `DATABASE_URL`; rerun with process-only placeholder URL passed. No DB connection was made. |
| Build | PASS | `npm run build` exited 0; TypeScript emitted `dist/main.js` and `dist/openapi-export.js`. |
| Lint | PASS | `npm run lint` exited 0 (`oxlint src test`). |
| Tests | PASS | `npm test`: 7 files passed; 22 tests passed, 0 failed, 0 skipped. Pools and Prisma providers are mocked; no live PostgreSQL test. |
| Format check | FAIL | `npm run format:check` reports 8 files: `src/auth/auth.service.ts`, `src/common/interceptors/response.interceptor.ts`, `src/dashboard/dashboard.service.ts`, `src/delivery-advices/delivery-advices.service.ts`, `src/main.ts`, `src/notifications/notifications.interfaces.ts`, `src/orders/orders.service.ts`, `src/system/system.service.ts`. No format write was run. |
| OpenAPI export | PASS | `npm run openapi:export`; output parses as OpenAPI 3.0.0 with 33 paths, 46 operations, and 14 schemas. Coverage matched the previous asset. |
| Client generation | PASS WITH LIMITATION | `npm run clients:generate`; 33 path entries and 14 schema entries generated, increasing previous asset coverage. Response types remain `unknown`; schema types remain `Record<string, unknown>`. |
| Application startup | PASS | Root `npm run dev` initialized Nest/Fastify, registered routes, and local `GET /` returned HTTP 200. Server was stopped. No health or DB connectivity claim. |
| Legacy preservation | PASS | `git diff -- migration-reference` empty; no status changes under archive. |
| Old path references | PASS | No matches in active source, scripts, package/config, workflows, or hooks. Remaining matches are historical docs listed below. |

## 8. Outstanding issues

### Structural migration blockers

None found. The root contains all active backend source/configuration, the nested backend directory is absent, and the archived application remains intact.

### Pre-existing backend issues

- Formatting check remains red for the 8 listed TypeScript files. No source formatting was changed to force a pass.
- Four high-severity npm advisories were reported. No audit fix or package upgrade was run.
- The client generator emits generic response/schema types. It is not a full field-level typed client generator.
- Direct Prisma validation requires `DATABASE_URL`; the local `.env` omits it. Schema validation passed with a process-only placeholder. Add a safe local value if direct validation without an override is required.

### External dependency limitations

No live PostgreSQL, MinIO, or Mailpit availability was verified. Tests use mocks. The development server startup did not call `/health`.

### Optional improvements

- Consider using `openapi-typescript` in the client generation script if stronger generated types are required; this would be a separate generator change.
- Consider declaring supported Node engines in `package.json`; current support is documented in README only.
- The archive Compose file targets PostgreSQL 17 and is intentionally historical/non-authoritative.

### Historical references

At the time of this report, old nested paths remained only in historical documentation: `docs/ARCHITECTURE.md`, `docs/CODEBASE_OVERVIEW.md`, `docs/AUDIT_REPORT.md`, `docs/PHASE_1_REPOSITORY_INSPECTION.md`, and this report. The 2026-12-30 cross-check removed the overview and inspection and rewrote architecture/audit as current root documentation. No active configuration depends on these historical paths.

## 9. Final acceptance criteria

Final `git status --short --branch` after report update:

```text
## app-modernisation...origin/app-modernisation
 M docs/PHASE_1_REPOSITORY_RESTRUCTURING_REPORT.md
```

`git diff --check` exits successfully; Git may print its Windows LF-to-CRLF normalization notice for this report.


| Criterion | Status | Evidence |
| --- | --- | --- |
| Root is the only active NestJS backend | PASS | Root source/config present; nested directory absent. |
| `nestjs-backend/` removed | PASS | Final filesystem check returned absent. Historical Compose file preserved under `docs/historical/`. |
| Root manifests authoritative | PASS | Both root manifests identify the active backend; no nested backend manifests. |
| `npm ci` succeeds from root | PASS | 379 packages added; postinstall generated Prisma Client. |
| Build, lint, tests, Prisma validation pass | PASS WITH CONDITIONS | Build/lint/tests passed; Prisma validate passed with process-only `DATABASE_URL` because local `.env` lacks the variable. |
| Active scripts no longer reference old path | PASS | Repository search found none in active code/config/workflows/hooks. |
| `migration-reference/` remains intact | PASS | Git diff and status under that path are empty. |
| Existing root `.env` preserved | PASS | Still ignored/untracked and 609 bytes; no values exposed. |
| No Docker operations | PASS | None run. |
| No database records modified | PASS | No connection, migration, seed, ETL, or health check was run against a live DB. |
| No dependency upgrades | PASS | `npm ci` used the root lockfile; manifests/lock unchanged. |
| No AWS deployment | PASS | None run. |
| No Git commit or push by the assistant | PASS WITH HISTORY NOTE | No commit/push command was issued by the assistant. HEAD was observed to advance between phases (`9f56ada` → `e705ab1` → `799523c`); the source of those intervening commits is not established by this work log. |

## 10. Final verdict

**PASS WITH CONDITIONS**

The root backend restructuring is complete and all required structural checks passed. Before the next phase, decide whether to address the 8 formatting violations, review the 4 high-severity dependency advisories without automatic upgrades, and decide whether generic client generation is acceptable. Supply a safe `DATABASE_URL` for direct Prisma validation if desired. No structural migration blocker remains. The assistant did not commit or push; observed HEAD advances between phases are recorded above rather than attributed.
## Documentation crosscheck (2026-12-28)

The docs named in the user request were reviewed against the root package, source, scripts, Prisma schema, generated assets, current path layout, and Phase 6 verification evidence. No document was removed because each retained file has a distinct operational, migration, parity, security, or historical purpose.

- `README.md`: corrected setup to use `npm ci` and safe `.env` creation that does not overwrite an existing local file.
- `CLIENT_GENERATION.md`: corrected the description of the custom generator, recorded its generic output limitation, and noted that the locked `openapi-typescript` CLI currently fails at startup under the installed toolchain. Orval remains an explicitly optional, unpinned alternative.
- `MIGRATION_READINESS.md`: added current root-restructuring status and retained the earlier Phase 0 verdict/evidence as a labeled historical snapshot. Business and production cutover gates remain open.
- `DEPENDENCY_SECURITY_REVIEW.md`: labeled detailed audit rows as Phase 0 evidence and recorded the later `npm ci` advisory count without treating the old advisory details as a fresh audit.
- `REPOSITORY_STRUCTURE.md`: corrected the generated asset note to reflect Phase 6 OpenAPI export/client regeneration and the historical Compose location.
- `API_PARITY_MATRIX.md` and `LEGACY_API_INVENTORY.md`: retained their static-source scope. Their 45 legacy operations, 42 implemented counterparts, 3 missing user operations, and 49 controller-decorator count match the current documented/static route evidence; they do not claim live data parity.
- `LEGACY_FUNCTIONALITY_GAPS.md` and `MONGO_POSTGRES_RECONCILIATION.md`: retained as business-gap and proposed ETL control documents. No ETL or live migration was performed.
- `ARCHITECTURE.md`, `CODEBASE_OVERVIEW.md`, and `AUDIT_REPORT.md`: retained as historical snapshots; their Express-era and nested-layout material is explicitly labeled historical.
- `PHASE_1_REPOSITORY_INSPECTION.md`: retained as the dated pre-move inspection record with a historical-snapshot notice and later execution record.
- This restructuring report remains the current consolidated evidence record.

No application source or behavior was changed as part of this documentation crosscheck.

### Working tree after documentation crosscheck

Final `git status --short --branch` after this review:

```text
## app-modernisation...origin/app-modernisation
 M README.md
 M docs/CLIENT_GENERATION.md
 M docs/DEPENDENCY_SECURITY_REVIEW.md
 M docs/MIGRATION_READINESS.md
 M docs/PHASE_1_REPOSITORY_RESTRUCTURING_REPORT.md
 M docs/REPOSITORY_STRUCTURE.md
```

No document was deleted during that dated cross-check. No application source, package manifest, lockfile, Prisma schema, migration script, or legacy archive file changed during it. The 2026-12-30 review subsequently removed the redundant overview and pre-move inspection; README documentation links were updated accordingly. The active-code/config search for `nestjs-backend/` remains empty; historical report references are intentional.
