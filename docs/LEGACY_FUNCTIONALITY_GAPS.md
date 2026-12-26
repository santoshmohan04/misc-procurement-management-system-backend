# Legacy functionality gaps

This is a gap inventory, not authorization to implement Phase 1. No Bills or
Terms behavior is declared obsolete. No legacy source was removed to satisfy
an assumption about parity.

## Missing or partially migrated

| Area | Evidence | Gap / recommended next-phase decision |
| --- | --- | --- |
| User administration | Legacy `routes/user.route.js`, `services/user.service.js`; Nest `auth.controller.ts` | No list, general update or delete endpoints. Nest `me` exposes limited claims, not a complete profile. Decide ownership, field editing and delete semantics before implementing. |
| User cutover | Legacy bcrypt hash in `User.password`; Nest `AuthService.login` only calls `argon2.verify`; migration copies hashes verbatim | Existing migrated users cannot log in with their legacy passwords without an approved bcrypt compatibility/reset strategy. Do not copy active refresh tokens as if they are Nest sessions. |
| Password recovery | Legacy reset fields absent from `models/user.model.js`; Nest separate token table and SMTP | Legacy reset likely broken under Mongoose strict mode; Nest implementation exists but SMTP failure only logs and still returns `sent:true`. Verify email and link shape/TTL with frontend. |
| Orders and OrderNew | Legacy `services/order.service.js` overwrites supplier with user ID; `delivery.repository.js` is separate active router implementation | Consolidation exists but that old supplier behavior must not silently become a data contract; validate old records/consumers. Nest `bulk-update` no longer permits date/address fields, and order update is whitelisted; decide compatibility. |
| Data shapes and status enums | Legacy `models/order.model.js`, `schema/order.schema.js`; Nest Prisma and Zod | `qty` → `qtyRequested`, `available` → `availability`, `deliveredQuantity` → `qtyDelivered`, plus status aliases `PROCEED`→`PROCESSING`, `INPROGRESS`→`IN_PROGRESS`, `DELEVERED`→`DELIVERED`. Legacy acceptance of arbitrary status strings and unvalidated orderNew updates must be handled explicitly. |
| Supplier scoping | Legacy user `supplier` is a string; `seedUiData.js` can put `"Supplier N"` labels there; Nest requires UUID `supplierId` | The migration only maps IDs that exactly match supplier Mongo IDs; seeded label values, historic records and supplier-linked access need reconciliation. |
| Product images/uploads | Legacy `Product.image` accepts strings (including base64); Nest `imageUrl/imageKey` and S3 presign | ETL writes a `migrated/<id>` key for non-HTTP images but does not transfer bytes. Determine whether data URLs/base64 need object storage migration and URL preservation. |
| Bills | `models/bill.model.js`, `repository/bill.repository.js` | No routes, services or controllers; repository implements save/list/by ID/by child/update/delete; Prisma/ETL do not include Bill. `childId` and `item` are not linked to a known procurement entity. Requires stakeholder decision, not automatic retirement. |
| Terms | `models/terms.model.js`, `repository/terms.repository.js` | No routes, services or controllers; repository implements create/list/update/delete (no get by ID); Prisma/ETL omit Term. `title`, `description`, `accept`, `userID` are retained. Requires stakeholder decision, not automatic retirement. |
| Dashboard | Legacy `repository/dashboard.repository.js`; Nest `dashboard.service.ts` | Different response shape and scoping. The new supplier role sees dashboard, SITE_MANAGER sees own manager data (legacy global for manager roles); supplier payment KPI is zeroed via an impossible ID. Frontend adaptation and ownership policy needed. |
| ETL | `nestjs-backend/scripts/migrate-mongo-to-postgres.ts` | No Bills/Terms or file bytes; dry-run copies Mongo sums to PostgreSQL sums (not actual comparison); order dedup uses a signature that can collapse distinct records; existing ID mapping is not updated for pre-existing email/upsert conflicts; skipped order items/advices/payments are not all warned; old payment/order relation absent in source. Verify against a disposable data set before any approved migration. |
| Notifications | Legacy only password SMTP; Nest `notifications/` | New WebSocket broadcasts all events to all connected clients; no handshake auth or recipient filtering. FCM hook is optional/stub; default SMTP failures are logged, not surfaced. Do not treat this as production-ready parity. |
| API contracts | `utils/success.js`, Nest interceptors and controllers | IDs, URLs, bodies, envelopes, errors, list shapes and RBAC differ. An integration/consumer contract test is required; no frontend checkout is present. |
| Legacy test coverage | `migration-reference/test/*/.gitkeep` | No legacy executable tests; business verification was static only. Nest tests mock Prisma/PG and are not live integration proof. |

## Explicitly not retired

- Bills and Terms: unwired artifacts retained; business ownership and need
  are unknown. Do not delete, ignore their data, or classify them as obsolete.
- The old order API: not deleted; it shares the same Mongo `Order` with
  `OrderNew`. Its supplier overwrite is suspicious but not silently fixed in
  legacy source.
- Legacy SMTP and Mongo utilities remain reference assets. No migration
  script, source code, or production environment was removed.
