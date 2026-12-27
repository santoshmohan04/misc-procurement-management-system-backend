# Repository structure and cleanup

## Ownership

| Path | Role |
| --- | --- |
| `nestjs-backend/` | **Only active backend**; NestJS 12 ESM/Fastify/TypeScript, PostgreSQL 18, Prisma. Its `package.json` and `package-lock.json` own application dependencies and scripts. |
| `migration-reference/` | Archived Express/Mongoose code and tooling. This directory is self-contained for relative JS imports and assets; it is not imported or executed by Nest. |
| `docs/` | Phase 0 inventories, parity, gaps, structure, readiness and historical architecture/audit references. |
| root `package.json`, `package-lock.json` | Private convenience wrapper; npm scripts delegate to `nestjs-backend/`. Root lock has no application dependencies. Root `npm install` invokes the active application's install via `postinstall`. |
| `LICENCE` | Existing GPL-3.0 license retained at root. |
| `.gitignore` | Root ignore rules; local `.env` remains ignored, but active `.env.example` is tracked. Generated runtime results and migration reports are ignored. |

## Files moved

All paths below were moved without rewriting legacy business source:

- `app.js`, `server.js` → `migration-reference/`.
- `controllers/`, `middleware/`, `models/`, `repository/`, `routes/`,
  `schema/`, `services/`, `utils/`, `views/`, `public/`, `test/` →
  same names under `migration-reference/`.
- `.eslintrc.json`, `.eslintignore`, `.prettierignore`, `.prettierrc`,
  `yarn.lock`, `.husky/pre-commit` → corresponding paths under
  `migration-reference/`; hook is archived, not active.
- `ARCHITECTURE.md`, `AUDIT_REPORT.md`, `CODEBASE_OVERVIEW.md` → `docs/`.
  Historical documents were annotated and their machine-local legacy links
  updated to relative links. They are not active stack guidance.
- Root `package.json` and `package-lock.json` were **copied** to
  `migration-reference/` before replacing root versions with the wrapper;
  the original manifests are retained verbatim, including `children-cloud-backend`.

## Files deleted

- Root `yarn-error.log`: obsolete generated diagnostic output, not referenced
  by scripts or source; no business/migration function. The actual legacy
  `yarn.lock` and both package manifests were retained.
- No legacy source, Bill/Term asset, migration script, Prisma schema, generated
  API artifact or production environment file was deleted.

## Files retained and configuration

- `nestjs-backend/scripts/migrate-mongo-to-postgres.ts` remains unchanged.
  `mongodb` remains a dev dependency for this script; do not remove it.
- `nestjs-backend/prisma/schema.prisma`, `prisma/seed.ts`,
  `prisma/migrations/manual_search_indexes.sql` and `prisma/README.md` stay
  in the active application. Only the SQL header and guide were updated for
  PostgreSQL 18; the SQL statements and production config were not changed.
- `nestjs-backend/openapi.json` and `nestjs-backend/generated/api-types.ts`
  are tracked generated assets. The generator currently emits a minimal
  `paths`/schema stub, not a full typed client; `openapi-typescript` remains
  present but is not used by the script. `openapi.json` and generated output
  remain untouched.
- `nestjs-backend/docker-compose.yml` is retained unchanged as a historical
  local example. It still names PostgreSQL **17** and is not an active
  dependency or authority for the selected PostgreSQL **18** stack. Docker
  and Compose were not run or used.
- Root `.env` was present locally but untracked/ignored; it was not read for
  values, moved or modified. The active tracked `.env.example` contains
  disposable development defaults only. Runtime defaults in `src/config/env.ts`
  were not changed. In production use externally managed secrets and
  configuration; do not copy the example into production.
- `nestjs-backend/.oxlintrc.json`, `.prettierrc`, `.prettierignore`,
  `tsconfig.json` and `vitest.config.ts` own active tooling. The legacy
  Husky hook was moved to `migration-reference/`; it no longer runs at root.
- `nestjs-backend/scripts/dev.mjs` runs TypeScript watch plus Node watch on
  compiled output; `npm run dev` builds first. This preserves decorator
  metadata that the former `tsx watch src/main.ts` did not emit.
- `nestjs-backend/.tsupgrader/runtime-validation/eval-plan.json` is a
  reproducible local validation plan; generated standalone results are ignored.
- `.github/modernize/rearchitecture/artifacts/` contains machine-readable
  architecture contracts and a per-surface implementation guide. The public
  Phase 0 inventories and decisions are in `docs/`.
- Closure reviews are in `docs/DEPENDENCY_SECURITY_REVIEW.md` and
  `docs/MONGO_POSTGRES_RECONCILIATION.md`; readiness gates are in
  `docs/MIGRATION_READINESS.md`.

## Active dependency mapping

Prisma is the domain ORM (`PrismaService` in `src/database/prisma.service.ts`);
Nest services use it for all domain models. `pg`/`PG_POOL` is used in
`database.module.ts`, `health/health.controller.ts` and `system/system.service.ts`
only for PostgreSQL connectivity; `@types/pg` is its type dependency. The
unused `drizzle-orm` dependency was removed after checking all active source
and scripts; no Drizzle imports, schema or runtime use were found.

For the archived Express app, run commands from `migration-reference/` only
and use an isolated MongoDB/SMTP configuration. It is not part of root npm
installation or scripts. The archived `prepare` Husky command and hook were
retained for historical comparison, not root automation; set `HUSKY=0` if
installing the archive to prevent it registering a hook in the repository.
`app.js` resolves
Pug `views/` and static `public/` from process working directory, so running
the archive from repository root would break those assets.
