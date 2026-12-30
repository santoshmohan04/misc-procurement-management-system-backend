# API parity matrix

Status is static source parity, not live database or frontend verification.
**Mapped** = same business capability exists; **partial** = capability exists
with significant contract/behavior differences; **missing** = no corresponding
Nest endpoint; **not retired** = unwired legacy functionality is not assumed
obsolete. Both Express prefixes (`/api` and `/api/v1`) are shown once below.
The active Nest API uses only `/api/v1` and plural/kebab paths.

Closure result: **45/45** legacy API operations are present in this matrix;
42 have a confirmed Nest route (41 partial and 1 mapped) and 3 are missing.
The separate `GET /` page is not an API operation; it is shown separately for
reference. The current controller count is 49 including 3 portal routes; exported
OpenAPI has 46 operations/33 paths/14 schemas because those portal routes are excluded.
`mapped` means a route exists, not exact wire parity:
even reset-password differs in persistence, TTL, email and session behavior.
For every table row, `:id`, `:orderId`, `:supplierId` are path parameters, not
literal strings; the legacy IDs are Mongo ObjectIds where validation applies.

| Legacy operation | Nest counterpart | Status | Differences requiring decisions/tests |
| --- | --- | --- | --- |
| `GET /` | `GET /` | partial | Nest HTML status card; `GET /health` is separate; no Pug view |
| `POST /forgot-password` | `POST /api/v1/auth/forgot-password` | partial | Nest 15-minute reset vs legacy 10; `/reset-password?token=` vs `/reset-password/<token>`; unknown email returns `{sent:true}` vs legacy 404; SMTP failure logged while response still says sent; legacy Mongoose reset fields are undeclared |
| `POST /reset-password` | `POST /api/v1/auth/reset-password` | mapped | token/newPassword, but Nest token table, Argon2 and session revocation; legacy token fields undeclared |
| `POST /user` | `POST /api/v1/auth/register` | partial | Nest locks registration to SITE_MANAGER, no role/supplier; legacy Joi permits role and conditional siteName; Nest allows siteName independent of role. Nest registration returns 201 + user object; legacy `res.json` returns 200 + string data; Nest requires 8-character password vs legacy Joi 6-character pattern |
| `POST /user/login` | `POST /api/v1/auth/login` | partial | `token`/`refreshToken` vs `accessToken`/`refreshToken`, TTL 1h/7d vs 15m/14d default; Nest bcrypt compatibility absent |
| `POST /user/refresh` | `POST /api/v1/auth/refresh` | partial | legacy same stored refresh token, returns access only; Nest rotates token and revokes reuse; web cookie + CSRF vs JSON bearer |
| `GET /user/me` | `GET /api/v1/auth/me` | partial | Nest returns `{sub,email,role,department,supplierId}` from the guard; legacy returns the document excluding `password` (including `name`, `nic`, `mobile`, `siteName`, `refreshToken`). Nest omits profile fields; do not add token leakage |
| `GET /user` | none | missing | No Nest list-users endpoint |
| `PUT /user/:id` | none | missing | Nest only `PATCH /api/v1/auth/users/:id/role`, not general user editing/self-service |
| `DELETE /user/:id` | none | missing | No Nest delete/soft-delete user endpoint; schema has `deletedAt` |
| `POST /supplier` | `POST /api/v1/suppliers` | partial | Nest restricts writes to manager roles; legacy authenticated any; Nest validates via Zod |
| `GET /supplier` | `GET /api/v1/suppliers` | partial | Nest paginated/search vs legacy array; Nest supplier-role callers are not automatically scoped to their own supplier on this list |
| `GET /supplier/:supplierId` | `GET /api/v1/suppliers/:id` | partial | UUID vs ObjectId; supplier ownership enforced for SUPPLIER; legacy any authenticated |
| `PUT /supplier/:supplierId` | `PUT /api/v1/suppliers/:id` | partial | manager roles vs legacy any; UUID; Nest update schema |
| `DELETE /supplier/:supplierId` | `DELETE /api/v1/suppliers/:id` | partial | Nest soft delete and manager roles; legacy hard delete, any |
| `POST /product` | `POST /api/v1/products` | partial | Nest `supplierId`/owning supplier and `imageUrl`/`imageKey`; legacy derives `supplierID` from user and stores `image` string |
| `GET /product` | `GET /api/v1/products` | partial | Nest paginated/search/filter; linked supplier auto-scoped, but an unlinked SUPPLIER is not blocked and may get the global list; legacy array |
| `GET /product/supplier` | `GET /api/v1/products/supplier` | partial | Nest requires a supplier link; legacy passes string, including seed placeholders |
| `PUT /product/:id` | `PUT /api/v1/products/:id` | partial | ownership enforced for SUPPLIER, image fields differ; legacy no object ownership. Nest update allows `itemName` but not supplier reassignment |
| `DELETE /product/:id` | `DELETE /api/v1/products/:id` | partial | Nest soft delete/ownership vs legacy hard delete |
| `POST /order` | `POST /api/v1/orders` | partial | Nest maps manager to current user and takes explicit `supplierId`; legacy overwrites `supplier` with **manager's user ID**, does not set manager, and Joi requires `status: PLACED`; Nest POST has no role gate and may allow any authenticated user |
| `GET /order` | `GET /api/v1/orders` | partial | Nest pagination/cursor, filters and supplier scoping; legacy array |
| `GET /order/:orderId` | `GET /api/v1/orders/:id` | partial | UUID vs ObjectId; Nest supplier ownership; same business read |
| `PUT /order/:orderId` | `PUT /api/v1/orders/:id` | partial | legacy any authenticated, Joi statuses `PROCEED/INPROGRESS/DELEVERED`; Nest role list, `PROCESSING/IN_PROGRESS/DELIVERED`, status transitions and item field renames |
| `DELETE /order/:orderId` | `DELETE /api/v1/orders/:id` | partial | manager roles vs legacy any, plus Nest audit and FK behavior |
| `POST /orderNew` | `POST /api/v1/orders` | partial | Nest stock checks/decrement, unique order number, price snapshots, UUIDs; legacy unchecked items and no stock decrement. Nest does not verify product supplier equals order supplier or reject duplicate product IDs before stock updates; duplicate items can decrement twice before the unique line insert fails |
| `POST /orderNew/bulk-update` | `POST /api/v1/orders/bulk-update` | partial | legacy allows `requiredDate`, `deliveryAddress`, `deliveredDate`; Nest Zod only `approval`, `status`, `rejectionNote`, `isReceiptPrinted`; Nest transition validation; it does not check that the orders belong to the caller/manager. |
| `GET /orderNew` | `GET /api/v1/orders` | partial | legacy Mongo `$text` + `{orders,total,page,limit,pages}`; Nest Prisma `contains` filters + `{items,total,page,limit,pages}`/cursor; no role gate on Nest list, and an unlinked SUPPLIER gets no supplier filter |
| `GET /orderNew/single/:id` | `GET /api/v1/orders/:id` | partial | UUID and supplier ownership; singular `single` route removed |
| `GET /orderNew/manager` | `GET /api/v1/orders/manager` | partial | Nest paginated and manager from claims; legacy array |
| `GET /orderNew/supplier` | `GET /api/v1/orders/supplier` | partial | Nest paginated and linked supplier required; legacy array |
| `PUT /orderNew/:id` | `PUT /api/v1/orders/:id` | partial | Nest update whitelist, quantity/availability fields, transitions; legacy arbitrary fields incl. items/manager/supplier |
| `DELETE /orderNew/:id` | `DELETE /api/v1/orders/:id` | partial | hard deletion exists; Nest audit and FK constraints |
| `POST /deliveryAdvice` | `POST /api/v1/delivery-advices` | partial | Nest defaults supplier/manager to order values but accepts supplied overrides; for non-supplier callers it does not require them to match the order. It checks ownership of the selected supplier, not explicitly the order's supplier; it computes total and supports PoD. Legacy trusts provided IDs and total. |
| `GET /deliveryAdvice` | `GET /api/v1/delivery-advices` | partial | Nest pagination and linked-supplier scoping vs legacy array; unlinked SUPPLIER gets no filter in service |
| `GET /deliveryAdvice/manager` | `GET /api/v1/delivery-advices/manager` | partial | Nest paginated vs legacy array |
| `GET /deliveryAdvice/supplier` | `GET /api/v1/delivery-advices/supplier` | partial | Nest linked supplier/ownership vs legacy string |
| `PUT /deliveryAdvice/:id` | `PUT /api/v1/delivery-advices/:id` | partial | Nest recomputes total and disallows reassignment via update schema; legacy unrestricted |
| `DELETE /deliveryAdvice/:id` | `DELETE /api/v1/delivery-advices/:id` | partial | manager roles match, Nest hard delete but no service ownership check; legacy no ownership check |
| `POST /payment` | `POST /api/v1/payments` | partial | Nest enums/Decimal, audit/notification, optional order; no role decorator on create (any authenticated role); legacy free strings, no order FK |
| `GET /payment` | `GET /api/v1/payments` | partial | Nest paginated/status-filtered vs legacy array |
| `GET /payment/manager` | `GET /api/v1/payments/manager` | partial | Nest paginated vs legacy array; Nest route has no role decorator (authenticated SUPPLIER can call it and receive own empty result if no payments) |
| `GET /payment/:id` | `GET /api/v1/payments/:id` | partial | UUID; Nest includes manager/order; legacy Mongo ID |
| `PUT /payment/:id` | `PUT /api/v1/payments/:id` | partial | Nest update whitelist/enums/Decimal and notification; legacy unrestricted |
| `DELETE /payment/:id` | `DELETE /api/v1/payments/:id` | partial | hard delete exists; Nest explicit 404 |
| `GET /dashboard` | `GET /api/v1/dashboard` | partial | legacy global `{totalOrders,pendingOrders,totalPayments,deliveryStats:{_id,count}[]}` vs Nest role-scoped `{scope,kpis,deliveryStats:{status,count}[],ordersTimeSeries}`. SITE_MANAGER sees own manager orders/payments; SUPPLIER sees own order KPIs but zero payment KPIs; unlinked SUPPLIER falls back to global order scope. Time series uses oldest 500 selected orders, not latest 500 |
| Bills: no routes | none | not retired | `Bill` and repository CRUD + child lookup retained; no known HTTP consumer |
| Terms: no routes | none | not retired | `Term` and repository CRUD retained; no known HTTP consumer |

