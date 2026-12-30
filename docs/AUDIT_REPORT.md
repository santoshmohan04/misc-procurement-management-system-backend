# Backend audit and pending work

Cross-checked 2026-12-30 against root source, Prisma schema, package/lock,
OpenAPI and tests. This replaces the earlier nested-layout scorecard; it is a
static review plus local verification, not a live deployment or security
certification. The [final restructuring report](PHASE_1_REPOSITORY_RESTRUCTURING_REPORT.md)
retains the historical movement evidence. For migration requirements see
[readiness](MIGRATION_READINESS.md) and [reconciliation](MONGO_POSTGRES_RECONCILIATION.md).

## Pending implementation and fixes

| Priority | Finding / pending work | Source / action |
| --- | --- | --- |
| P0 | WebSocket handshake is unauthenticated; broadcasts reach every connected socket, regardless of recipient fields. | `src/notifications/notifications.gateway.ts`, `notifications.service.ts`: authenticate, filter recipients and use a shared broker for multi-instance deployments; add tests. |
| P0 | Idempotency is an unbounded process-local `Map`, keyed only by method/URL/key; it does not bind user or body hash and replays raw bodies that can carry the previous request ID/timestamp. In-progress entries are not cleared on expiry. | `src/common/interceptors/idempotency.interceptor.ts`: durable scoped key + hash + bounded/expired records and explicit replay semantics; coordinate with response envelope. |
| P0 | `POST /api/v1/orders` has no role gate; does not enforce product/supplier consistency or reject duplicate product IDs before stock updates. The latter can decrement twice and then fail the unique order-line insert. | `src/orders/orders.controller.ts`, `orders.service.ts`: approve role policy, validate supplier and unique products before mutations, and add conflict/transaction tests. |
| P0 | An unlinked `SUPPLIER` can obtain global order, product, delivery-advice and dashboard order scopes; supplier list itself is global. The same order `GET /:id` is ownership checked, but list paths can omit scope. | `src/orders/orders.service.ts`, `products/products.controller.ts`, `delivery-advices/delivery-advices.service.ts`, `dashboard/dashboard.service.ts`, `suppliers/suppliers.controller.ts`: explicitly reject unlinked suppliers or return empty scopes; decide whether global supplier directory is intended. |
| P0 | Delivery advice creation accepts a mismatched supplied `supplierId`/`managerId` when the caller is not a supplier; for a supplier it can use `order.supplierId` when unlinked and only checks the selected value, not `order.supplierId`. Updates enforce ownership, but deletion does not accept user context (manager roles only). | `src/delivery-advices/`: validate order ownership and consistency for create; decide whether delete needs manager/supplier ownership; add negative tests. |
| P0 | Passwords copied from Mongo are bcrypt, but login always calls `argon2.verify`; malformed/unsupported hashes can produce server errors instead of an explicit migration/reset response. | `src/auth/auth.service.ts`, `scripts/migrate-mongo-to-postgres.ts`: implement approved bcrypt compatibility/re-hash or mandatory reset and safe invalid-hash handling. |
| P1 | Three legacy user operations are absent: list, general update and delete. `me` returns only claims. Registration publicly creates SITE_MANAGER; role assignment is admin-only but there is no bootstrap/provisioning workflow in the app. | `src/auth/`: decide/implement safe list, self-service, deletion and provisioning policy; exclude secrets and enforce field/role authorization. |
| P1 | Web documentation says access tokens are stored in HttpOnly cookies, but the controller only sets refresh/CSRF cookies. The guard also checks an `access_token` cookie it cannot obtain from this API. | `src/auth/auth.controller.ts`, `guards/jwt-auth.guard.ts`, `src/system/system.service.ts`: implement access-cookie transport or correct the guide and document Bearer transport for web. |
| P1 | The auth guide advertises user list/delete, supplier read and dashboard access that differ from current roles/implementation; it says supplier dashboard is unavailable, though the controller explicitly permits it. The landing page links `/docs` even in production where it is not mounted. | `src/system/system.service.ts`: align the runtime guide and production portal with actual/approved policy. |
| P1 | Order updates let all four roles change approval and status; bulk updates have no per-order owner check; manager lists can be called by non-managers; supplier payment creation and manager route are available without role gates. | `src/orders/`, `src/payments/`: approve role/ownership matrix, scope manager operations and validate mutations, including order item ownership/quantities. |
| P1 | Order item updates use `updateMany` without checking matched rows; nonexistent item IDs are silently ignored. No delivered/requested quantity or availability consistency is enforced; stock is not restored on cancellation/deletion. | `src/orders/orders.service.ts`: decide inventory/fulfillment semantics and implement explicit errors/reconciliation. |
| P1 | The supplier soft-delete/create flow checks for a nondeleted email but then attempts a duplicate insert on the same email when a soft-deleted record exists; unique email remains reserved. | `src/suppliers/suppliers.service.ts`: explicitly restore or reject/return a clear conflict; add a regression test. |
| P1 | Prisma has no checked-in initial migration; manual search indexes are separate. ETL reports false dry-run equality, merges records by weak signatures, stores predicted rather than actual IDs, and omits Bills/Terms and image bytes. | `prisma/README.md`, `scripts/migrate-mongo-to-postgres.ts`: approve schema baseline and implement the [reconciliation contract](MONGO_POSTGRES_RECONCILIATION.md) before any data cutover. |
| P1 | Current OpenAPI is incomplete: only 14 component schemas, missing explicit request/response field types, parameters and descriptions on many routes. The tracked generator emits generic `unknown`/`Record` types and assumes `200` for every method. | `src/openapi.ts`, controllers, `scripts/generate-clients.mjs`: add contract DTOs/parameters/responses, correct status codes and use a compatible field-level generator. |
| P1 | Full and production-only npm audit currently report 4 high package rows / 2 underlying advisories; dependency tree shows Prisma CLI reachable through `@prisma/client`'s peer dependency. `prisma@6.19.3` is directly declared in dev dependencies, but production-only is not currently a clean audit. | `package.json`, `package-lock.json`: approve a compatible Prisma/transitive fix and rerun audits, generation, build and tests; do not assume npm's suggested Prisma 8 is a drop-in. |
| P2 | Formatting fails in the checkout; Prettier default `lf` conflicts with existing CRLF files (63 files warned in the current Windows checkout). | `npm run format:check`: agree on a line-ending policy (`.gitattributes`/Prettier) and normalize or verify with an explicit override without overwriting unrelated work. |
| P2 | Notifications' FCM is a stub; default SMTP failures are logged, while password reset still returns `sent:true` on SMTP failure. There is no production mail/storage service verification. | `src/notifications/`, `src/auth/auth.service.ts`: wire providers and decide observable delivery/failure policy; test live SMTP/S3. |
| P2 | Dashboard's time-series takes oldest 500 selected orders, not latest 500; supplier payment KPI uses an impossible ID to return zero; some PostgreSQL/MinIO/Mailpit health checks are not proven live. | `src/dashboard/dashboard.service.ts`, `src/health/health.controller.ts`: choose range/scope and explicit exclusions; run live checks. |

## Local verification

| Command | Current result |
| --- | --- |
| `npm run build` | Pass (Node 22.22.3 / npm 10.9.8 in this checkout). |
| `npm run lint` | Pass (exit 0). |
| `npm test` | 7 files / 22 tests pass; Prisma and PG are mocked, not live integration proof. |
| `npm run prisma:validate` | Fails without `DATABASE_URL` (P1012); passes with a process-only placeholder, without connecting. |
| `npm run openapi:export` / `npm run clients:generate` | Both pass; 33 paths / 46 operations / 14 schemas. Generic output remains a limitation. |
| `npm exec -- openapi-typescript --help` | Fails at startup under TypeScript 7.1.2 (`ts.factory` undefined). |
| `npm audit --json` / `npm audit --omit=dev --json` | Both returned 4 high, 0 critical (2 advisories plus dependency propagation); not remediated. |
| `npm run format:check` | Fails: 63 files; `prettier --end-of-line auto --check src/app.module.ts` passes, confirming the checkout's line-ending conflict for that sample. |

No live PostgreSQL, Mongo snapshot/ETL, MinIO, SMTP, frontend, Docker or deployment
was executed. The application source was not changed as part of this documentation
cross-check; pending items above are reported, not fixed.
