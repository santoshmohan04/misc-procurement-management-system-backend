# Architecture & Security Audit Report — `misc-procurement-management-system-backend`

> **Audit Mode:** Read-only inspection of `d:\Misc Projects\misc-procurement-management-system-backend` (Express/MongoDB legacy root + `nestjs-backend/` NestJS 12 ESM migration).  
> **Note:** Live PostgreSQL 17, MinIO, Mailpit, and MongoDB container execution was not run in this session and is marked `[UNVERIFIED]`.

---

## 1. Executive Verdict & Readiness Scorecard

### Overall Status: **CONDITIONAL**

The `nestjs-backend/` migration cleanly implements the ESM NestJS 12 + Fastify + Prisma/PostgreSQL architecture, closes the major legacy design gaps (dual `/order` vs `/orderNew` drift, missing `User` password-reset schema fields, string-typed foreign keys, 50 MB base64 payloads), and passes `prisma validate`, `oxlint` (0 warnings/errors), `tsc` build, and 20/20 mocked Vitest/Supertest tests. However, **production cutover is conditional** on:

1. Closing a **Critical** self-registration privilege-escalation gap (`POST /api/v1/auth/register` accepts arbitrary `role` and `supplierId`) and hardening production secret defaults.
2. Backing `IdempotencyInterceptor` and `NotificationsGateway` with Redis/PostgreSQL for multi-instance deployments.
3. Executing live integration verification (`docker-compose.yml`, `prisma migrate dev`, `prisma/seed.ts`, and `migrate-mongo-to-postgres.ts --dry-run`) against real PostgreSQL 17, MinIO, and Mailpit instances (`[UNVERIFIED]`).

### Migration Phase Scorecard (1–5)

