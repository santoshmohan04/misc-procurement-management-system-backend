# Architecture & Security Audit Report — `misc-procurement-management-system-backend`

> Historical reference only. At the time of writing the active backend lived in `nestjs-backend/`; it now lives at the repository root. Legacy paths are relative to `migration-reference/`. See [migration readiness](MIGRATION_READINESS.md) for current decisions and validation.


> **Audit Mode:** Crosschecked against `migration-reference` (Express/MongoDB legacy root + `nestjs-backend/` NestJS 12 ESM migration) after applying pre-deployment security and integrity fixes.  
> **Note:** Live PostgreSQL 17, MinIO, Mailpit, and MongoDB container execution was not run in this session and is marked `[UNVERIFIED]`.

---

## 1. Executive Verdict & Readiness Scorecard

### Overall Status: **CONDITIONAL**

The `nestjs-backend/` migration cleanly implements the ESM NestJS 12 + Fastify + Prisma/PostgreSQL architecture, closes all major legacy design gaps, and **now resolves all Critical and primary Important security/integrity findings** (locked-down `/register` + admin `PATCH /users/:id/role`, production secret/cookie startup checks, atomic stock decrement, `bulkUpdate` transition validation, CSV formula escaping, production gating of `/docs`/`/openapi.json`/internal `/health` URLs, and removal of unused Drizzle exports).

**Production cutover remains conditional** on:

1. Executing live integration verification (`docker-compose.yml`, `prisma migrate dev`, `prisma/seed.ts`, and `migrate-mongo-to-postgres.ts --dry-run`) against real PostgreSQL 17, MinIO, and Mailpit instances (`[UNVERIFIED]`).
2. Backing `IdempotencyInterceptor` and `NotificationsGateway` with Redis/PostgreSQL and adding WebSocket JWT authentication before multi-instance production scaling.

### Migration Phase Scorecard (1–5)

| Phase       | Scope                                                                                                                                                                                                                                 |    Score    | Rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1** | NestJS 12 (ESM), `oxlint`/Vitest, Zod env, `nestjs-pino`, `@nestjs/throttler`, Terminus `/health`, error filter, Helmet/CORS, `Idempotency-Key`, portal pages (`/`, `/health`, `/docs`, `/openapi.json`, `/changelog`, `/auth-guide`) | **4.5 / 5** | All scripts, Fastify security plugins, production-gated Scalar UI & OpenAPI JSON, non-throwing Terminus checks (redacting internal URLs in prod), and portal pages are implemented and tested. Deducted `0.5` because `AllExceptionsFilter` uses a custom `{ statusCode, errorCode, message, details, requestId, timestamp }` envelope rather than strict RFC 7807 (`application/problem+json`), and `IdempotencyInterceptor` is in-memory only.          |
| **Phase 2** | Normalized Prisma/Postgres schema (UUIDs, `NUMERIC(12,2)` money, enums, `refresh_tokens`, `order_items` snapshots, `audit_logs`, soft deletes, `GIN`/`pg_trgm` indexes, idempotent seed, legacy `Bill`/`Term` removed)                | **4.5 / 5** | `nestjs-backend/prisma/schema.prisma` normalizes all 10 tables with UUID FKs, `Decimal(12,2)`, enums, soft deletes, and `prisma/seed.ts` upserts. Unused Drizzle `schema.ts` has been removed so `PrismaService` is the sole ORM. Deducted `0.5` because `prisma migrate dev` and `prisma/seed.ts` have not been run against a live PostgreSQL 17 instance (`[UNVERIFIED]`).                                                                              |
| **Phase 3** | `argon2`, `15m` access + rotated refresh tokens with reuse detection, dual Web (`HttpOnly` cookie + CSRF) & Mobile (Bearer + `deviceInfo`) transport, RBAC, and ownership guards                                                      | **5.0 / 5** | `argon2` hashing, `15m` JWTs, `refresh_tokens` rotation with reuse revocation, Web cookie+CSRF, Mobile Bearer, global `JwtAuthGuard`/`RolesGuard`, `SupplierOwnershipGuard`, locked-down `.strict()` `/register` (`SITE_MANAGER`), admin `PATCH /users/:id/role`, and strict production secret/cookie validation in `env.ts` are all implemented and verified by tests.                                                                                   |
| **Phase 4** | Consolidated `/api/v1/orders`, transactional `order_items`, presigned uploads, `delivery-advices` + PoD, `payments` + CSV, PO PDF export, `dashboard`, WebSocket/FCM notifications                                                    | **4.5 / 5** | All 7 domain modules + `UploadsModule` + `NotificationsModule` (`WsAdapter`) are implemented and tested, with atomic `availableQty` decrement, `bulkUpdate` transition checks, and CSV formula escaping. Deducted `0.5` because `NotificationsGateway` lacks WS handshake JWT auth and `DashboardService` buckets time-series in JS.                                                                                                                      |
| **Phase 5** | Idempotent Mongo-to-Postgres ETL (`--dry-run` + reconciliation), Vitest unit tests, Supertest E2E tests, and OpenAPI client generation                                                                                                | **4.0 / 5** | `migrate-mongo-to-postgres.ts` supports `--dry-run`, batching, deterministic UUID mapping, `OrderNew`/`Order` dedup, and sum reconciliation. Unit (7), integration (14), and Supertest E2E (1) suites all pass (22/22). Deducted `1.0` because `openapi-typescript` crashed under `typescript@7.1.2` (replaced by a minimal `scripts/generate-clients.mjs` stub) and the ETL script has not been run against a live Mongo+Postgres pair (`[UNVERIFIED]`). |

