# Phase 1 Repository Inspection and Backend Migration Plan

This Phase 1 inspection is a historical snapshot; paths and repository state in its inspection/movement sections describe the pre-Phase-2 layout and are retained as migration evidence.

Inspection date: 2026-12-27
Scope: Read-only inspection of the active repository. This report is the sole requested phase artifact. No existing project file was edited, moved, deleted, installed, or regenerated during inspection.

## 1. Current repository structure

Top-level tracked/project areas observed:

- `.github/modernize/`: modernization artifacts and agent runtime hooks; no `.github/workflows/` directory exists.
- `.husky/`: Husky runtime files only (`_.gitignore`, `_/husky.sh`); no active hook scripts were found.
- `docs/`: repository, legacy API, parity, gap, readiness, reconciliation, security, and historical architecture/audit documentation.
- `migration-reference/`: retained Express/Mongoose reference application, its source areas, manifests, and lockfiles. Preserve this directory and its contents.
- `nestjs-backend/`: active NestJS project, described in the movement table below.
- Root `.env`, `.gitignore`, `README.md`, `LICENCE`, and root package manifests.
- Root `node_modules/` exists. `nestjs-backend/node_modules/` and `nestjs-backend/dist/` also exist. These are runtime/install output, not migration payload.

Nested backend tracked inventory (excluding installed dependencies and `dist/`):

- Root files: `.env.example`, `.oxlintrc.json`, `.prettierignore`, `.prettierrc`, `docker-compose.yml`, `openapi.json`, `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`.
- `.tsupgrader/runtime-validation/eval-plan.json` (tracked). Other runtime-validation files are ignored/untracked runtime content.
- `docs/CLIENT_GENERATION.md`.
- `generated/api-types.ts` (tracked generated client types; preserve).
- `prisma/README.md`, `prisma/schema.prisma`, `prisma/seed.ts`, `prisma/migrations/manual_search_indexes.sql`.
- `scripts/dev.mjs`, `scripts/generate-clients.mjs`, `scripts/migrate-mongo-to-postgres.ts`.
- `src/`: `app.module.ts`, `main.ts`, `openapi.ts`, `openapi-export.ts`; domains `auth/` (controller, DTO, module, service, types, decorators, guards), `common/` (decorator, filter, interceptors), `config/`, `dashboard/`, `database/`, `delivery-advices/`, `health/`, `notifications/`, `orders/`, `payments/`, `products/`, `suppliers/`, `system/`, and `uploads/` (module/controller/service files in each domain as applicable).
- `test/`: `app.spec.ts`, `auth.spec.ts`, `procurement.spec.ts`, `e2e/app.e2e-spec.ts`, and unit specs for auth service, orders service, and ownership guard.

## 2. Git status and existing user changes

Commands were run with a command-scoped `safe.directory` override because Git initially rejected the workspace ownership mismatch. No global or repository Git setting was changed.

- Branch: `app-modernisation` (tracking `origin/app-modernisation`).
- HEAD: `9f56ada Phase 0: Repository Cleanup and Migration Readiness`.
- Modified tracked files (7): `.github/modernize/rearchitecture/artifacts/spec.md`, `README.md`, `docs/API_PARITY_MATRIX.md`, `docs/LEGACY_API_INVENTORY.md`, `docs/LEGACY_FUNCTIONALITY_GAPS.md`, `docs/MIGRATION_READINESS.md`, `docs/REPOSITORY_STRUCTURE.md`.
- Untracked files (2): `docs/DEPENDENCY_SECURITY_REVIEW.md`, `docs/MONGO_POSTGRES_RECONCILIATION.md`.
- Deleted files: none reported.

These changes must be preserved, and future documentation merges must incorporate their working-tree contents. Root `.env` exists and is ignored; its values were not printed or copied. Do not replace it.

## 3. Root versus nested package comparison

### Manifest role

- Root `package.json`: private wrapper named `misc-procurement-management-system-repository`, version `2.0.0`, GPL-3.0. It has no application dependencies or devDependencies. Its scripts delegate to `nestjs-backend` using `npm --prefix`.
- `nestjs-backend/package.json`: active application named `misc-procurement-management-system-backend`, version `2.0.0`, ESM (`type: module`), private, GPL-3.0. This manifest must become the authoritative root `package.json`.
- Root lock: lockfile version 3 and only the root wrapper package record (no app dependencies). `hasInstallScript` is true due to root wrapper postinstall.
- Nested lock: lockfile version 3 and a full dependency tree matching the active backend package. It must become the authoritative root `package-lock.json`. Both locks use compatible lockfile format, but their package identities and dependency records differ; do not retain the root wrapper lock.

