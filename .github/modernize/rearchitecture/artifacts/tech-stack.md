# Technology stack

- Active: Node.js 24 verified, NestJS 12.7.6 ESM/Fastify, TypeScript 7.1.2, PostgreSQL 18 selected, Prisma 6.19.3, Zod 4.6.7, Vitest 5.1.2, oxlint 1.99.0, `pg` 8.23.1 (connectivity only).
- Dependencies and scripts: `nestjs-backend/package.json`; application lockfile: `nestjs-backend/package-lock.json`.
- Archived: Express 4.17.3, Mongoose 6.2.9, bcrypt 5, JWT 8, Celebrate 15, Nodemailer 8, Pug 3, Jest 27, ESLint 8; `migration-reference/package.json` is the exact historical manifest.
- Root `package.json` is a private dependency-free npm wrapper; historical root lock was copied to `migration-reference/package-lock.json`.
- `drizzle-orm` was removed after no active source imports were found; Prisma is the domain database layer.
- `nestjs-backend/docker-compose.yml` remains unchanged and names PostgreSQL 17; it is not authoritative for the selected PostgreSQL 18 stack and was not run.