| Phase       | Scope                                                                                                                                                                                                                                 |    Score    | Rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1** | NestJS 12 (ESM), `oxlint`/Vitest, Zod env, `nestjs-pino`, `@nestjs/throttler`, Terminus `/health`, error filter, Helmet/CORS, `Idempotency-Key`, portal pages (`/`, `/health`, `/docs`, `/openapi.json`, `/changelog`, `/auth-guide`) | **4.5 / 5** | All scripts, Fastify security plugins, Scalar UI, non-throwing Terminus checks, and portal HTML pages are implemented and tested. Deducted `0.5` because `AllExceptionsFilter` uses a custom `{ statusCode, errorCode, message, details, requestId, timestamp }` envelope rather than strict RFC 7807 (`type`, `title`, `status`, `detail`, `instance`, `application/problem+json`), and `IdempotencyInterceptor` is in-memory only.                      |
| **Phase 2** | Normalized Prisma/Postgres schema (UUIDs, `NUMERIC(12,2)` money, enums, `refresh_tokens`, `order_items` snapshots, `audit_logs`, soft deletes, `GIN`/`pg_trgm` indexes, idempotent seed, legacy `Bill`/`Term` removed)                | **4.5 / 5** | `nestjs-backend/prisma/schema.prisma` cleanly normalizes all 10 tables with UUID FKs, `Decimal(12,2)`, enums, soft deletes, and `prisma/seed.ts` upserts. `GIN`/`pg_trgm` indexes are provided in `manual_search_indexes.sql`. Deducted `0.5` because `prisma migrate dev` and `prisma/seed.ts` have not been run against a live PostgreSQL 17 instance (`[UNVERIFIED]`).                                                                                 |
| **Phase 3** | `argon2`, `15m` access + rotated refresh tokens with reuse detection, dual Web (`HttpOnly` cookie + CSRF) & Mobile (Bearer + `deviceInfo`) transport, RBAC, and ownership guards                                                      | **4.0 / 5** | `argon2` hashing, `15m` JWTs, `refresh_tokens` rotation with reuse revocation, Web cookie+CSRF, Mobile Bearer, global `JwtAuthGuard`/`RolesGuard`, and `SupplierOwnershipGuard` all pass unit and E2E tests. Deducted `1.0` for Critical self-registration `role`/`supplierId` mass-assignment in `RegisterSchema` and non-failing dev secret defaults in `env.ts`.                                                                                       |
| **Phase 4** | Consolidated `/api/v1/orders`, transactional `order_items`, presigned uploads, `delivery-advices` + PoD, `payments` + CSV, PO PDF export, `dashboard`, WebSocket/FCM notifications                                                    | **4.0 / 5** | All 7 domain modules + `UploadsModule` + `NotificationsModule` (`WsAdapter`) are implemented and tested. Deducted `1.0` because `OrdersService.create` checks stock without decrementing `Product.availableQty`, `bulkUpdate` bypasses transition checks, `payments/export.csv` lacks CSV formula-injection escaping, and `DashboardService` buckets time-series in JS.                                                                                   |
| **Phase 5** | Idempotent Mongo-to-Postgres ETL (`--dry-run` + reconciliation), Vitest unit tests, Supertest E2E tests, and OpenAPI client generation                                                                                                | **4.0 / 5** | `migrate-mongo-to-postgres.ts` supports `--dry-run`, batching, deterministic UUID mapping, `OrderNew`/`Order` dedup, and sum reconciliation. Unit (6), integration (13), and Supertest E2E (1) suites all pass (20/20). Deducted `1.0` because `openapi-typescript` crashed under `typescript@7.1.2` (replaced by a minimal `scripts/generate-clients.mjs` stub) and the ETL script has not been run against a live Mongo+Postgres pair (`[UNVERIFIED]`). |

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
│   ├── main.ts                       # FastifyAdapter, WsAdapter, Helmet, CORS, Cookie, Scalar
│   ├── openapi.ts                    # Shared Swagger/OpenAPI DocumentBuilder
│   ├── openapi-export.ts             # Headless OpenAPI JSON exporter
│   ├── auth/                         # AuthModule, AuthService, DTOs, Guards, Decorators
│   ├── common/                       # @RawResponse, AllExceptionsFilter, Response & Idempotency interceptors
│   ├── config/env.ts                 # Zod envSchema + parseCorsOrigins()
│   ├── dashboard/                    # Role-aware KPIs & time-series
│   ├── database/                     # PG_POOL, DRIZZLE_DB (schema.ts), PrismaService
│   ├── delivery-advices/             # DeliveryAdvice CRUD + PoD attachment metadata
│   ├── health/                       # Non-throwing Terminus /health (DB, MinIO, Mailpit)
│   ├── notifications/                # WsAdapter WebSocket gateway + FCM/Email hooks
│   ├── orders/                       # Consolidated /api/v1/orders + timeline + PO PDF
│   ├── payments/                     # Payments CRUD + /export.csv
│   ├── products/                     # Products CRUD + supplier scoping
│   ├── suppliers/                    # Suppliers CRUD + search/pagination
│   ├── system/                       # Portal HTML routes (/, /changelog, /auth-guide)
│   └── uploads/                      # S3/MinIO presigned PUT URLs (/api/v1/uploads/presign)
└── test/
    ├── app.spec.ts                   # Portal, /health, 404 envelope, Zod env tests (6)
    ├── auth.spec.ts                  # Register, mobile/web login, reuse detection, RBAC (3)
    ├── procurement.spec.ts           # Presign, orders, timeline, PDF, CSV, dashboard (4)
    ├── e2e/app.e2e-spec.ts           # Listening Supertest E2E suite (1)
    └── unit/                         # AuthService (1), OrdersService (2), OwnershipGuard (3)