### Dependencies and devDependencies

Nested runtime dependencies and declared ranges:

`@aws-sdk/client-s3 ^3.1197.0`, `@aws-sdk/s3-request-presigner ^3.1197.0`, `@fastify/cookie ^11.1.6`, `@fastify/cors ^11.4.3`, `@fastify/helmet ^13.2.1`, `@nestjs/common ^12.7.6`, `@nestjs/config ^12.1.2`, `@nestjs/core ^12.7.6`, `@nestjs/platform-fastify ^12.7.6`, `@nestjs/platform-ws ^12.7.6`, `@nestjs/swagger ^12.2.0`, `@nestjs/terminus ^12.2.1`, `@nestjs/throttler ^6.8.0`, `@nestjs/websockets ^12.7.6`, `@prisma/client ^6.19.3`, `@scalar/nestjs-api-reference ^1.2.51`, `argon2 ^0.45.3`, `jsonwebtoken ^9.0.3`, `nestjs-pino ^5.3.2`, `nodemailer ^11.3.0`, `pdfkit ^0.21.0`, `pg ^8.23.1`, `pino-http ^11.0.0`, `reflect-metadata ^0.2.2`, `rxjs ^7.8.2`, `ws ^8.23.4`, `zod ^4.6.7`.

Nested devDependencies and declared ranges:

`@nestjs/testing ^12.7.6`, `@types/jsonwebtoken ^9.0.10`, `@types/node ^26.6.12`, `@types/nodemailer ^8.0.2`, `@types/pdfkit ^0.17.7`, `@types/pg ^8.23.1`, `@types/supertest ^7.2.1`, `@types/ws ^8.18.2`, `@vitest/coverage-v8 ^5.1.2`, `mongodb ^8.0.0`, `openapi-typescript ^7.13.0`, `oxlint ^1.99.0`, `pino-pretty ^13.2.0`, `prettier ^3.10.3`, `prisma ^6.19.3`, `supertest ^7.3.2`, `tsx ^4.23.16`, `typescript ^7.1.2`, `vite ^8.4.6`, `vitest ^5.1.2`.

Root has no declared dependencies or devDependencies.

### Scripts

Nested active scripts:

- `postinstall`: `prisma generate`
- `dev`: `npm run build && node scripts/dev.mjs`
- `build`: `tsc -p tsconfig.json`
- `start`: `node dist/main.js`
- `lint`: `oxlint src test`
- `format`: Prettier write over `src/**/*.ts`, `test/**/*.ts`, and root `*.json`
- `format:check`: corresponding Prettier check
- `test`: `vitest run`; `test:watch`: `vitest`
- `openapi:export`: build then run `dist/openapi-export.js`
- `prisma:generate`: `prisma generate`; `prisma:validate`: `prisma validate`; `prisma:seed`: `tsx prisma/seed.ts`
- `migrate:mongo`: `tsx scripts/migrate-mongo-to-postgres.ts`
- `clients:generate`: `node scripts/generate-clients.mjs`

Root wrapper scripts: `postinstall` runs `npm --prefix nestjs-backend install`; `start`, `dev`, `build`, `test`, `test:watch`, `lint`, `format`, `format:check`, `prisma:generate`, `prisma:validate`, `prisma:seed`, `openapi:export`, and `clients:generate` delegate with `npm --prefix nestjs-backend run ...`; `migrate:mongo` delegates and forwards arguments with `--`. These are wrapper-specific and should be retired when the active package moves to root.

### Node/npm, Prisma, postinstall, Husky

- Neither manifest declares `engines.node` or `engines.npm`.
- Root README states Node.js 24 is the validated checkout and supported dependency set is Node 20.19+, 22.12+, or 24+; npm is required, but no npm version floor is specified. Treat the README as the current human-facing requirement; consider declaring engines as a separate implementation decision, not a dependency upgrade.
- Prisma CLI `prisma` and Prisma Client `@prisma/client` are both `^6.19.3` in the active manifest; the nested lock records Prisma CLI package version `6.19.3`. The manifest ranges match.
- Root postinstall recursively runs an install in nested backend, whose postinstall runs `prisma generate`. After moving, the nested postinstall becomes root postinstall and should generate Prisma Client directly.
- No `husky` package, `prepare` script, or active hook file was found. `.husky/_/` contains only the Husky shim/runtime files. No Husky migration is currently indicated.