---

## 2. Current Repository Structure & Tooling Snapshot

### Annotated Directory Tree (`nestjs-backend/`, excluding `node_modules`, `dist`, `.git`)

```text
nestjs-backend/
├── .env.example                      # Zod-validated environment template
├── .oxlintrc.json                    # oxlint TypeScript rules
├── .prettierignore                   # Ignores dist, node_modules, openapi.json, generated
├── .prettierrc                       # Prettier formatting rules
├── docker-compose.yml                # PostgreSQL 17, MinIO, Mailpit
├── openapi.json                      # Exported OpenAPI 3.0 specification
├── package.json                      # ESM scripts & NestJS 12 dependencies
├── tsconfig.json                     # NodeNext ESM + emitDecoratorMetadata
├── vitest.config.ts                  # Vitest runner (*.spec.ts + *.e2e-spec.ts)
├── docs/
│   └── CLIENT_GENERATION.md          # Angular, React, Ionic, React Native SDK guide
├── generated/
│   └── api-types.ts                  # Generated OpenAPI path/schema stubs
├── prisma/
│   ├── README.md                     # Migration & pg_trgm application guide
│   ├── schema.prisma                 # 10 normalized PostgreSQL models + enums
│   ├── seed.ts                       # Idempotent upsert seed (port of seedUiData.js)
│   └── migrations/
│       └── manual_search_indexes.sql # pg_trgm GIN & tsvector indexes
├── scripts/
│   ├── generate-clients.mjs          # OpenAPI -> generated/api-types.ts generator
│   └── migrate-mongo-to-postgres.ts  # Idempotent Mongo->Postgres ETL + reconciliation
├── src/
│   ├── app.module.ts                 # Root module + global guards/filters/interceptors
│   ├── main.ts                       # FastifyAdapter, WsAdapter, Helmet, CORS, Cookie, Scalar (dev-only)
│   ├── openapi.ts                    # Shared Swagger/OpenAPI DocumentBuilder
│   ├── openapi-export.ts             # Headless OpenAPI JSON exporter
│   ├── auth/                         # AuthModule, AuthService, DTOs, Guards, Decorators
│   ├── common/                       # @RawResponse, AllExceptionsFilter, Response & Idempotency interceptors
│   ├── config/env.ts                 # Zod envSchema (with prod secret/cookie enforcement) + parseCorsOrigins()
│   ├── dashboard/                    # Role-aware KPIs & time-series
│   ├── database/                     # PG_POOL + PrismaService (sole ORM)
│   ├── delivery-advices/             # DeliveryAdvice CRUD + PoD attachment metadata
│   ├── health/                       # Non-throwing Terminus /health (redacts internal URLs in prod)
│   ├── notifications/                # WsAdapter WebSocket gateway + FCM/Email hooks
│   ├── orders/                       # Consolidated /api/v1/orders + timeline + PO PDF
│   ├── payments/                     # Payments CRUD + /export.csv (formula-safe)
│   ├── products/                     # Products CRUD + supplier scoping
│   ├── suppliers/                    # Suppliers CRUD + search/pagination
│   ├── system/                       # Portal HTML routes (/, /changelog, /auth-guide)
│   └── uploads/                      # S3/MinIO presigned PUT URLs (/api/v1/uploads/presign)
└── test/
    ├── app.spec.ts                   # Portal, /health, 404 envelope, Zod env + prod validation tests (6)
    ├── auth.spec.ts                  # Register lockdown, role assignment, mobile/web login, reuse detection, RBAC (4)
    ├── procurement.spec.ts           # Presign, orders, timeline, PDF, CSV formula escaping, dashboard (4)
    ├── e2e/app.e2e-spec.ts           # Listening Supertest E2E suite (1)
    └── unit/                         # AuthService (1), OrdersService (3), OwnershipGuard (3)
```