```

### Exact Versions & Scripts Snapshot

- **Runtime & TypeScript (`nestjs-backend/package.json` & `tsconfig.json`):**
  - `"type": "module"`, `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"target": "ES2023"`, `"strict": true`, `"emitDecoratorMetadata": true`, `"experimentalDecorators": true`.
  - Core deps: `@nestjs/common@^12.7.6`, `@nestjs/core@^12.7.6`, `@nestjs/platform-fastify@^12.7.6`, `@nestjs/platform-ws@^12.x`, `@nestjs/config@^12.1.2`, `@nestjs/throttler@^6.8.0`, `@nestjs/terminus@^12.2.1`, `@nestjs/swagger@^12.2.0`, `@scalar/nestjs-api-reference@^1.2.51`, `@fastify/helmet@^13.2.1`, `@fastify/cors@^11.4.3`, `@fastify/cookie`, `@prisma/client@^6.19.3`, `drizzle-orm@^0.45.4`, `argon2`, `jsonwebtoken`, `zod@^4.6.7`, `nestjs-pino@^5.3.2`, `pdfkit`, `@aws-sdk/client-s3`.
  - Dev deps: `typescript@^7.1.2`, `oxlint@^1.99.0`, `vitest@^5.1.2`, `supertest`, `prisma@^6.x`, `tsx@^4.23.16`, `mongodb`, `openapi-typescript`.
  - Scripts: `dev` (`tsx watch src/main.ts`), `build` (`tsc -p tsconfig.json`), `start` (`node dist/main.js`), `lint` (`oxlint src test`), `format`, `format:check`, `test` (`vitest run`), `openapi:export` (`npm run build && node dist/openapi-export.js`), `prisma:generate`, `prisma:validate`, `prisma:seed`, `migrate:mongo`, `clients:generate`.
- **Infrastructure (`nestjs-backend/docker-compose.yml`):**
  - `postgres:17-alpine` (port `5432`, `pg_isready` healthcheck)
  - `minio/minio:latest` (ports `9000`, `9001`, `/minio/health/live` healthcheck)
  - `axllent/mailpit:latest` (ports `1025` SMTP, `8025` HTTP API, `/api/v1/info` healthcheck)

### Leftover Legacy Artifacts

- **Repository Root (`d:\Misc Projects\misc-procurement-management-system-backend\`):** The legacy Express 4 + Mongoose 6 + Pug + `celebrate`/Joi application (`app.js`, `server.js`, `routes/`, `controllers/`, `services/`, `repository/`, `models/` including unused `bill.model.js` and `terms.model.js`) intentionally remains at the root alongside `nestjs-backend/` until cutover.
- **Inside `nestjs-backend/`:** Zero Express, Mongoose, `celebrate`, `50mb` base64, `Bill`, or `Term` artifacts exist. However, `src/database/schema.ts` (Drizzle `pgTable` definitions for `users`, `suppliers`, `orders`) coexists with `prisma/schema.prisma` and is unused by feature modules.

---

## 3. Implemented Features, Endpoints & Gap Matrix

### Endpoint & RBAC Matrix

| Module               | Route                                                                                     | Auth / Transport                             | RBAC (`@Roles`) & Ownership                                                                 | Status                                           |
| :------------------- | :---------------------------------------------------------------------------------------- | :------------------------------------------- | :------------------------------------------------------------------------------------------ | :----------------------------------------------- |
| **System**           | `GET /`, `/changelog`, `/auth-guide`                                                      | `@Public()`, `@SkipThrottle()`               | Public HTML portal pages                                                                    | **Implemented**                                  |
| **Health**           | `GET /health`                                                                             | `@Public()`, `@SkipThrottle()`               | Non-throwing Terminus (DB, MinIO, Mailpit)                                                  | **Implemented**                                  |
| **OpenAPI**          | `GET /docs`, `GET /openapi.json`                                                          | Public Fastify/Scalar routes                 | Public API docs                                                                             | **Implemented**                                  |
| **Auth**             | `POST /api/v1/auth/register`                                                              | `@Public()`                                  | Open (self-assigns `role`/`supplierId` — see Finding #1)                                    | **Partial** (Security gap)                       |
| **Auth**             | `POST /api/v1/auth/login`, `/refresh`, `/logout`                                          | `@Public()` (Web: Cookie+CSRF; Mobile: JSON) | Token rotation + reuse revocation                                                           | **Implemented**                                  |
| **Auth**             | `POST /api/v1/auth/logout-all`, `GET /me`                                                 | Global `JwtAuthGuard`                        | Any authenticated user                                                                      | **Implemented**                                  |
| **Auth**             | `POST /api/v1/auth/forgot-password`, `/reset-password`                                    | `@Public()`                                  | Token stored in `password_reset_tokens`                                                     | **Implemented**                                  |
| **Uploads**          | `POST /api/v1/uploads/presign`                                                            | Global `JwtAuthGuard`                        | Any authenticated user                                                                      | **Implemented**                                  |
| **Suppliers**        | `POST`, `PUT /:id`, `DELETE /:id` (`/api/v1/suppliers`)                                   | Global `JwtAuthGuard`                        | `SITE_MANAGER`, `PROCUREMENT`, `SENIOR`                                                     | **Implemented**                                  |
| **Suppliers**        | `GET /`, `GET /:id`                                                                       | Global `JwtAuthGuard`                        | `GET /:id` enforces `assertSupplierOwnership`                                               | **Implemented**                                  |
| **Products**         | `POST`, `PUT /:id`, `DELETE /:id` (`/api/v1/products`)                                    | Global `JwtAuthGuard`                        | All 4 roles; `SUPPLIER` scoped to `user.supplierId`                                         | **Implemented**                                  |
| **Products**         | `GET /`, `GET /supplier`                                                                  | Global `JwtAuthGuard`                        | `GET /` auto-filters `SUPPLIER` by `user.supplierId`                                        | **Implemented**                                  |
| **Orders**           | `POST /api/v1/orders`                                                                     | Global `JwtAuthGuard`                        | Any authenticated user; transactional `unitPriceSnapshot`                                   | **Partial** (No stock decrement)                 |
| **Orders**           | `GET /`, `/manager`, `/supplier`, `/:id`, `/:id/timeline`, `/:id/po-pdf`                  | Global `JwtAuthGuard`                        | `SUPPLIER` scoped via `supplierId` / `assertSupplierOwnership`                              | **Implemented**                                  |
| **Orders**           | `PUT /:id`, `POST /bulk-update`, `DELETE /:id`                                            | Global `JwtAuthGuard`                        | `PUT`: all 4 roles; `bulk-update`/`DELETE`: `SITE_MANAGER`, `PROCUREMENT`, `SENIOR`         | **Partial** (Bulk-update skips transition rules) |
| **Delivery Advices** | `POST`, `GET`, `/manager`, `/supplier`, `PUT /:id`, `DELETE /:id`                         | Global `JwtAuthGuard`                        | `SUPPLIER` scoped via `assertSupplierOwnership`; includes `podFileUrl`/`podFileKey`         | **Implemented**                                  |
| **Payments**         | `POST`, `GET /manager`, `GET /`, `GET /export.csv`, `GET /:id`, `PUT /:id`, `DELETE /:id` | Global `JwtAuthGuard`                        | `GET /`, `export.csv`, `GET /:id`, `PUT`, `DELETE`: `SITE_MANAGER`, `PROCUREMENT`, `SENIOR` | **Implemented**                                  |
| **Dashboard**        | `GET /api/v1/dashboard`                                                                   | Global `JwtAuthGuard`                        | All 4 roles (role-scoped KPIs & time-series)                                                | **Implemented**                                  |
| **Notifications**    | `WS /ws/notifications` + FCM/Email hooks                                                  | WebSocket (`WsAdapter`)                      | Broadcasts `order.approval`, `order.dispatch`, `payment.status`                             | **Partial** (In-memory broadcast, no WS auth)    |

### Legacy Defect Closure Verification (`ARCHITECTURE.md`)

- **Single Order API:** **Closed.** Legacy `/api/order` and `/api/orderNew` are consolidated into `/api/v1/orders` (`OrdersModule`) backed by `Order` and `OrderItem` in PostgreSQL.
- **Foreign-Key Relations vs. String IDs:** **Closed.** All relations in `prisma/schema.prisma` (`User.supplierId`, `Product.supplierId`, `Order.managerId`/`supplierId`, `OrderItem.orderId`/`productId`, `DeliveryAdvice.orderId`/`supplierId`/`managerId`, `Payment.managerId`/`orderId`) use `@db.Uuid` foreign keys.
- **Password Reset Persistence:** **Closed.** Dedicated `password_reset_tokens` table (`tokenHash`, `expiresAt`, `usedAt`) replaces undeclared Mongoose fields.
- **50 MB Base64 Payload Limit:** **Closed.** Removed 50 MB body parser config; `ProductsModule` and `DeliveryAdvicesModule` store `imageUrl`/`imageKey` and `podFileUrl`/`podFileKey` via `POST /api/v1/uploads/presign`.

---

## 4. Security, Data Integrity & Runtime Findings

### Critical

1. **Self-Registration Privilege Escalation**

   - **File/Symbol:** `nestjs-backend/src/auth/auth.dto.ts` (`RegisterSchema`), `nestjs-backend/src/auth/auth.service.ts` (`AuthService.register`)
   - **Observed Behavior:** `POST /api/v1/auth/register` is `@Public()` and parses `role` (`SITE_MANAGER | PROCUREMENT | SENIOR | SUPPLIER`) and `supplierId` directly from the request body into `prisma.user.create`.
   - **Risk/Consequence:** Any unauthenticated user can register as `SENIOR` or `PROCUREMENT`, gaining full approval, payment, and user/supplier management privileges, or bind to any `supplierId`.
   - **Minimal Fix:** Hardcode `role: Role.SITE_MANAGER` (or `SUPPLIER` only via admin invite) and omit `supplierId` on public `/register`; move privileged role/supplier assignment to an admin-only `@Roles(Role.SENIOR, Role.PROCUREMENT)` endpoint.

2. **Insecure Default Secrets & Cookie Flags in `envSchema`**
   - **File/Symbol:** `nestjs-backend/src/config/env.ts` (`envSchema`)
   - **Observed Behavior:** `JWT_ACCESS_SECRET` defaults to `"dev-access-secret-change-in-production"`, `JWT_REFRESH_SECRET` defaults to `"dev-refresh-secret-change-in-production"`, and `COOKIE_SECURE` defaults to `"false"`.
   - **Risk/Consequence:** If deployed to production with missing env vars, the app boots with publicly known JWT signing keys and transmits `refresh_token` cookies over plain HTTP.
   - **Minimal Fix:** In `validateEnv()`, throw an error when `NODE_ENV === "production"` if `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` are unset or match dev defaults, or if `COOKIE_SECURE !== true`.

### Important

3. **No Inventory Decrement or Concurrency Guard on Order Creation**

   - **File/Symbol:** `nestjs-backend/src/orders/orders.service.ts` (`OrdersService.create`)
   - **Observed Behavior:** Checks `product.availableQty < item.qtyRequested` inside `$transaction`, but never decrements `Product.availableQty`.
   - **Risk/Consequence:** Concurrent orders can pass the check simultaneously and oversell stock.
   - **Minimal Fix:** Execute `tx.product.updateMany({ where: { id: item.productId, availableQty: { gte: item.qtyRequested } }, data: { availableQty: { decrement: item.qtyRequested } } })` and throw `BadRequestException` if `count === 0`.

4. **In-Memory `IdempotencyInterceptor` & Unauthenticated `NotificationsGateway`**

   - **File/Symbol:** `nestjs-backend/src/common/interceptors/idempotency.interceptor.ts`, `nestjs-backend/src/notifications/notifications.gateway.ts`
   - **Observed Behavior:** `IdempotencyInterceptor.store` is an unbounded in-memory `Map` that does not hash `req.body`; `NotificationsGateway.handleConnection` accepts any WebSocket client without JWT verification and broadcasts all events to all connected sockets.
   - **Risk/Consequence:** Multi-instance deployments lose idempotency and cross-pod notifications; a reused `Idempotency-Key` with a different body returns stale data; any anonymous client connecting to `/ws/notifications` receives procurement/payment events.
   - **Minimal Fix:** Back idempotency with Redis/PostgreSQL (storing `requestHash = sha256(body)`), and authenticate WebSocket connections via JWT token on handshake (`handleConnection`) filtering broadcasts by `recipientUserIds`/`recipientSupplierId`.

5. **Bulk Order Update Bypasses State Transition Rules**

   - **File/Symbol:** `nestjs-backend/src/orders/orders.service.ts` (`OrdersService.bulkUpdate`)
   - **Observed Behavior:** `updateMany` applies `approval`/`status` across all `ids` without checking the `CANCELLED -> DELIVERED` or `DELIVERED -> PLACED` guards enforced in `OrdersService.update`.
   - **Risk/Consequence:** Bulk updates can resurrect cancelled orders or revert delivered orders.
   - **Minimal Fix:** Fetch target orders inside `$transaction`, validate transitions per order, or constrain `where` clauses (e.g., `status: { not: FulfillmentStatus.CANCELLED }`).

6. **CSV Formula Injection in Payment Export**

   - **File/Symbol:** `nestjs-backend/src/payments/payments.service.ts` (`PaymentsService.csvEscape`)
   - **Observed Behavior:** `csvEscape` only quotes values containing `,`, `"`, or `\n`.
   - **Risk/Consequence:** A `paymentName` starting with `=`, `+`, `-`, or `@` can execute formulas when opened in Excel/LibreOffice.
   - **Minimal Fix:** Prefix values matching `/^[=+\-@]/` with a single quote (`'`) before quoting.