## 4. Complete movement table

All tracked nested files listed here are intended to move from `nestjs-backend/` to the corresponding repository-root relative path unless the operation column says otherwise. Preserve file contents, including user changes if any appear before Phase 2.

| Current path / group | Planned destination/action |
|---|---|
| `nestjs-backend/src/**` (all source files and subdirectories listed in section 1) | Move to root `src/**`; active NestJS source. |
| `nestjs-backend/prisma/**` (schema, seed, README, manual search index SQL) | Move to root `prisma/**`; preserve schema and SQL exactly. |
| `nestjs-backend/scripts/**` (dev, client generation, Mongo-to-Postgres migration) | Move to root `scripts/**`; preserve migration script and CLI behavior. |
| `nestjs-backend/test/**` | Move to root `test/**`. |
| `nestjs-backend/generated/api-types.ts` | Move to root `generated/api-types.ts`; tracked generated asset must be preserved. |
| `nestjs-backend/docs/CLIENT_GENERATION.md` | Merge into root `docs/CLIENT_GENERATION.md` (no same-named root file observed); update its links/commands for root layout. |
| `nestjs-backend/.env.example` | Move to root `.env.example`; root `.env.example` was not present in root listing. Keep `.env` untouched. |
| `nestjs-backend/.oxlintrc.json`, `.prettierignore`, `.prettierrc` | Move to root with same names. |
| `nestjs-backend/tsconfig.json`, `vitest.config.ts` | Move to root with same names; review root-relative include/outDir behavior. |
| `nestjs-backend/openapi.json` | Move to root `openapi.json`; update export/generation references as needed. |
| `nestjs-backend/package.json` | Replace root `package.json` with this authoritative backend manifest; nested source copy should be removed as part of completed move. |
| `nestjs-backend/package-lock.json` | Replace root lock with this authoritative lock; nested copy should be removed as part of completed move. |
| `nestjs-backend/docker-compose.yml` | Manual review: current docs describe PostgreSQL 18 with Docker not used, while modernization artifact says this retained file names PostgreSQL 17 and is not authoritative. Do not silently promote/run it. Keep under historical/reference path or move only if an explicit decision is made. |
| `nestjs-backend/.tsupgrader/runtime-validation/eval-plan.json` | Tracked file. Preserve; determine whether to relocate to `.tsupgrader/runtime-validation/eval-plan.json` or retain as a historical artifact. Update ignore rules if moved. |
| `nestjs-backend/.tsupgrader/runtime-validation/*` ignored runtime files | Do not migrate as application source; inspect individually if any are needed. |
| `nestjs-backend/node_modules/`, `nestjs-backend/dist/` | Exclude from movement. Runtime/install output. |

The active nested directory can only be retired after all tracked payload is moved and historical/config exceptions are resolved. Never delete tracked generated assets.

## 5. Documentation merge plan

- Preserve root `README.md` working-tree edits. Update active backend links and commands to root paths; remove obsolete nested `cd nestjs-backend` and wrapper claims after cutover.
- Preserve all current root `docs/` content and the two untracked documents. The modified `docs/REPOSITORY_STRUCTURE.md` is user work and needs a careful path update, not replacement.
- Add `CLIENT_GENERATION.md` from nested docs to root docs, retaining its content and reconciling any destination name conflict if one appears before execution.
- Review path-bearing historical documents (`ARCHITECTURE.md`, `CODEBASE_OVERVIEW.md`, `AUDIT_REPORT.md`) and clearly distinguish historical snapshots from instructions that must work against the new root layout. Do not erase historical evidence without explicit reason.
- Update docs linking to Prisma, generated clients, OpenAPI, scripts, source, and test paths. Preserve `migration-reference/` references and claims.
- No root `docs/` files are to be overwritten wholesale. The report itself is a new file.

## 6. Environment configuration handling