### Exact Versions & Scripts Snapshot

- **Runtime & TypeScript (`nestjs-backend/package.json` & `tsconfig.json`):**
  - `"type": "module"`, `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"target": "ES2023"`, `"strict": true`, `"emitDecoratorMetadata": true`, `"experimentalDecorators": true`.
  - Core deps: `@nestjs/common@^12.7.6`, `@nestjs/core@^12.7.6`, `@nestjs/platform-fastify@^12.7.6`, `@nestjs/platform-ws@^12.x`, `@nestjs/config@^12.1.2`, `@nestjs/throttler@^6.8.0`, `@nestjs/terminus@^12.2.1`, `@nestjs/swagger@^12.2.0`, `@scalar/nestjs-api-reference@^1.2.51`, `@fastify/helmet@^13.2.1`, `@fastify/cors@^11.4.3`, `@fastify/cookie`, `@prisma/client@^6.19.3`, `argon2`, `jsonwebtoken`, `zod@^4.6.7`, `nestjs-pino@^5.3.2`, `pdfkit`, `@aws-sdk/client-s3`.
  - Dev deps: `typescript@^7.1.2`, `oxlint@^1.99.0`, `vitest@^5.1.2`, `supertest`, `prisma@^6.x`, `tsx@^4.23.16`, `mongodb`, `openapi-typescript`.
  - Scripts: `dev` (`tsx watch src/main.ts`), `build` (`tsc -p tsconfig.json`), `start` (`node dist/main.js`), `lint` (`oxlint src test`), `format`, `format:check`, `test` (`vitest run`), `openapi:export` (`npm run build && node dist/openapi-export.js`), `prisma:generate`, `prisma:validate`, `prisma:seed`, `migrate:mongo`, `clients:generate`.
- **Infrastructure (`nestjs-backend/docker-compose.yml`):**
  - `postgres:17-alpine` (port `5432`, `pg_isready` healthcheck)
  - `minio/minio:latest` (ports `9000`, `9001`, `/minio/health/live` healthcheck)
  - `axllent/mailpit:latest` (ports `1025` SMTP, `8025` HTTP API, `/api/v1/info` healthcheck)

### Leftover Legacy Artifacts

- **Repository Root (`migration-reference/`):** The legacy Express 4 + Mongoose 6 + Pug + `celebrate`/Joi application (`app.js`, `server.js`, `routes/`, `controllers/`, `services/`, `repository/`, `models/` including unused `bill.model.js` and `terms.model.js`) intentionally remains at the root alongside `nestjs-backend/` until cutover.
- **Inside `nestjs-backend/`:** Zero Express, Mongoose, `celebrate`, `50mb` base64, `Bill`, `Term`, or Drizzle schema artifacts remain. `PrismaService` is the sole ORM.

---

## 3. Implemented Features, Endpoints & Gap Matrix

### Endpoint & RBAC Matrix