7. **Custom Error Envelope vs. Strict RFC 7807 & Unauthenticated Portal/Docs**
   - **File/Symbol:** `nestjs-backend/src/common/filters/all-exceptions.filter.ts`, `nestjs-backend/src/main.ts`, `nestjs-backend/src/health/health.controller.ts`
   - **Observed Behavior:** `AllExceptionsFilter` returns `{ statusCode, errorCode, message, details, requestId, timestamp }` rather than RFC 7807 (`type`, `title`, `status`, `detail`, `instance`, `application/problem+json`). `/docs`, `/openapi.json`, `/auth-guide`, and `/health` (which exposes `MINIO_ENDPOINT` and `MAILPIT_HTTP_URL`) are publicly accessible.
   - **Minimal Fix:** Map `AllExceptionsFilter` to RFC 7807 fields if required by API consumers, and gate `/docs`, `/openapi.json`, and internal URLs in `/health` when `NODE_ENV === "production"`.

### Improvement

8. **Dual ORM Coexistence (`DrizzleModule` + `PrismaService`):** `nestjs-backend/src/database/database.module.ts` exports both `DRIZZLE_DB` (`src/database/schema.ts`) and `PrismaService`, while all modules use `PrismaService`. Remove unused Drizzle `schema.ts` or consolidate on Prisma to prevent schema drift.
9. **Sequential `orderItem` Updates & JS Time-Series Bucketing:** `OrdersService.update` loops `tx.orderItem.updateMany` sequentially; `DashboardService.getStats` fetches up to 500 order timestamps to bucket in JS instead of SQL `DATE_TRUNC`.
10. **OpenAPI Client Generator Degradation:** `openapi-typescript` failed under `typescript@7.1.2` (`createKeywordTypeNode` TypeError), so `scripts/generate-clients.mjs` currently emits minimal `paths`/`schemas` stubs (`generated/api-types.ts`) rather than full typed request/response DTOs.
11. **Live Container & ETL Verification `[UNVERIFIED]`:** `docker-compose.yml`, `prisma migrate dev`, `prisma/seed.ts`, and `scripts/migrate-mongo-to-postgres.ts` have not been executed against live databases.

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
        Portal["Portal & Docs (/, /health, /docs Scalar, /openapi.json, /changelog, /auth-guide)"]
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
    C["POST /api/v1/orders<br/>$transaction: validate Products,<br/>snapshot unitPriceSnapshot, create Order + OrderItems"] --> A1["audit_logs: ORDER_CREATED"]
    A1 --> U["PUT /api/v1/orders/:id or /bulk-update<br/>Approval / Fulfillment transitions"]
    U --> A2["audit_logs: ORDER_APPROVED / STATUS_*"]
    U --> N1["NotificationsService:<br/>WS + Email/FCM hook"]
    U --> D["POST /api/v1/delivery-advices<br/>+ Presigned POD (podFileUrl/podFileKey)"]
    D --> N2["NotificationsService: order.dispatch"]
    U --> P["POST /api/v1/payments<br/>Decimal(12,2) + audit_logs"]
    P --> N3["NotificationsService: payment.status"]
    A1 --> TL["GET /api/v1/orders/:id/timeline"]
    A2 --> TL
    C --> PDF["GET /api/v1/orders/:id/po-pdf (PDFKit)"]
    P --> CSV["GET /api/v1/payments/export.csv"]
