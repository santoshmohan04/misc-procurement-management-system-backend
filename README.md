# Procurement Management System Backend

**Active backend: [`nestjs-backend/`](nestjs-backend/)**. It runs Node.js,
NestJS 12 (ESM), Fastify and TypeScript with PostgreSQL **18** and Prisma.
The Express/Mongoose application is retained only as a migration reference;
it is not the active backend or a runtime dependency.

## Develop and run

Use Node.js 24 (the dependency set supports Node 20.19+, 22.12+ or 24+;
the checkout was validated with Node 24) and npm. Start a PostgreSQL 18
instance independently (native installation or an already-provisioned service).
Docker/Compose is not required or used by this project workflow.

```bash
npm install
cd nestjs-backend
cp .env.example .env
npm run prisma:generate
npm run dev
```

On PowerShell use `Copy-Item .env.example .env` instead of `cp`.
Set `DATABASE_URL` for your own PostgreSQL 18 instance in
`nestjs-backend/.env`; never commit it. For a disposable development database
only, review/apply the schema and indexes using the
[Prisma guide](nestjs-backend/prisma/README.md). Do not apply migrations or
seed data to a shared/production database without approval.

The default port is `5000`: `http://localhost:5000/`.
`GET /health` checks PostgreSQL, MinIO and Mailpit; only PostgreSQL is
needed for core database-backed routes. Uploads need an S3-compatible
service (MinIO is a local option); email needs SMTP (Mailpit is a local option).
`/docs` and `/openapi.json` are available outside production.

```bash
cd nestjs-backend
npm run build
npm start
npm run lint
npm test
npm run prisma:validate
```

The root `npm run dev`, `npm run build`, `npm run lint`, `npm test` and
`npm run prisma:validate` also delegate to the active backend. The root npm
package is only a convenience wrapper with no application dependencies;
the active lockfile and application scripts live under `nestjs-backend/`.

## Documentation

- [Repository structure and cleanup](docs/REPOSITORY_STRUCTURE.md)
- [Legacy API inventory](docs/LEGACY_API_INVENTORY.md)
- [API parity matrix](docs/API_PARITY_MATRIX.md)
- [Legacy functionality gaps](docs/LEGACY_FUNCTIONALITY_GAPS.md)
- [Migration readiness and validation](docs/MIGRATION_READINESS.md)
- [Dependency security review](docs/DEPENDENCY_SECURITY_REVIEW.md)
- [MongoDB-to-PostgreSQL reconciliation contract](docs/MONGO_POSTGRES_RECONCILIATION.md)
- [Client generation](nestjs-backend/docs/CLIENT_GENERATION.md)

Historical material is retained as evidence, not as active instructions:
[architecture](docs/ARCHITECTURE.md), [codebase overview](docs/CODEBASE_OVERVIEW.md)
and [audit report](docs/AUDIT_REPORT.md).

## License

[GPL-3.0](LICENCE)
