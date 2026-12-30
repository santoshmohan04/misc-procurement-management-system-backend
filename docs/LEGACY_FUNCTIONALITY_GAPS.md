# Legacy functionality gaps

This is a gap inventory, not authorization to implement unresolved work. No Bills or
Terms behavior is declared obsolete. No legacy source was removed to satisfy
an assumption about parity.

Current owner and implementation priorities are in the [audit](AUDIT_REPORT.md).
The structure move is complete; the remaining items are business/API/data
decisions, not obsolete nested-backend movement work.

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
| ETL | `scripts/migrate-mongo-to-postgres.ts` | No Bills/Terms or file bytes; dry-run copies Mongo sums to PostgreSQL sums (not actual comparison); order dedup uses a signature that can collapse distinct records; existing ID mapping is not updated for pre-existing email/upsert conflicts; skipped order items/advices/payments are not all warned; old payment/order relation absent in source. Verify against a disposable data set before any approved migration. |
| Notifications | Legacy only password SMTP; Nest `notifications/` | New WebSocket broadcasts all events to all connected clients; no handshake auth or recipient filtering. FCM hook is optional/stub; default SMTP failures are logged, not surfaced. Do not treat this as production-ready parity. |
| Web authentication and published guide | Nest `auth.controller.ts` and `system.service.ts` | The guide says access tokens are HttpOnly cookies; only refresh/CSRF cookies are issued. The access-token cookie fallback is not populated by the controller; align transport and documentation. |
| Supplier scoping and delivery | Nest order/product/advice/dashboard and supplier services | An unlinked supplier can receive global lists/dashboard order data; global supplier directory visibility is undecided. Delivery advice can accept mismatched supplied IDs for non-supplier callers. |
| API contracts | `utils/success.js`, Nest interceptors and controllers | IDs, URLs, bodies, envelopes, errors, list shapes and RBAC differ. An integration/consumer contract test is required; no frontend checkout is present. |
| Legacy test coverage | `migration-reference/test/*/.gitkeep` | No legacy executable tests; business verification was static only. Nest tests mock Prisma/PG and are not live integration proof. |

## Business decisions required

| Decision | Evidence and recommended default |
| --- | --- |
| User list/update/delete | Legacy `routes/user.route.js` and `repository/user.repository.js`; Nest `auth.controller.ts` only exposes `me` and role PATCH. Confirm whether all three are required, which roles may administer others, self-service scope, email verification and soft-delete/FK policy. Recommended default: implement safe equivalents, not legacy secret exposure or arbitrary field mutation. |
| Bills | `models/bill.model.js:5-29` and `repository/bill.repository.js:4-68`: save (`Bill.create`), list (`find({})`), by ID, by child (`find({childId})`), update with `{new:true}` and hard delete. `billName`, `childId`, `totalBill`, `status` are required; `item` is optional `Array`; timestamps exist and `versionKey` is disabled. `status` is Boolean, not a payment status; no monetary decimal, item schema, currency or child FK. `getBillByChildId` tests `if (!bill)` although `find()` returns `[]`, so an empty result is success, not 404. Other missing-ID branches throw 404 but outer catch rewrites to 500. No route/controller/service imports these functions. |
| Terms | `models/terms.model.js:5-18` and `repository/terms.repository.js:4-38`: create, list, update and hard delete; no by-ID read, no route/controller/service caller, no timestamps. `title`/`description` are optional strings; `accept` defaults false; `userID` is a string defaulting to `"user still didn't accept the term"`, not a user FK. No acceptance timestamp, version or audit trail. Update/delete return null when absent rather than throwing 404. |
| Bills/Terms data and ownership | Neither has a Nest module, Prisma model or ETL collection entry. Do not assume daycare/template origin means obsolete. Confirm a business owner, whether Mongo collections contain data, whether an external/legacy consumer exists, and whether to archive, explicitly retire with signoff, or implement a procurement-facing API. No API changes were made. |
| Order API differences | Old `/order` validates Joi and service restricts creation to `SITE_MANAGER`, but overwrites supplied `supplier` with the manager's `user._id` and never sets `manager`; the `Order` model expects supplier to reference Supplier. `/orderNew` is the feature-rich surface: it sets manager from current user, preserves supplied supplier, supports search, manager/supplier lists and bulk updates; no Joi and no stock transaction. Both use the same Mongo `Order` model; `models/delivery.model.js` is only a stub. Decide whether old misassigned orders need remediation and whether to use `/orderNew` as canonical behavior. |
| Order ownership and state | Nest consolidated `POST /orders` is authenticated but has no role gate; does not assert that product supplier equals order supplier; an unlinked SUPPLIER can list global orders/products/advice/dashboard scope when optional filters are absent. Nest update allows all four roles but does not restrict approval to procurement/senior. Confirm role/ownership policy and whether these are compatibility defects to address in Phase 1. |
| Dashboard and notifications | Confirm SITE_MANAGER scope vs legacy global totals, supplier access and whether dashboard payments are visible to supplier; time-series currently uses oldest 500 selected orders. Confirm whether WebSocket must authenticate and filter recipients before exposure; it currently broadcasts to all connected clients. |

## ETL and reconciliation blockers

See [MongoDB-to-PostgreSQL reconciliation](MONGO_POSTGRES_RECONCILIATION.md) for
the full report contract and record/relationship/inventory/financial checks.
The current script does not handle Bills/Terms, password compatibility,
unresolved supplier aliases, product image bytes, order-item quantity/price
fidelity, duplicate natural keys, target ID conflicts or a true dry-run
comparison. No migration was executed.

## Explicitly not retired

- Bills and Terms: unwired artifacts retained; business ownership and need
  are unknown. Do not delete, ignore their data, or classify them as obsolete.
- The old order API: not deleted; it shares the same Mongo `Order` with
  `OrderNew`. Its supplier overwrite is suspicious but not silently fixed in
  legacy source.
- Legacy SMTP and Mongo utilities remain reference assets. No migration
  script, source code, or production environment was removed.