```

---

## 6. Verification Evidence & Next-Decision Matrix

### Verification Evidence (Observed Command Outputs)

| Check                          | Command                                                                                     |       Result       | Scope & Conditions                                                                                                                                                                                                                                            |
| :----------------------------- | :------------------------------------------------------------------------------------------ | :----------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Prisma Schema**              | `npx prisma validate`                                                                       |      **PASS**      | `The schema at prisma\schema.prisma is valid 🚀`                                                                                                                                                                                                              |
| **Linter**                     | `npx oxlint src test scripts`                                                               |      **PASS**      | `Found 0 warnings and 0 errors.` (62 files)                                                                                                                                                                                                                   |
| **Typecheck (App)**            | `npm run build` (`tsc -p tsconfig.json`)                                                    |      **PASS**      | 0 errors                                                                                                                                                                                                                                                      |
| **Typecheck (Scripts)**        | `tsc --noEmit --ignoreConfig prisma/seed.ts scripts/migrate-mongo-to-postgres.ts`           |      **PASS**      | 0 errors                                                                                                                                                                                                                                                      |
| **Unit, Integration & E2E**    | `npm test` (`vitest run`)                                                                   |      **PASS**      | **7/7 files, 20/20 tests passed** (`ownership.guard.spec.ts` [3], `orders.service.spec.ts` [2], `auth.service.spec.ts` [1], `app.spec.ts` [6], `procurement.spec.ts` [4], `auth.spec.ts` [3], `app.e2e-spec.ts` [1]) using mocked `PrismaService` & `PG_POOL` |
| **OpenAPI Export**             | `npm run openapi:export`                                                                    |      **PASS**      | Generated `nestjs-backend/openapi.json`                                                                                                                                                                                                                       |
| **Client Generation**          | `npm run clients:generate`                                                                  |    **PARTIAL**     | `openapi-typescript` failed on `typescript@7.1.2`; `scripts/generate-clients.mjs` generated stub `generated/api-types.ts`                                                                                                                                     |
| **Formatting**                 | `npm run format:check` (repo root)                                                          |      **PASS**      | `All matched files use Prettier code style!`                                                                                                                                                                                                                  |
| **Live DB / Containers / ETL** | `docker-compose up`, `prisma migrate dev`, `prisma/seed.ts`, `migrate-mongo-to-postgres.ts` | **`[UNVERIFIED]`** | Not executed against live PostgreSQL 17 / MinIO / Mailpit / MongoDB instances                                                                                                                                                                                 |

### Next-Decision Matrix

| Option                                                      | Scope                                                                                                                                                                                                                                        |        Effort         |      Risk      | Recommendation                                                                                                          |
| :---------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------: | :------------: | :---------------------------------------------------------------------------------------------------------------------- |
| **A. Fix Security Blockers & Run Live Docker Verification** | Lock down `/register` role/supplierId assignment, enforce prod secrets in `env.ts`, add atomic stock decrement & CSV formula escaping, boot `docker-compose.yml`, run `prisma migrate dev` + `manual_search_indexes.sql` + `prisma/seed.ts`. | **Medium (1–2 days)** |    **Low**     | **Recommended First Step** — Eliminates all Critical/Important findings and verifies real DB/MinIO/Mailpit integration. |
| **B. Staging Shadow Traffic + Mongo ETL Dry Run**           | Run `migrate-mongo-to-postgres.ts --dry-run` against a staging MongoDB dump, inspect `migration-report.json` reconciliation, and add Redis-backed `IdempotencyInterceptor` + WS JWT auth.                                                    | **Medium (2–3 days)** | **Low–Medium** | **Recommended Second Step** — De-risks data migration and multi-instance scaling before production cutover.             |
| **C. Full Typed Frontend SDK Generation**                   | Add `openapi-typescript` (with TS 5 dev tool or `orval`) to generate full request/response DTOs for Angular/React/Ionic/React Native clients.                                                                                                |  **Small (0.5 day)**  |    **Low**     | **Optional / Parallel** — Unblocks strongly typed frontend integration.                                                 |