| Module               | Route                                                                                     | Auth / Transport                             | RBAC (`@Roles`) & Ownership                                                                                    | Status                                        |
| :------------------- | :---------------------------------------------------------------------------------------- | :------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **System**           | `GET /`, `/changelog`, `/auth-guide`                                                      | `@Public()`, `@SkipThrottle()`               | Public HTML portal pages                                                                                       | **Implemented**                               |
| **Health**           | `GET /health`                                                                             | `@Public()`, `@SkipThrottle()`               | Non-throwing Terminus (redacts internal URLs in prod)                                                          | **Implemented**                               |
| **OpenAPI**          | `GET /docs`, `GET /openapi.json`                                                          | Public Fastify/Scalar routes                 | Gated off when `NODE_ENV=production`                                                                           | **Implemented**                               |
| **Auth**             | `POST /api/v1/auth/register`                                                              | `@Public()`                                  | Locked `.strict()` schema; forces `SITE_MANAGER` + `supplierId: null`                                          | **Implemented**                               |
| **Auth**             | `PATCH /api/v1/auth/users/:id/role`                                                       | Global `JwtAuthGuard`                        | `@Roles(Role.SENIOR, Role.PROCUREMENT)`; revokes active sessions                                               | **Implemented**                               |
| **Auth**             | `POST /api/v1/auth/login`, `/refresh`, `/logout`                                          | `@Public()` (Web: Cookie+CSRF; Mobile: JSON) | Token rotation + reuse revocation                                                                              | **Implemented**                               |
| **Auth**             | `POST /api/v1/auth/logout-all`, `GET /me`                                                 | Global `JwtAuthGuard`                        | Any authenticated user                                                                                         | **Implemented**                               |
| **Auth**             | `POST /api/v1/auth/forgot-password`, `/reset-password`                                    | `@Public()`                                  | Token stored in `password_reset_tokens`                                                                        | **Implemented**                               |
| **Uploads**          | `POST /api/v1/uploads/presign`                                                            | Global `JwtAuthGuard`                        | Any authenticated user                                                                                         | **Implemented**                               |
| **Suppliers**        | `POST`, `PUT /:id`, `DELETE /:id` (`/api/v1/suppliers`)                                   | Global `JwtAuthGuard`                        | `SITE_MANAGER`, `PROCUREMENT`, `SENIOR`                                                                        | **Implemented**                               |
| **Suppliers**        | `GET /`, `GET /:id`                                                                       | Global `JwtAuthGuard`                        | `GET /:id` enforces `assertSupplierOwnership`                                                                  | **Implemented**                               |
| **Products**         | `POST`, `PUT /:id`, `DELETE /:id` (`/api/v1/products`)                                    | Global `JwtAuthGuard`                        | All 4 roles; `SUPPLIER` scoped to `user.supplierId`                                                            | **Implemented**                               |
| **Products**         | `GET /`, `GET /supplier`                                                                  | Global `JwtAuthGuard`                        | `GET /` auto-filters `SUPPLIER` by `user.supplierId`                                                           | **Implemented**                               |
| **Orders**           | `POST /api/v1/orders`                                                                     | Global `JwtAuthGuard`                        | Transactional `unitPriceSnapshot` + atomic stock decrement                                                     | **Implemented**                               |
| **Orders**           | `GET /`, `/manager`, `/supplier`, `/:id`, `/:id/timeline`, `/:id/po-pdf`                  | Global `JwtAuthGuard`                        | `SUPPLIER` scoped via `supplierId` / `assertSupplierOwnership`                                                 | **Implemented**                               |
| **Orders**           | `PUT /:id`, `POST /bulk-update`, `DELETE /:id`                                            | Global `JwtAuthGuard`                        | `PUT`: all 4 roles; `bulk-update`/`DELETE`: `SITE_MANAGER`, `PROCUREMENT`, `SENIOR` (transition-guarded)       | **Implemented**                               |
| **Delivery Advices** | `POST`, `GET`, `/manager`, `/supplier`, `PUT /:id`, `DELETE /:id`                         | Global `JwtAuthGuard`                        | `SUPPLIER` scoped via `assertSupplierOwnership`; includes `podFileUrl`/`podFileKey`                            | **Implemented**                               |
| **Payments**         | `POST`, `GET /manager`, `GET /`, `GET /export.csv`, `GET /:id`, `PUT /:id`, `DELETE /:id` | Global `JwtAuthGuard`                        | `GET /`, `export.csv`, `GET /:id`, `PUT`, `DELETE`: `SITE_MANAGER`, `PROCUREMENT`, `SENIOR` (CSV formula-safe) | **Implemented**                               |
| **Dashboard**        | `GET /api/v1/dashboard`                                                                   | Global `JwtAuthGuard`                        | All 4 roles (role-scoped KPIs & time-series)                                                                   | **Implemented**                               |
| **Notifications**    | `WS /ws/notifications` + FCM/Email hooks                                                  | WebSocket (`WsAdapter`)                      | Broadcasts `order.approval`, `order.dispatch`, `payment.status`                                                | **Partial** (In-memory broadcast, no WS auth) |

### Legacy Defect Closure Verification (`ARCHITECTURE.md`)

