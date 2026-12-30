# Procurement Management System Backend

**Active backend: repository root.** The application uses Node.js, NestJS 12
(ESM), Fastify, TypeScript, PostgreSQL 18, and Prisma. The Express/Mongoose
application remains under `migration-reference/` as historical reference code.

## Develop and run

Use Node.js 24 (the declared dependency set supports Node 20.19+, 22.12+, or
24+; earlier verification used Node 24 and the current documentation cross-check
used Node 22.22.3) and npm. Start PostgreSQL 18
independently with an existing or native service. Docker/Compose is not
required by this project workflow.

```bash
npm ci
```

Create a local `.env` from `.env.example` only if `.env` does not already
exist. On PowerShell:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

On POSIX shells:

```bash
test -e .env || cp .env.example .env
```

Set `DATABASE_URL` for your own PostgreSQL 18 instance in `.env`; never commit
it. Do not overwrite an existing local `.env` with the example. For a disposable development database only, review the schema and indexes in
[the Prisma guide](prisma/README.md). Do not apply changes or seed a
shared/production database without approval.

The default port is `5000`: `http://localhost:5000/`.
`GET /health` checks PostgreSQL, MinIO, and Mailpit; only PostgreSQL is needed
for core database-backed routes. Uploads need an S3-compatible service (MinIO
is a local option); email needs SMTP (Mailpit is a local option). `/docs` and
`/openapi.json` are available outside production.

```bash
npm run dev
npm run build
npm start
npm run lint
npm test
npm run prisma:validate
```

## Documentation

- [Repository structure and cleanup](docs/REPOSITORY_STRUCTURE.md)
- [Active architecture and runtime flows](docs/ARCHITECTURE.md)
- [Current audit and pending work](docs/AUDIT_REPORT.md)
- [Legacy API inventory](docs/LEGACY_API_INVENTORY.md)
- [API parity matrix](docs/API_PARITY_MATRIX.md)
- [Legacy functionality gaps](docs/LEGACY_FUNCTIONALITY_GAPS.md)
- [Migration readiness and validation](docs/MIGRATION_READINESS.md)
- [Dependency security review](docs/DEPENDENCY_SECURITY_REVIEW.md)
- [MongoDB-to-PostgreSQL reconciliation contract](docs/MONGO_POSTGRES_RECONCILIATION.md)
- [Client generation](docs/CLIENT_GENERATION.md)

The [restructuring report](docs/PHASE_1_REPOSITORY_RESTRUCTURING_REPORT.md)
is retained as historical movement evidence; it is not a current readiness
verdict. The redundant legacy overview and pre-move inspection were removed
after cross-checking them against the current documentation and final report.

## License

[GPL-3.0](LICENCE)
