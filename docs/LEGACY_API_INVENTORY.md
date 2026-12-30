# Legacy API inventory

Source: `migration-reference/app.js` mounts `routes/index.js` under **both**
`/api` and `/api/v1`. The table lists `/api` once; every row also exists at
`/api/v1` (same handler). `/` is a separate public Pug page. The route table
below is a complete static inventory: **45 API operations** (2 password + 7 user
+ 5 supplier + 5 product + 5 order + 8 OrderNew + 6 delivery advice + 6 payment
+ 1 dashboard) plus the public page. There are 90
method/path combinations if counting both mounts. No Bills or Terms router
exists. `routes/delivery.route.js` is the OrderNew router, not a separate
Delivery model route.

Closure verification: a static route-parser comparison found **45 legacy
operations / 45 matrix rows / 49 Nest controller operations**, no unmatched
documented counterpart and exactly three missing legacy operations. The Nest
count includes new routes and excludes the runtime-registered `/docs` and
`/openapi.json`; the standalone `GET /` page is not one of the 45 API rows.
This verifies route existence, not business behavior or live data parity.
Current root OpenAPI has 46 operations/33 paths/14 schemas; controller declarations
total 49 because public `/`, `/changelog` and `/auth-guide` are excluded from
OpenAPI. Separate runtime registrations `/docs` and `/openapi.json` are
development-only and not part of either count.

`auth` means Bearer JWT checked by `middleware/auth.middleware.js`. `any`
means any authenticated user, not an anonymous endpoint. `manager roles` means
`SITE_MANAGER`, `SENIOR`, `PROCUREMENT`. `all roles` adds `SUPPLIER`.

| Method | Path under `/api` | Auth / route role | Controller and behavior |
| --- | --- | --- | --- |
| GET | `/` (root, not `/api/`) | public | `app.js`: renders `views/index.pug` |
| POST | `/forgot-password` | public | `user.controller.js`: email, reset token, SMTP |
| POST | `/reset-password` | public | `user.controller.js`: token + newPassword |
| POST | `/user` | public | `saveUser`: Joi registration; arbitrary role accepted by service |
| POST | `/user/login` | public | `loginUser`: bcrypt, access/refresh JWT |
| POST | `/user/refresh` | public | `refreshTokenController`: validates stored refresh token |
| GET | `/user/me` | any | `viewProfile`: currently authenticated user |
| GET | `/user` | manager roles | `getUsersController`: unpaginated `User.find()`; no projection excludes password or refresh token |
| PUT | `/user/:id` | any | `updateUserController`: arbitrary update fields, including role/password/supplier; no password hashing |
| DELETE | `/user/:id` | SITE_MANAGER, SENIOR | `deleteUserController`: hard delete |
| POST | `/supplier` | any | `createSupplier`: Joi; creates supplier |
| GET | `/supplier` | any | `getSuppliers`: unpaginated list |
| GET | `/supplier/:supplierId` | any | `getSupplier`: Joi ID |
| PUT | `/supplier/:supplierId` | any | `updateSupplier`: Joi ID/body |
| DELETE | `/supplier/:supplierId` | any | `deleteSupplier`: Joi ID, hard delete |
| POST | `/product` | any | `saveProductController`: supplier from `req.user.supplier` |
| GET | `/product` | any | `getProductController`: unpaginated list |
| GET | `/product/supplier` | any | `getProductSupplierController`: own supplier |
| PUT | `/product/:id` | all roles | `updateProductController`: unrestricted fields |
| DELETE | `/product/:id` | all roles | `deleteProductController`: hard delete |
| POST | `/order` | any; service only SITE_MANAGER | `createOrder`: validates Joi and overwrites the required supplier with `user._id`; does not assign manager |
| GET | `/order` | any | `getOrders`: unpaginated, populated manager/supplier |
| GET | `/order/:orderId` | any | `getOrder`: Joi ID, populated manager/supplier |
| PUT | `/order/:orderId` | any | `updateOrder`: Joi fields, no role check in service |
| DELETE | `/order/:orderId` | any | `deleteOrder`: Joi ID, hard delete |
| POST | `/orderNew` | any | `saveOrderNewController`: manager from `req.user._id` |
| POST | `/orderNew/bulk-update` | manager roles | `bulkUpdateOrdersController`: `{ids, update}` |
| GET | `/orderNew` | manager roles | `getOrdersNewController`: page/limit/search; Mongo text index |
| GET | `/orderNew/single/:id` | any | `getSingleOrderController`: populated order |
| GET | `/orderNew/manager` | any | `getOrdersNewManagerController`: own manager |
| GET | `/orderNew/supplier` | any | `getOrdersNewSupplierController`: own supplier |
| PUT | `/orderNew/:id` | all roles | `updateNewOrderController`: arbitrary data |
| DELETE | `/orderNew/:id` | manager roles | `deleteNewOrderController`: hard delete |
| POST | `/deliveryAdvice` | any | `saveDeliveryAdviceController`: supplied IDs, quantity and total; Nest counterpart defaults to order IDs but permits mismatched explicit overrides for non-supplier callers |
| GET | `/deliveryAdvice` | all roles | `getAllDeliveryAdviceController`: unpaginated |
| GET | `/deliveryAdvice/manager` | any | `getDeliveryAdviceforManagerController`: own manager |
| GET | `/deliveryAdvice/supplier` | any | `getDeliveryAdviceforSupplierController`: own supplier |
| PUT | `/deliveryAdvice/:id` | all roles | `updateDeliveryAdviceController`: unrestricted fields |
| DELETE | `/deliveryAdvice/:id` | manager roles | `deleteDeliveryAdviceController`: hard delete |
| POST | `/payment` | any | `savePaymentController`: manager from `req.user._id` |
| GET | `/payment` | manager roles | `getPaymentController`: unpaginated |
| GET | `/payment/manager` | any | `getPaymentByManagerIdController`: own manager |
| GET | `/payment/:id` | manager roles | `getPaymentByIdController`: ID |
| PUT | `/payment/:id` | manager roles | `updatePaymentController`: unrestricted fields |
| DELETE | `/payment/:id` | manager roles | `deletePaymentController`: hard delete |
| GET | `/dashboard` | manager roles | `getDashboardController`: global aggregates |