- **Single Order API:** **Closed.** Legacy `/api/order` and `/api/orderNew` are consolidated into `/api/v1/orders` (`OrdersModule`).
- **Foreign-Key Relations vs. String IDs:** **Closed.** All relations in `prisma/schema.prisma` use `@db.Uuid` foreign keys.
- **Password Reset Persistence:** **Closed.** Dedicated `password_reset_tokens` table replaces undeclared Mongoose fields.
- **50 MB Base64 Payload Limit:** **Closed.** Replaced with `POST /api/v1/uploads/presign` storing `imageUrl`/`imageKey` and `podFileUrl`/`podFileKey`.

---

## 4. Security, Data Integrity & Runtime Findings

### Resolved Findings (Verified After Pre-Deployment Fixes)

- **[RESOLVED — Critical] Self-Registration Privilege Escalation:** `RegisterSchema` in `src/auth/auth.dto.ts` is `.strict()` without `role`/`supplierId`; `AuthService.register` forces `Role.SITE_MANAGER` and `supplierId: null`. Role/supplier assignment moved to `PATCH /api/v1/auth/users/:id/role` (`@Roles(Role.SENIOR, Role.PROCUREMENT)`).
- **[RESOLVED — Critical] Insecure Default Secrets & Cookie Flags:** `validateEnv()` in `src/config/env.ts` now throws on startup in `NODE_ENV=production` if `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` match dev defaults or are `< 32` chars, or if `COOKIE_SECURE !== true`.
- **[RESOLVED — Important] Inventory Overselling on Order Creation:** `OrdersService.create` in `src/orders/orders.service.ts` atomically decrements `Product.availableQty` inside `$transaction` with `availableQty: { gte: item.qtyRequested }`.
- **[RESOLVED — Important] Bulk Order Transition Bypass:** `OrdersService.bulkUpdate` validates `assertValidTransition()` for all target orders inside `$transaction`.
- **[RESOLVED — Important] CSV Formula Injection:** `PaymentsService.csvEscape` in `src/payments/payments.service.ts` prefixes `=`, `+`, `-`, `@`, `\t`, `\r` with `'`.
- **[RESOLVED — Important] Production Exposure of `/docs`, `/openapi.json`, and Internal `/health` URLs:** `src/main.ts` skips `/docs` and `/openapi.json` when `NODE_ENV=production`; `src/health/health.controller.ts` omits `endpoint` and `mailpitUrl` in production.
- **[RESOLVED — Improvement] Dual ORM Coexistence:** Removed `src/database/schema.ts` and `DRIZZLE_DB` export from `src/database/database.module.ts`.

### Remaining Open Findings

#### Important

1. **In-Memory `IdempotencyInterceptor` & Unauthenticated `NotificationsGateway`**

   - **File/Symbol:** `nestjs-backend/src/common/interceptors/idempotency.interceptor.ts`, `nestjs-backend/src/notifications/notifications.gateway.ts`
   - **Observed Behavior:** `IdempotencyInterceptor.store` is an unbounded in-memory `Map` that does not hash `req.body`; `NotificationsGateway.handleConnection` accepts any WebSocket client without JWT verification and broadcasts all events to all connected sockets.
   - **Risk/Consequence:** Multi-instance deployments lose idempotency and cross-pod notifications; a reused `Idempotency-Key` with a different body returns stale data; anonymous WS clients on `/ws/notifications` receive procurement/payment events.
   - **Minimal Fix:** Back idempotency with Redis/PostgreSQL (storing `requestHash = sha256(body)`), and authenticate WebSocket connections via JWT on handshake filtering broadcasts by `recipientUserIds`/`recipientSupplierId`.

2. **Custom Error Envelope vs. Strict RFC 7807 `ProblemDetails`**
   - **File/Symbol:** `nestjs-backend/src/common/filters/all-exceptions.filter.ts`
   - **Observed Behavior:** Returns `{ statusCode, errorCode, message, details, requestId, timestamp }` (`application/json`) rather than strict RFC 7807 (`type`, `title`, `status`, `detail`, `instance`, `application/problem+json`).
   - **Risk/Consequence:** Clients expecting strict RFC 7807 field names or media type will need adaptation.
   - **Minimal Fix:** Map `AllExceptionsFilter` to RFC 7807 fields if required by API consumers.

#### Improvement

