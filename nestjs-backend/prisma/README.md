# Prisma Schema & Search Index Guide (PostgreSQL 18)

Prisma is the domain data-access layer. The `pg` pool is used only for
connectivity checks. `drizzle-orm` is not used. The commands below are optional
operator actions for a disposable development database; do not apply them to
production without an approved migration plan.

## Applying Migrations & Search Indexes

1. The checked-in migrations directory contains only `manual_search_indexes.sql`;
   there is no checked-in `migration.sql` baseline. Generate the initial migration
   without applying it (review the generated SQL before use):
   ```bash
   npx prisma migrate dev --create-only --name init
   ```
2. Append the `pg_trgm` & `GIN` index statements from `prisma/migrations/manual_search_indexes.sql` into a dedicated migration (the SQL is compatible with PostgreSQL 18):
   ```bash
   npx prisma migrate dev --create-only --name add_search_indexes
   # copy contents of prisma/migrations/manual_search_indexes.sql into the new migration.sql
   npx prisma migrate dev
   ```
3. Run the idempotent seed script only when sample data is explicitly desired:
   ```bash
   npx tsx prisma/seed.ts
   ```