- Preserve root `.env` exactly; do not display, copy, or overwrite its values.
- Move `nestjs-backend/.env.example` to root `.env.example`. Its inspected variable names are: `NODE_ENV`, `PORT`, `APP_VERSION`, `LOG_LEVEL`, `CORS_ORIGINS`, `DATABASE_URL`, `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `SMTP_HOST`, `SMTP_PORT`, `MAILPIT_HTTP_URL`, `THROTTLE_TTL_MS`, `THROTTLE_LIMIT`, `IDEMPOTENCY_TTL_MS`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_TTL_DAYS`, `COOKIE_SECURE`, `CLIENT_URL`, `EMAIL_FROM`.
- Root `.gitignore` currently ignores `.env`, `.env.local`, `.env.development`, allows nested `nestjs-backend/.env.example`, ignores build/dist/coverage, and has nested tsupgrader-specific rules. After migration, update the env-example exception and tsupgrader rules to root paths. Keep `.env` ignored.
- Any existing `.env` path references in docs must be changed to root `.env`; do not infer or expose values.

## 7. Files to replace

Phase 2 plan explicitly calls for:

1. Replace root `package.json` with `nestjs-backend/package.json` so the nested backend manifest becomes authoritative.
2. Replace root `package-lock.json` with `nestjs-backend/package-lock.json` so the active full dependency graph becomes authoritative.
3. Update root `README.md`, `.gitignore`, and affected docs/config references in place, preserving their current user changes.
4. Do not replace root `.env`. Root `.env.example` is currently absent; add the moved active example there.

## 8. Files to delete

Planned cleanup (not performed in Phase 1):

- Delete root `node_modules/` as explicitly requested for Phase 2; it is installed runtime state, not source.
- Remove nested manifests after moving/replacing them at root (`nestjs-backend/package.json`, `nestjs-backend/package-lock.json`) as part of the move, not as independent dependency changes.
- Remove the now-empty `nestjs-backend/` directory only after payload and decided exceptions are accounted for.
- Do not delete `nestjs-backend/node_modules/` or `nestjs-backend/dist/` as part of this phase; the migration instruction explicitly excludes moving runtime directories. Their eventual cleanup requires an explicit later decision.
- Do not delete any tracked generated asset, particularly `generated/api-types.ts` or `.tsupgrader/runtime-validation/eval-plan.json`.
- Preserve `migration-reference/` in full.

## 9. Configuration and old-path references

Classification from repository-wide text search, excluding `.git`, installed dependencies, and `dist`:

### Must be updated for active root layout

- `.gitignore`: `!nestjs-backend/.env.example` and nested tsupgrader ignore/allow rules.
- Root `README.md`: active backend link, copy instructions, `.env` location, Prisma guide link, nested `cd` commands, wrapper description, and client-generation link.
- `docs/REPOSITORY_STRUCTURE.md`: active tree and nested path descriptions.
- `docs/MONGO_POSTGRES_RECONCILIATION.md`, `docs/LEGACY_FUNCTIONALITY_GAPS.md`, `docs/LEGACY_API_INVENTORY.md`: references to active migration script, schema, source, or active backend implementation. Legacy file names in `migration-reference/` remain unchanged.
- Runtime/OpenAPI/client-generation documentation from `nestjs-backend/docs/CLIENT_GENERATION.md` after merge.
- Any config path assumptions discovered in scripts during Phase 2 (notably Prisma schema discovery, dev script working directory, client generation output, OpenAPI output). Root-level move changes their base directory even if no literal old path is present.

### Historical reference to retain or label

- `docs/ARCHITECTURE.md`, `docs/CODEBASE_OVERVIEW.md`, and `docs/AUDIT_REPORT.md` explicitly describe historical state. Their old layout references may be retained as historical evidence, but current-facing links/instructions must not imply nested path remains active.
- `.github/modernize/rearchitecture/artifacts/**` contains many `source_loc`, path inventory, and architecture snapshot references. Classify as modernization/historical evidence and preserve by default. Update only if these artifacts are meant to remain executable/current; edits there are especially sensitive because `spec.md` is already modified by the user.
- References to `migration-reference/` are valid and must remain.

### Requires manual review

- `nestjs-backend/docker-compose.yml`: documented as retained/non-authoritative and potentially PostgreSQL 17, while the active project docs state PostgreSQL 18 and do not use Docker.
- `.tsupgrader/runtime-validation/eval-plan.json` and its ignore rules: tracked state embedded under a mostly ignored runtime path.
- Modernization artifacts that assert old paths, especially `migration_boundary.yaml`, `project-structure.md`, and `tech-stack.md`: decide whether they are immutable historical records or maintained architecture references.
- `nestjs-backend/openapi.json` and `generated/api-types.ts`: determine whether these generated files should be moved unchanged or regenerated only after migration verification. Preserve existing tracked content in either case.