3. **Sequential `orderItem` Updates & JS Time-Series Bucketing:** `OrdersService.update` loops `tx.orderItem.updateMany` sequentially; `DashboardService.getStats` fetches up to 500 order timestamps to bucket in JS instead of SQL `DATE_TRUNC`.
4. **OpenAPI Client Generator Degradation:** `openapi-typescript` failed under `typescript@7.1.2` (`createKeywordTypeNode` TypeError), so `scripts/generate-clients.mjs` currently emits minimal `paths`/`schemas` stubs (`generated/api-types.ts`) rather than full typed request/response DTOs.
5. **Live Container & ETL Verification `[UNVERIFIED]`:** `docker-compose.yml`, `prisma migrate dev`, `prisma/seed.ts`, and `scripts/migrate-mongo-to-postgres.ts` have not been executed against live databases.

---

## 5. Architecture, Auth & Order Lifecycle Diagrams

### 5.1 System & Deployment Architecture

```mermaid
flowchart TB
    subgraph Clients
        Web["Angular / React SPA<br/>(HttpOnly Cookie + X-CSRF-Token)"]
        Mob["Ionic / React Native<br/>(Bearer JWT + Idempotency-Key)"]
    end

    subgraph NestJS["NestJS 12 ESM + Fastify (nestjs-backend)"]
        Sec["Helmet + Env CORS + Cookie + Rate Limiter"]
        Guards["Global JwtAuthGuard + RolesGuard + SupplierOwnershipGuard"]
        Pipes["ResponseInterceptor + IdempotencyInterceptor + AllExceptionsFilter"]
        Mods["Auth | Suppliers | Products | Uploads | Orders | DeliveryAdvices | Payments | Dashboard"]
        WS["NotificationsGateway (WsAdapter /ws/notifications)"]
        Portal["Portal & Docs (/, /health, dev-only /docs & /openapi.json, /changelog, /auth-guide)"]
    end

    subgraph Infra["Infrastructure (docker-compose.yml)"]
        PG[("PostgreSQL 17<br/>(Prisma + pg_trgm/GIN)")]
        MinIO[("MinIO S3<br/>(Presigned PUT URLs)")]
        Mail["Mailpit / SMTP + FCM Hook"]
        Pino["nestjs-pino JSON Logs"]
    end

    Web -->|HTTPS| Sec
    Mob -->|HTTPS| Sec
    Sec --> Guards --> Pipes --> Mods
    Sec --> Portal
    Mods --> PG
    Mods --> MinIO
    Mods --> WS
    Mods --> Mail
    NestJS --> Pino
```

### 5.2 Dual Auth & Refresh Rotation Sequence

```mermaid
sequenceDiagram
    participant W as Web SPA (X-Client-Platform: web)
    participant M as Mobile App (X-Client-Platform: mobile)
    participant A as AuthController / AuthService
    participant DB as PostgreSQL (users, refresh_tokens)

    W->>A: POST /api/v1/auth/login { email, password }
    A->>DB: argon2.verify() + INSERT refresh_tokens (sha256)
    A-->>W: 200 { accessToken (15m) } + Set-Cookie: refresh_token (HttpOnly, Lax), csrf_token

    M->>A: POST /api/v1/auth/login { email, password, deviceInfo }
    A->>DB: argon2.verify() + INSERT refresh_tokens (sha256, deviceInfo)
    A-->>M: 200 { accessToken (15m), refreshToken, deviceInfo }

    W->>A: POST /api/v1/auth/refresh (Cookie: refresh_token + Header: X-CSRF-Token)
    A->>A: validateCsrfHeader()
    A->>DB: Lookup tokenHash
    alt Token already revoked (Reuse Detected!)
        A->>DB: UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ...
        A-->>W: 401 Refresh token reuse detected
    else Active token
        A->>DB: $transaction: INSERT new token + mark old revoked_at & replaced_by_token_id
        A-->>W: 200 { accessToken } + rotated cookies
    end
```

### 5.3 Consolidated Order-to-Delivery-to-Payment & Audit Timeline Flow

```mermaid
flowchart LR
    C["POST /api/v1/orders<br/>$transaction: atomic stock decrement,<br/>snapshot unitPriceSnapshot, create Order + OrderItems"] --> A1["audit_logs: ORDER_CREATED"]
    A1 --> U["PUT /api/v1/orders/:id or /bulk-update<br/>Transition-guarded Approval / Fulfillment"]
    U --> A2["audit_logs: ORDER_APPROVED / STATUS_*"]
    U --> N1["NotificationsService:<br/>WS + Email/FCM hook"]
    U --> D["POST /api/v1/delivery-advices<br/>+ Presigned POD (podFileUrl/podFileKey)"]
    D --> N2["NotificationsService: order.dispatch"]
    U --> P["POST /api/v1/payments<br/>Decimal(12,2) + audit_logs"]
    P --> N3["NotificationsService: payment.status"]
    A1 --> TL["GET /api/v1/orders/:id/timeline"]
    A2 --> TL
    C --> PDF["GET /api/v1/orders/:id/po-pdf (PDFKit)"]
    P --> CSV["GET /api/v1/payments/export.csv (formula-safe)"]
```