## New Nest functionality (no legacy counterpart)

- `POST /api/v1/auth/logout`, `POST /api/v1/auth/logout-all`;
  `PATCH /api/v1/auth/users/:id/role`; `GET /api/v1/auth/supplier-scope/:supplierId`.
- `GET /api/v1/orders/:id/timeline`, `GET /api/v1/orders/:id/po-pdf`.
- `POST /api/v1/uploads/presign` (S3/MinIO) for product images and PoD.
- `GET /api/v1/payments/export.csv`; `WS /ws/notifications`.
- `GET /health`, `GET /changelog`, `GET /auth-guide`; dev-only `GET /docs`
  and `GET /openapi.json`.

## Wire incompatibilities that apply to all resources

- Mongo ObjectIds (24 hex) become UUIDs; the migration script maps deterministic
  IDs but callers/consumers must use the new IDs.
- Legacy successes use `{status:200,data,message}`; Nest uses
  `{statusCode,data,message,requestId,timestamp}`. Legacy errors vary between
  plain strings and `{success:false,message}`; Nest uses
  `{statusCode,errorCode,message,details,requestId,timestamp}`.
- Legacy public registration is not safe to preserve literally; the Nest
  lockdown is intentional. Existing legacy consumers must adapt routes,
  field names and auth transport before cutover.
- `GET /api/v1/products/:id` does not exist in either stack. The Nest
  `findOne` service for products is also absent.
- `GET /api/v1/auth/users`, `PUT /api/v1/auth/users/:id` and
  `DELETE /api/v1/auth/users/:id` are **recommendations only**, not implemented
  paths. The role PATCH endpoint is not a substitute for general editing.
- `/api` aliases are not mounted by Nest. Legacy errors can be strings or
  `{success:false,message}`; Nest has an error envelope, and its success
  interceptor can also return 201 for create operations, unlike legacy
  `res.json` defaults of 200.
- Nest idempotency and WebSocket broadcasts are process-local; the former does
  not hash request bodies or scope keys by user, and the latter has no handshake
  authentication or recipient filtering. See [the audit](AUDIT_REPORT.md).
