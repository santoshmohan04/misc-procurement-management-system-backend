# Architecture and runtime flows

This document describes the active backend at the repository root. The
Express/Mongoose application is retained unchanged under `migration-reference/`
for historical comparison; see the [legacy inventory](LEGACY_API_INVENTORY.md)
and [parity matrix](API_PARITY_MATRIX.md).

## Runtime and layers

| Layer | Active implementation |
| --- | --- |
| HTTP | Node.js ESM, NestJS 12, Fastify; global prefix is not configured, so controllers declare their own paths. |
| Configuration | `src/config/env.ts` validates environment with Zod; `src/main.ts` registers Helmet, CORS, cookies and the WebSocket adapter. |
| Security | Global throttler, JWT guard and roles guard; supplier ownership is checked by a helper or explicit guard. The API uses `/api/v1`; there is no `/api` alias. |
| Persistence | Prisma Client 6 / PostgreSQL 18; `src/database/` also provides a `pg` pool for connectivity checks. `prisma/schema.prisma` declares 10 models. |
| Cross-cutting | `src/common/`: success envelope, exception filter and an in-process idempotency interceptor; `nestjs-pino` provides logging. |
| Domains | Auth, suppliers, products, orders, delivery advices, payments, dashboard, uploads and notifications. |
| Portal | `GET /`, `/changelog`, `/auth-guide` return HTML; `GET /health` is a separate public check. `/docs` and `/openapi.json` are registered only outside production. |

```text
Client -> Fastify -> Throttler / JWT / Roles -> Controller -> Service -> Prisma -> PostgreSQL
                                        |-> Uploads -> S3-compatible object storage
                                        |-> Notifications -> WebSocket / SMTP / optional FCM hook
```

## Data model and procurement flow

- `User` references an optional `Supplier`; `RefreshToken` and `PasswordResetToken`
  reference `User`. `Product` belongs to a supplier and uses `(supplierId, itemName)`
  as a unique key.
- `Order` references manager and supplier and owns `OrderItem` lines. Each line
  references a product and stores a `Decimal(12,2)` unit-price snapshot.
  `OrderItem` is unique by `(orderId, productId)`.
- `DeliveryAdvice` references order, supplier and manager; it stores quantity,
  unit price, total and optional PoD metadata. `Payment` references manager and
  optionally an order. `AuditLog` stores actor/action/entity metadata.
- The active order API is `POST /api/v1/orders`: it takes a supplier ID and
  item quantities, snapshots prices and atomically decrements product stock in a
  transaction. `PUT /api/v1/orders/:id` and `/bulk-update` validate limited
  status transitions; PDF, timeline and notifications are separate features.
- The dashboard aggregates order and payment data; `GET /api/v1/payments/export.csv`
  exports payments and `POST /api/v1/uploads/presign` signs S3 PUT requests.

## Authentication and client integration

- `POST /api/v1/auth/register` is public, forces `SITE_MANAGER`, and disallows
  role/supplier input. `PATCH /api/v1/auth/users/:id/role` is available to
  `SENIOR` / `PROCUREMENT` and revokes active refresh tokens on assignment.
- Passwords for new/reset accounts use Argon2; access JWTs default to 15 minutes
  and refresh JWTs to 14 days. Refresh tokens are hashed in PostgreSQL, rotate,
  and revoke active sessions if an already-revoked token is reused.
- Mobile login/refresh return access and refresh tokens in JSON; protected
  requests use `Authorization: Bearer <accessToken>`.
- Web login/refresh set `refresh_token` (HttpOnly) and `csrf_token` (readable)
  cookies. The access token is returned in JSON and is not set as a cookie;
  the guard has a fallback to an `access_token` cookie, but the controller never
  sets it. Web clients must send the returned access token as Bearer unless
  access-cookie issuance is implemented. The public refresh endpoint checks
  `X-CSRF-Token`; protected cookie-authenticated mutations also check CSRF.
- `GET /api/v1/auth/me` returns current claims, not a full editable profile.
  General list/update/delete user endpoints are not implemented.

## Contracts and operational limitations

- Successes are `{statusCode,data,message,requestId,timestamp}`; the current
  error envelope is `{statusCode,errorCode,message,details,requestId,timestamp}`,
  not RFC 7807. Raw portal/health/PDF/CSV routes bypass the success envelope.
- The generated OpenAPI currently contains 33 paths, 46 operations and 14 schema
  names. Controllers declare 49 operations including 3 portal routes omitted from
  OpenAPI; `/docs` and `/openapi.json` are separate runtime registrations.
  See [client generation](CLIENT_GENERATION.md) for the incomplete schema/DTO
  and generated type limitations.
- WebSocket connections are unauthenticated and broadcast to all clients.
  Idempotency is process-local and does not bind the key to a request hash or
  user. These and further ownership, migration and infrastructure issues are
  listed in [the audit](AUDIT_REPORT.md) and [readiness](MIGRATION_READINESS.md).
- No frontend checkout, CI workflow or live database/service validation is
  evidenced here. The checked-in Prisma migrations directory contains manual
  index SQL only, not an initial schema migration.
