# API parity matrix

Status is static source parity, not live database or frontend verification.
**Mapped** = same business capability exists; **partial** = capability exists
with significant contract/behavior differences; **missing** = no corresponding
Nest endpoint; **not retired** = unwired legacy functionality is not assumed
obsolete. Both Express prefixes (`/api` and `/api/v1`) are shown once below.
The active Nest API uses only `/api/v1` and plural/kebab paths.

| Legacy operation | Nest counterpart | Status | Differences requiring decisions/tests |
| --- | --- | --- | --- |
| `GET /` | `GET /` | partial | Nest HTML status card; `GET /health` is separate; no Pug view |
| `POST /forgot-password` | `POST /api/v1/auth/forgot-password` | partial | Nest 15-minute reset vs legacy 10; path is query token vs legacy path segment; unknown email returns `{sent:true}` vs legacy 404; SMTP failure logged while response still sent |
| `POST /reset-password` | `POST /api/v1/auth/reset-password` | mapped | token/newPassword, but Nest token table, Argon2 and session revocation; legacy token fields undeclared |
| `POST /user` | `POST /api/v1/auth/register` | partial | Nest locks registration to SITE_MANAGER, no role/supplier; legacy Joi permits role and conditional siteName; Nest allows siteName independent of role |
| `POST /user/login` | `POST /api/v1/auth/login` | partial | `token`/`refreshToken` vs `accessToken`/`refreshToken`, TTL 1h/7d vs 15m/14d default; Nest bcrypt compatibility absent |
| `POST /user/refresh` | `POST /api/v1/auth/refresh` | partial | legacy same stored refresh token, returns access only; Nest rotates token and revokes reuse; web cookie + CSRF vs JSON bearer |
| `GET /user/me` | `GET /api/v1/auth/me` | partial | Nest returns auth claims/subset, not full Mongo profile; no `password` in either |
| `GET /user` | none | missing | No Nest list-users endpoint |
| `PUT /user/:id` | none | missing | Nest only `PATCH /api/v1/auth/users/:id/role`, not general user editing/self-service |
| `DELETE /user/:id` | none | missing | No Nest delete/soft-delete user endpoint; schema has `deletedAt` |
| `POST /supplier` | `POST /api/v1/suppliers` | partial | Nest restricts writes to manager roles; legacy authenticated any; Nest validates via Zod |
| `GET /supplier` | `GET /api/v1/suppliers` | partial | Nest paginated/search vs legacy array |
| `GET /supplier/:supplierId` | `GET /api/v1/suppliers/:id` | partial | UUID vs ObjectId; supplier ownership enforced for SUPPLIER; legacy any authenticated |
| `PUT /supplier/:supplierId` | `PUT /api/v1/suppliers/:id` | partial | manager roles vs legacy any; UUID; Nest update schema |
| `DELETE /supplier/:supplierId` | `DELETE /api/v1/suppliers/:id` | partial | Nest soft delete and manager roles; legacy hard delete, any |
| `POST /product` | `POST /api/v1/products` | partial | Nest `supplierId`/owning supplier and `imageUrl`/`imageKey`; legacy derives `supplierID` from user and stores `image` string |
| `GET /product` | `GET /api/v1/products` | partial | Nest paginated/search/filter, supplier auto-scope; legacy array |
| `GET /product/supplier` | `GET /api/v1/products/supplier` | partial | Nest requires a supplier link; legacy passes string, including seed placeholders |
| `PUT /product/:id` | `PUT /api/v1/products/:id` | partial | ownership enforced for SUPPLIER, image fields differ; legacy no object ownership |
| `DELETE /product/:id` | `DELETE /api/v1/products/:id` | partial | Nest soft delete/ownership vs legacy hard delete |
| `POST /order` | `POST /api/v1/orders` | partial | Nest maps manager to current user and takes explicit `supplierId`; legacy overwrites `supplier` with **manager's user ID**; status fixed `PLACED` by Joi |
| `GET /order` | `GET /api/v1/orders` | partial | Nest pagination/cursor, filters and supplier scoping; legacy array |
| `GET /order/:orderId` | `GET /api/v1/orders/:id` | partial | UUID vs ObjectId; Nest supplier ownership; same business read |
| `PUT /order/:orderId` | `PUT /api/v1/orders/:id` | partial | legacy any authenticated, Joi statuses `PROCEED/INPROGRESS/DELEVERED`; Nest role list, `PROCESSING/IN_PROGRESS/DELIVERED`, status transitions and item field renames |
| `DELETE /order/:orderId` | `DELETE /api/v1/orders/:id` | partial | manager roles vs legacy any, plus Nest audit and FK behavior |
| `POST /orderNew` | `POST /api/v1/orders` | partial | Nest stock checks/decrement, unique order number, price snapshots, UUIDs; legacy unchecked items and no stock decrement |
| `POST /orderNew/bulk-update` | `POST /api/v1/orders/bulk-update` | partial | legacy allows `requiredDate`, `deliveryAddress`, `deliveredDate`; Nest Zod only `approval`, `status`, `rejectionNote`, `isReceiptPrinted`; Nest transition validation |
| `GET /orderNew` | `GET /api/v1/orders` | partial | legacy Mongo `$text` + `{orders,total,page,limit,pages}`; Nest Prisma `contains` filters + `{items,total,page,limit,pages}`/cursor; no role gate on Nest list but supplier scoping |
| `GET /orderNew/single/:id` | `GET /api/v1/orders/:id` | partial | UUID and supplier ownership; singular `single` route removed |
| `GET /orderNew/manager` | `GET /api/v1/orders/manager` | partial | Nest paginated and manager from claims; legacy array |
| `GET /orderNew/supplier` | `GET /api/v1/orders/supplier` | partial | Nest paginated and linked supplier required; legacy array |
| `PUT /orderNew/:id` | `PUT /api/v1/orders/:id` | partial | Nest update whitelist, quantity/availability fields, transitions; legacy arbitrary fields incl. items/manager/supplier |
| `DELETE /orderNew/:id` | `DELETE /api/v1/orders/:id` | partial | hard deletion exists; Nest audit and FK constraints |
| `POST /deliveryAdvice` | `POST /api/v1/delivery-advices` | partial | Nest infers supplier/manager from order, checks ownership, computes total, and supports PoD metadata; legacy trusts provided IDs and total |
| `GET /deliveryAdvice` | `GET /api/v1/delivery-advices` | partial | Nest pagination and supplier scoping vs legacy array |
| `GET /deliveryAdvice/manager` | `GET /api/v1/delivery-advices/manager` | partial | Nest paginated vs legacy array |
| `GET /deliveryAdvice/supplier` | `GET /api/v1/delivery-advices/supplier` | partial | Nest linked supplier/ownership vs legacy string |
| `PUT /deliveryAdvice/:id` | `PUT /api/v1/delivery-advices/:id` | partial | Nest recomputes total and disallows reassignment via update schema; legacy unrestricted |
| `DELETE /deliveryAdvice/:id` | `DELETE /api/v1/delivery-advices/:id` | partial | manager roles match, Nest hard delete but no service ownership check; legacy no ownership check |
| `POST /payment` | `POST /api/v1/payments` | partial | Nest enums/Decimal, audit/notification, optional order; legacy free strings, no order FK |
| `GET /payment` | `GET /api/v1/payments` | partial | Nest paginated/status-filtered vs legacy array |
| `GET /payment/manager` | `GET /api/v1/payments/manager` | partial | Nest paginated vs legacy array |
| `GET /payment/:id` | `GET /api/v1/payments/:id` | partial | UUID; Nest includes manager/order; legacy Mongo ID |
| `PUT /payment/:id` | `PUT /api/v1/payments/:id` | partial | Nest update whitelist/enums/Decimal and notification; legacy unrestricted |
| `DELETE /payment/:id` | `DELETE /api/v1/payments/:id` | partial | hard delete exists; Nest explicit 404 |
| `GET /dashboard` | `GET /api/v1/dashboard` | partial | legacy global `{totalOrders,pendingOrders,totalPayments,deliveryStats:{_id,count}[]}` vs Nest role-scoped `{scope,kpis,deliveryStats:{status,count}[],ordersTimeSeries}`; supplier allowed in Nest |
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
