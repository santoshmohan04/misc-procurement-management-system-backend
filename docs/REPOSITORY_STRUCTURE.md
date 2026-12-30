# Repository structure and cleanup

## Active layout

| Path | Role |
| --- | --- |
| `src/` | Active NestJS 12 ESM/Fastify application source. |
| `prisma/` | Prisma schema, seed script, guide, and manual search-index SQL. |
| `scripts/` | Development watcher, client generator, and Mongo-to-Postgres migration utility. |
| `test/` | Vitest unit, application, and e2e specifications. |
| `generated/`, `openapi.json` | Tracked generated API types and OpenAPI specification. Preserve these assets. |
| `docs/` | Current architecture/audit, migration and parity reviews, plus the historical restructuring report. |
| `migration-reference/` | Archived Express/Mongoose application and its own manifests/assets. Preserve it unchanged. |
| root `package.json`, `package-lock.json` | Authoritative active backend package and lockfile. |
| `.env` / `.env.example` | Local ignored configuration / tracked example configuration. |

The repository root is the only active NestJS project directory. The active
package scripts run directly from root; there is no wrapper package or nested
application install.

## Preserved migration and generated assets

- `scripts/migrate-mongo-to-postgres.ts` remains available as a manually run
  utility. `mongodb` remains a development dependency. This move does not run
  the utility or connect to either database.
- `prisma/schema.prisma`, `prisma/seed.ts`,
  `prisma/migrations/manual_search_indexes.sql`, and `prisma/README.md` are
  active root paths. The schema and SQL contents are preserved by the move.
- `openapi.json` and `generated/api-types.ts` are tracked generated assets.
  Phase 6 re-exported OpenAPI with 33 paths/14 schemas and regenerated types
  with 33 path entries/14 schema entries.
- `docs/historical/backend-compose.postgres17.yml` retains the old PostgreSQL 17
  Compose example after the backend directory was removed. It is historical and
  non-authoritative; it was not run.
- `.tsupgrader/runtime-validation/eval-plan.json` was moved to the root
  `.tsupgrader/runtime-validation/`; ignored temporary runtime results were
  excluded.
- The backend-specific client generation guide is now `docs/CLIENT_GENERATION.md`.
- `docs/ARCHITECTURE.md` describes the active root backend; `docs/AUDIT_REPORT.md`
  tracks current pending work. The redundant legacy codebase overview and
  pre-move inspection were removed; their distinct retained evidence is covered
  by the legacy inventory and `docs/PHASE_1_REPOSITORY_RESTRUCTURING_REPORT.md`.

## Environment and tooling

Root `.env` was preserved without reading or changing its values. The active
`.env.example` is at root. `.gitignore` continues to ignore local environment
files and generated output while explicitly allowing `.env.example` and the
tracked tsupgrader plan.

Root `.oxlintrc.json`, `.prettierrc`, `.prettierignore`, `tsconfig.json`, and
`vitest.config.ts` are the active tooling configuration. `scripts/dev.mjs`
starts a TypeScript watch process and Node watch on compiled output; `npm run dev`
builds first, preserving decorator metadata.

The root `.husky/` directory contains Husky runtime shims only; no active hook
was found. Historical migration decisions and architecture contracts remain
under `docs/` and `.github/modernize/` respectively.

## Legacy application

`migration-reference/` remains a separate historical Express/Mongoose project.
Its source, package manifests, lockfiles, and assets were not changed by the
NestJS move. Run any archival commands from that directory with isolated
configuration; it is excluded from root package installation and scripts.