---

## 6. Verification Evidence & Next-Decision Matrix

### Verification Evidence (Observed Command Outputs)

| Check                          | Command                                                                                     |       Result       | Scope & Conditions                                                                                                                                                                                                                                            |
| :----------------------------- | :------------------------------------------------------------------------------------------ | :----------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Prisma Schema**              | `npx prisma validate`                                                                       |      **PASS**      | `The schema at prisma\schema.prisma is valid 🚀`                                                                                                                                                                                                              |
| **Linter**                     | `npx oxlint src test scripts`                                                               |      **PASS**      | `Found 0 warnings and 0 errors.` (61 files)                                                                                                                                                                                                                   |
| **Typecheck (App)**            | `npm run build` (`tsc -p tsconfig.json`)                                                    |      **PASS**      | 0 errors                                                                                                                                                                                                                                                      |
| **Typecheck (Scripts)**        | `tsc --noEmit --ignoreConfig prisma/seed.ts scripts/migrate-mongo-to-postgres.ts`           |      **PASS**      | 0 errors                                                                                                                                                                                                                                                      |
| **Unit, Integration & E2E**    | `npm test` (`vitest run`)                                                                   |      **PASS**      | **7/7 files, 22/22 tests passed** (`ownership.guard.spec.ts` [3], `orders.service.spec.ts` [3], `auth.service.spec.ts` [1], `app.spec.ts` [6], `procurement.spec.ts` [4], `auth.spec.ts` [4], `app.e2e-spec.ts` [1]) using mocked `PrismaService` & `PG_POOL` |
| **OpenAPI Export**             | `npm run openapi:export`                                                                    |      **PASS**      | Generated `nestjs-backend/openapi.json`                                                                                                                                                                                                                       |
| **Client Generation**          | `npm run clients:generate`                                                                  |    **PARTIAL**     | `openapi-typescript` failed on `typescript@7.1.2`; `scripts/generate-clients.mjs` generated stub `generated/api-types.ts`                                                                                                                                     |
| **Formatting**                 | `npm run format:check` (repo root)                                                          |      **PASS**      | `All matched files use Prettier code style!`                                                                                                                                                                                                                  |
| **Live DB / Containers / ETL** | `docker-compose up`, `prisma migrate dev`, `prisma/seed.ts`, `migrate-mongo-to-postgres.ts` | **`[UNVERIFIED]`** | Not executed against live PostgreSQL 17 / MinIO / Mailpit / MongoDB instances                                                                                                                                                                                 |

### Next-Decision Matrix

| Option                                            | Scope                                                                                                                                                                              |        Effort         |      Risk      | Recommendation                                                                                                                           |
| :------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------: | :------------: | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Live Docker & Migration Verification**       | Boot `docker-compose.yml` (Postgres 17, MinIO, Mailpit), run `prisma migrate dev`, apply `manual_search_indexes.sql`, run `prisma/seed.ts`, and smoke-test live endpoints.         | **Small (0.5–1 day)** |    **Low**     | **Recommended First Step** — All code-level security blockers are resolved; live DB/S3/SMTP smoke testing is the primary remaining gate. |
| **B. Multi-Instance Scaling & Mongo ETL Dry Run** | Back `IdempotencyInterceptor` with Redis + `requestHash`, add JWT auth to `NotificationsGateway`, and run `migrate-mongo-to-postgres.ts --dry-run` against a staging MongoDB dump. | **Medium (1–2 days)** | **Low–Medium** | **Recommended Second Step** — Required before multi-pod production traffic and data cutover.                                             |
| **C. Full Typed Frontend SDK Generation**         | Add `orval` (or `openapi-typescript` with TS 5) to generate full request/response DTOs for Angular/React/Ionic/React Native clients.                                               |  **Small (0.5 day)**  |    **Low**     | **Optional / Parallel** — Unblocks strongly typed frontend integration.                                                                  |