No TypeScript import using `nestjs-backend/` was found in the source search. No `.github/workflows/` files exist. No active Husky hook contains an old path. No root Prisma or OpenAPI config file exists; relevant application configuration is nested today.

## 10. Runtime/generated directories

- Root `node_modules/`: present; explicitly scheduled for deletion in Phase 2.
- `nestjs-backend/node_modules/`: present; exclude from movement.
- `nestjs-backend/dist/`: present; exclude from movement.
- Root `dist/`, `coverage/`, `.cache/`, and `.turbo/`: not observed in the bounded directory checks; `.gitignore` already ignores `dist/` and `coverage/`.
- Nested tracked generated assets: `nestjs-backend/generated/api-types.ts` and `.tsupgrader/runtime-validation/eval-plan.json`. Preserve both.
- Nested ignored `.tsupgrader/runtime-validation` runtime content is not part of the tracked migration payload unless individually reviewed.

## 11. Potential conflicts and risks

- Existing uncommitted changes touch README and `docs/REPOSITORY_STRUCTURE.md`, exactly where path updates are needed. Merge changes in place; do not replace from HEAD or regenerate from a stale snapshot.
- Root `.env` contains local configuration and must remain untouched. Moving `.env.example` must not be confused with it.
- Replacing root manifests changes root package identity and removes wrapper scripts; scripts should work directly from root after move.
- `npm install` at root will run Prisma generation via the moved backend postinstall. Do not run it as part of this inspection.
- `tsconfig.json` uses `rootDir: ./src`, `outDir: ./dist`, includes `src/**/*.ts`, excludes test/node_modules/dist. These root-relative settings remain plausible after moving but should be reviewed with Vitest/test scripts and build output assumptions.
- Vitest includes `test/**/*.spec.ts` and `test/**/*.e2e-spec.ts`; confirm root-relative patterns after the move.
- Root `.gitignore` exception and tsupgrader patterns currently encode nested paths. If not fixed, root `.env.example` may remain ignored and runtime files may be exposed or omitted incorrectly.
- Prisma defaults and relative output in `schema.prisma`, plus script `cwd` assumptions, may depend on the current nested project root.
- Root OpenAPI and generated output filenames may collide with existing root files if they appear before Phase 2; recheck immediately before writes.
- Existing `.github/modernize` artifacts and historical docs will become stale if updated indiscriminately; classify them before editing.
- Nested docker-compose PostgreSQL version conflicts with current docs. Do not start Docker or promote the file without a decision.

## 12. Verification plan for Phase 2

After authorized migration work (not performed in Phase 1):

1. Re-run Git status before touching files and preserve all edits/untracked content listed above.
2. Confirm root `package.json` and lockfile correspond exactly to the nested active package (lockfile v3), and the wrapper postinstall/`npm --prefix` scripts are gone.
3. Confirm all source, Prisma, scripts, tests, config, OpenAPI and generated paths exist at root; confirm no tracked payload is lost and `migration-reference/` remains untouched.
4. Search for `nestjs-backend/` repository-wide and classify every remaining match as an intentional historical reference or unresolved update.
5. Check root `.gitignore` behavior for `.env`, `.env.example`, runtime output, and tsupgrader files without exposing environment values.
6. Verify documentation links and commands use the root project structure while preserving historical labels and user changes.
7. Verify Node/npm version guidance and Prisma CLI/client lock resolution. Do not upgrade dependencies.
8. Once the user authorizes verification commands, run appropriate non-database checks: package/lock consistency, TypeScript build, lint, and unit test suite. Avoid database migration/seed, database connections, and Docker unless separately authorized.
9. Confirm no generated output changed unexpectedly and review final Git status/diff.

## Phase 1 verdict

**READY WITH CONDITIONS**

The repository has a clear active backend package and a compatible lockfile format, and the required migration can be planned. Before or during Phase 2, preserve and merge the nine existing user changes; resolve the docker-compose and modernization-artifact historical/current classification; and settle the tracked tsupgrader runtime file destination. Root `.env` must remain untouched and migration-reference must remain in place. No deleted files or known name collisions were found in the inspected target paths.

