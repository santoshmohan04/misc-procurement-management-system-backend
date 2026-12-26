# Prisma Schema & Search Index Guide

## Applying Migrations & Search Indexes

1. Generate the initial migration without applying it:
   ```bash
   npx prisma migrate dev --create-only --name init
   ```
2. Append the `pg_trgm` & `GIN` index statements from `prisma/migrations/manual_search_indexes.sql` into a dedicated migration:
   ```bash
   npx prisma migrate dev --create-only --name add_search_indexes
   # copy contents of prisma/migrations/manual_search_indexes.sql into the new migration.sql
   npx prisma migrate dev
   ```
3. Run the idempotent seed script:
   ```bash
   npx tsx prisma/seed.ts
   ```