## Dependencies and functionality

| Legacy surface | Dependency / behavior | Active counterpart |
| --- | --- | --- |
| `app.js`, `server.js` | Express/CORS/JSON limit 50 MB/rate limit 100 per 15 minutes/Pug/static `public/` | `src/main.ts`, `app.module.ts`, `system/`, `health/` |
| `routes/index.js`, each route | `controllers/index.js` and domain controllers | domain controllers in `src/` |
| `controllers/`, `services/`, `repository/` | controllers call services; services call repositories; `dashboard` calls its own repository directly through its service | Nest services call Prisma; `database/` exposes Prisma + raw `pg` connectivity |
| `middleware/auth.middleware.js`, `schema/` | JWT bearer, RBAC, Joi/Celebrate for user/supplier/old order | `auth/` JWT, guards, Zod, public/role decorators |
| `models/user.model.js`, `services/user.service.js` | bcrypt, JWT, Nodemailer (Gmail default), token fields missing from Mongoose schema | `auth/`, `PrismaService`, `RefreshToken`, `PasswordResetToken` |
| `models/order.model.js`, `models/delivery.model.js` | `OrderNew` is a stub; both order routers use normalized Mongo `Order` | `orders/`, `Order`, `OrderItem`, `AuditLog` |
| `models/{supplier,Product,deliveryAdvice,payment}.model.js` | Mongo entities; some ID refs are strings, and product image can be base64 | corresponding Prisma entities and `uploads/` |
| `models/{bill,terms}.model.js`, `repository/{bill,terms}.repository.js` | retained models/repositories; not called by any route, service or controller | no module, API or Prisma model; not declared retired |
| `utils/dbConnect.js` | Mongoose connect/disconnect; `MONGODB_URI` | Nest `database/`; Mongo is only used by migration script |
| `utils/{seedUser,seedUiData}.js` | manually runnable sample writers; legacy UI seed deletes matching records | `prisma/seed.ts`: separate, idempotent PostgreSQL seed |
| `utils/{success,appError}.js` | response shapes/messages | Nest response interceptor and exception filter |
| `views/index.pug`, `public/styles.css` | public landing page and CSS (the Pug template currently has no stylesheet link) | Nest HTML system service |

The password-reset service reads/writes `resetPasswordToken` and
`resetPasswordExpires`, but `UserSchema` declares neither; Mongoose strict mode
can discard them. The legacy code includes SMTP only for password recovery.
Product `image` is a Mongo string, allowing base64/URL; no multipart upload
middleware or S3 integration exists. Bills/Terms are retained, not labeled
obsolete; they have no exposed business workflow in this checkout.

## Three missing user-management operations

| Legacy operation | Current Nest equivalent | Recommended implementation requirements |
| --- | --- | --- |
| `GET /user` | None; `GET /api/v1/auth/me` is only a claims/profile subset | Recommend `GET /api/v1/auth/users` for `SITE_MANAGER`, `SENIOR`, `PROCUREMENT`; paginate/filter; return a safe DTO excluding `passwordHash`, tokens and internal secrets. Confirm whether SITE_MANAGER can list all users. |
| `PUT /user/:id` | None; `PATCH /api/v1/auth/users/:id/role` only assigns role/supplier | Recommend `PUT /api/v1/auth/users/:id`: authenticated self-service for explicit profile fields and a separately authorized admin policy for cross-user edits. Whitelist `name`, `nic`, `mobile`, `department`, `siteName`; treat email change as verified/unique, password as reset-only and role/supplier as admin-only. Reject unknown fields; never preserve raw legacy updates. |
| `DELETE /user/:id` | None; Prisma `User.deletedAt` exists | Recommend `DELETE /api/v1/auth/users/:id`: preserve legacy `SITE_MANAGER`/`SENIOR` only if approved, otherwise choose explicit admin roles; block self/last-admin deletion; prefer soft deletion, revoke sessions and decide FK/ownership behavior. Never return secrets. |

Legacy list and update are not safe contracts to reproduce literally:
`repository/user.repository.js` returns password/refresh token in `getUsers`
and `findByIdAndUpdate` does not hash passwords or restrict roles. The Nest
role-assignment route is `SENIOR`/`PROCUREMENT` only and revokes sessions; its
policy is separate from the old delete roles. Proposed endpoint names are
recommendations, not implemented aliases. See [gaps](LEGACY_FUNCTIONALITY_GAPS.md)
for decisions and [readiness](MIGRATION_READINESS.md) for the approval gate.