## Phase 2 execution record (2026-12-27)

### Directories and files moved

- Moved complete active `src/`, `prisma/`, `scripts/`, `test/`, and `generated/` trees to the repository root. The moved trees retain all source, specs, schema/seed/index files, scripts, and tracked generated API types.
- Moved root-level active tooling/configuration from the nested project: `.env.example`, `.oxlintrc.json`, `.prettierignore`, `.prettierrc`, `openapi.json`, `tsconfig.json`, and `vitest.config.ts`.
- Moved `nestjs-backend/docs/CLIENT_GENERATION.md` to `docs/CLIENT_GENERATION.md`; no same-name destination existed.
- Moved tracked `.tsupgrader/runtime-validation/eval-plan.json` to `.tsupgrader/runtime-validation/eval-plan.json`. Ignored temporary runtime content was left in place.

### Files replaced

- Replaced root `package.json` and `package-lock.json` with the nested active backend pair. Before deleting the nested copies, SHA-256 checks confirmed both root files matched their nested sources byte-for-byte. The nested lock is lockfile version 3 and its root dependency/development-dependency ranges match the nested manifest. No dependency version was changed.

### Files merged or edited

- Updated root `README.md` to use root commands and root config/documentation paths.
- Updated root `.gitignore` exceptions for `.env.example` and the moved tsupgrader plan.
- Replaced stale wrapper/nested layout guidance in `docs/REPOSITORY_STRUCTURE.md` with the completed root layout and preserved asset notes.
- Updated active source paths in `docs/LEGACY_API_INVENTORY.md`, `docs/LEGACY_FUNCTIONALITY_GAPS.md`, and `docs/MONGO_POSTGRES_RECONCILIATION.md`.
- Preserved historical and machine-readable modernization documents; see unresolved path references below.

### Files/directories deleted

- Deleted root `node_modules/` as requested.
- Deleted `nestjs-backend/node_modules/` after confirming required backend payload at root.
- Deleted `nestjs-backend/dist/` after confirming it held compiled JavaScript, declaration, and source-map output.
- Deleted nested `nestjs-backend/package.json` and `nestjs-backend/package-lock.json` after byte-for-byte replacement verification at root.
- Removed the now-empty `nestjs-backend/docs/` directory.
- No source, schema, test, generated API file, environment file, or migration-reference asset was deleted.

### Excluded and retained files

- Root `.env` remains present and was not read, copied, or modified.
- `migration-reference/` was not modified.
- No node_modules directory was moved. Nested install output was removed only after root payload verification.
- Tracked generated `openapi.json`, `generated/api-types.ts`, and the tsupgrader evaluation plan were moved without regeneration.
- `nestjs-backend/docker-compose.yml` remains in the nested directory as a historical, non-authoritative example; it specifies PostgreSQL 17 while current project guidance targets PostgreSQL 18. It was not run or moved.
- Ignored temporary `nestjs-backend/.tsupgrader/runtime-validation/standalone-result.json` remains in place and was not moved/deleted.
- Therefore `nestjs-backend/` itself remains only to retain the Docker Compose example and ignored temporary runtime output. No active backend source or package manifest remains there.
- No `coverage/` or cache directory was moved or deleted.

### Verification and unresolved references

- Confirmed root package/lock files byte-for-byte match the active nested pair before nested copies were removed.
- Confirmed root `src/main.ts`, `src/app.module.ts`, Prisma schema, all three active scripts, test entry, generated API types, OpenAPI file, environment example, active tool configs, client-generation guide, and tracked tsupgrader plan exist. Root `.env` and `migration-reference/` remain present.
- Confirmed root and nested `node_modules/` and nested `dist/` are absent. No dependency installation, Docker, database access, migration, seed, or ETL command was run.
- Remaining `nestjs-backend/` references in `.github/modernize/rearchitecture/artifacts/`, historical docs (including this Phase 1 inspection record and `docs/AUDIT_REPORT.md`), and the retained Docker Compose note are historical/source-location records. The modernization artifacts may be stale if consumed as live architecture input; update them only after deciding whether they are maintained specifications. The Phase 1 section above remains a record of the pre-move state, not current instructions.
- Unresolved retained items: the PostgreSQL 17 historical Compose file and ignored tsupgrader runtime output. There are no unresolved root destination collisions.
