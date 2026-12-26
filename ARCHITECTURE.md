# Project Architecture, Features & End-to-End Flow

This document describes the current architecture, features, functionalities, and end-to-end data flows (UI → API → Database) of `misc-procurement-management-system-backend` to support onboarding and technical decision-making.

---

## 1. High-Level Architecture

The backend is an **ES-Module Node.js + Express.js REST API** backed by **MongoDB (Mongoose)**, designed to serve a separate Single Page Application (SPA) frontend.

### Architectural Layers

```
Client (SPA)
   │
   ▼  HTTP / JSON (+ Bearer JWT)
Express App (app.js)
   ├── Global Middleware: CORS, JSON/URL-encoded body parsers (50MB), Rate Limiter (100 req / 15 min)
   ├── Health Check: GET / (views/index.pug)
   └── API Router (/api and /api/v1)
          │
          ▼
       Routes (routes/*.route.js)
          ├── Request Validation: celebrate + Joi (on /user, /supplier, /order)
          └── Auth & RBAC: authenticate, authorizeRoles (middleware/auth.middleware.js)
                 │
                 ▼
          Controllers (controllers/*.controller.js)
                 │  Extracts req.user / req.params / req.query / req.body
                 │  Returns Success(data, message) or HTTP error
                 ▼
          Services (services/*.service.js)
                 │  Business rules, password hashing, JWT signing, email dispatch
                 ▼
          Repositories (repository/*.repository.js)
                 │  Mongoose queries, populate(), aggregations, text search
                 ▼
          Models (models/*.model.js) ──► MongoDB
```

### Key Runtime & Mounting Details

- **Dual API Prefix:** [app.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/app.js) mounts `apiRouter` and `apiLimiter` on both `/api` and `/api/v1`.
- **Rate Limiting:** `express-rate-limit` restricts each IP to `100` requests per `15` minutes across `/api` and `/api/v1`.
- **Payload Limit:** Body parsing allows up to `50mb` (to accommodate base64-encoded product images).
- **Response Envelope:** Successful responses use [success.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/utils/success.js):
  ```json
  { "status": 200, "data": {}, "message": "..." }
  ```
- **Error Handling:** Services throw [AppError](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/utils/appError.js) with `{ message, status }`. Controllers catch errors and respond with `err.status` and `err.message` (some auth controllers return `{ success: false, message }`).

---

## 2. Features & Functionalities

### 2.1 Authentication, Session & Password Recovery

- **Registration (`POST /api/user`):** Validates payload via Joi (`SignupBodySchema`), checks duplicate email, hashes password with `bcrypt`, and persists the user.
- **Login (`POST /api/user/login`):** Verifies password, signs a `1h` access `token` and a `7d` `refreshToken`, stores `refreshToken` on the `User` document, and returns both tokens.
- **Token Refresh (`POST /api/user/refresh`):** Verifies `refreshToken` signature and matches it against the user's stored `refreshToken` in MongoDB, issuing a new `1h` access `token`.
- **Password Reset (`POST /api/forgot-password`, `POST /api/reset-password`):** Generates a random token, stores its SHA-256 hash with a 10-minute expiry, emails a reset link to `CLIENT_URL/reset-password/<token>` via `nodemailer`, and lets the user set a new hashed password.

### 2.2 Role-Based Access Control (RBAC)

Implemented in [auth.middleware.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/middleware/auth.middleware.js):

- **`authenticate`**: Extracts `Bearer <token>`, verifies with `JWT_SECRET`, loads the `User` (excluding `password`) into `req.user`, or returns `401 Unauthorized`.
- **`authorizeRoles(...roles)`**: Checks `req.user.role` against allowed roles (`SITE_MANAGER`, `PROCUREMENT`, `SENIOR`, `SUPPLIER`), returning `403 Forbidden` if unauthorized.

### 2.3 Core Domain Modules

| Module              | Route Prefix          | Key Capabilities                                                                                                                                                                                                                                             |
| :------------------ | :-------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Users**           | `/api/user`           | View own profile (`/me`), list all users (manager/procurement/senior), update user, delete user                                                                                                                                                              |
| **Suppliers**       | `/api/supplier`       | Full CRUD for supplier profiles (`name`, `mobile`, `email`, `company`, `address`) with Joi validation                                                                                                                                                        |
| **Products**        | `/api/product`        | Full CRUD for supplier catalog items (including base64 `image`, `price`, `availableQty`, `inStock`); `/supplier` scopes to `req.user.supplier`                                                                                                               |
| **Orders (Active)** | `/api/orderNew`       | Create order (`manager` auto-set to `req.user._id`), paginated & text-searchable list (`?page=&limit=&search=`), single order view, manager-scoped & supplier-scoped lists, update order (approval/status/items), bulk update (`/bulk-update`), delete order |
| **Orders (Legacy)** | `/api/order`          | CRUD with Joi validation (`CreateOrderBodySchema`, `UpdateOrderBodySchema`); `POST` restricts creation to `SITE_MANAGER`                                                                                                                                     |
| **Delivery Advice** | `/api/deliveryAdvice` | Track delivery advice notes (`orderID`, `deliveryItems`, `deliveredDate`, `quantity`, `unitPrice`, `total`, `supplierID`, `managerID`), with `/manager` and `/supplier` filtered views                                                                       |
| **Payments**        | `/api/payment`        | Create, list, view by ID, update, delete payments; `/manager` filters by `req.user._id`                                                                                                                                                                      |
| **Dashboard**       | `/api/dashboard`      | Aggregated metrics for `SITE_MANAGER`, `SENIOR`, and `PROCUREMENT`: `totalOrders`, `pendingOrders`, `totalPayments`, and `deliveryStats` grouped by order `status`                                                                                           |

### 2.4 Data Seeding & Health Check

- **Health Check (`GET /`):** Renders [index.pug](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/views/index.pug) ("All systems up and running.").
- **Seeding Scripts:** [seedUser.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/utils/seedUser.js) creates a test `SITE_MANAGER` (`admin@test.com`); [seedUiData.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/utils/seedUiData.js) (`yarn seed:ui`) populates sample users across all 4 roles, suppliers, products, orders, delivery advices, and payments.

---

## 3. Flow from UI → API → DB

### 3.1 Authentication & Protected Request Flow

```mermaid
sequenceDiagram
    participant UI as Frontend SPA
    participant MW as Express / Auth Middleware
    participant Ctrl as User Controller
    participant Svc as User Service
    participant Repo as User Repository
    participant DB as MongoDB (User)

    UI->>MW: POST /api/user/login { email, password }
    MW->>Ctrl: celebrate(LoginBodySchema) passes
    Ctrl->>Svc: login(req.body)
    Svc->>Repo: loginUser(email)
    Repo->>DB: User.findOne({ email })
    DB-->>Repo: User doc
    Svc->>Svc: bcrypt.compare() & jwt.sign(1h, 7d)
    Svc->>Repo: updateUser(id, { refreshToken })
    Repo->>DB: User.findByIdAndUpdate()
    Ctrl-->>UI: 200 { status: 200, data: { token, refreshToken } }

    Note over UI,DB: Subsequent Protected Request
    UI->>MW: GET /api/orderNew (Authorization: Bearer <token>)
    MW->>MW: jwt.verify(token, JWT_SECRET)
    MW->>Repo: getUser({ _id })
    Repo->>DB: User.findOne({ _id }).select("-password")
    DB-->>MW: req.user
    MW->>MW: authorizeRoles("SITE_MANAGER", "SENIOR", "PROCUREMENT")
    MW->>Ctrl: Proceed to controller
```

### 3.2 Procurement Order Lifecycle Flow

```mermaid
flowchart LR
    A["UI: Site Manager creates order<br/>POST /api/orderNew"] --> B["Controller attaches req.user._id as manager"]
    B --> C["DB: Order created<br/>approval: PENDING, status: PLACED"]
    C --> D["UI: Procurement/Senior reviews<br/>GET /api/orderNew?page=1&limit=10&search=..."]
    D --> E["UI: Approve / Reject / Bulk Update<br/>PUT /api/orderNew/:id or POST /api/orderNew/bulk-update"]
    E --> F["UI: Supplier views & updates delivery<br/>GET /api/orderNew/supplier & PUT /api/orderNew/:id"]
    F --> G["UI: Delivery Advice recorded<br/>POST /api/deliveryAdvice"]
    G --> H["UI: Payment recorded<br/>POST /api/payment"]
    H --> I["UI: Management Dashboard<br/>GET /api/dashboard (MongoDB aggregations)"]
```

### 3.3 Concrete Request Trace: Paginated Order Search (`GET /api/orderNew`)

1. **UI:** Sends `GET /api/orderNew?page=1&limit=10&search=cement` with `Authorization: Bearer <token>`.
2. **Express & Rate Limiter ([app.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/app.js)):** Checks IP rate limit (`100` req / `15` min) and routes `/api/orderNew` to [delivery.route.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/routes/delivery.route.js).
3. **Auth & RBAC ([auth.middleware.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/middleware/auth.middleware.js)):** `authenticate` verifies the JWT and populates `req.user`; `authorizeRoles` confirms `req.user.role` is one of `SITE_MANAGER`, `SENIOR`, or `PROCUREMENT`.
4. **Controller ([delivery.controller.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/controllers/delivery.controller.js)):** Clamps `page` (`>= 1`) and `limit` (`1..100`), extracts `search`, and calls `getNewOrdersService`.
5. **Service ([delivery.service.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/services/delivery.service.js)):** Delegates to `getNewOrders` in the repository.
6. **Repository ([delivery.repository.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/repository/delivery.repository.js)):** Sanitizes `search`, builds `{ $text: { $search } }` query against `Order`'s text index (`description`, `orderType`, `deliveryAddress`), runs `Order.find(query).populate("manager").populate("supplier").skip().limit()` in parallel with `Order.countDocuments(query)`, and returns `{ orders, total, page, limit, pages }`.
7. **Response:** Controller wraps the result in `Success(result, "Successfully orders fetched.")` and sends HTTP `200` JSON to the UI.

---

## 4. Architectural Notes for Decision Making

When planning refactors, new features, or frontend integration, keep these current codebase characteristics in mind:

1. **Duplicate Order Endpoints (`/api/order` vs `/api/orderNew`):** Both now operate on the same `Order` Mongoose model. `/api/order` has Joi validation (`celebrate`) but lacks pagination, search, role filtering, and bulk updates; `/api/orderNew` has those features but no Joi validation. Consolidating or adding validation to `/api/orderNew` is a natural next step.
2. **Inconsistent Validation & Error Shapes:** `celebrate`/Joi is only wired on `/user` (signup/login), `/supplier`, and `/order`. Other routes accept unvalidated `req.body`. Error responses also vary between plain strings and `{ success: false, message }` objects.
3. **Password Reset Fields on `UserSchema`:** `forgotPasswordSrv` and `resetPasswordSrv` read/write `resetPasswordToken` and `resetPasswordExpires`, which are not currently declared in [user.model.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/models/user.model.js) (Mongoose strict mode drops undeclared fields unless added to the schema).
4. **String IDs vs `ObjectId` Refs:** `Order` uses `ObjectId` refs (`User`, `Supplier`, `Product`), whereas `DeliveryAdvice`, `Product`, and `Payment` store `supplierID`, `managerID`, and `orderID` as plain `String`s.
5. **Unused Legacy Files:** [bill.model.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/models/bill.model.js), [terms.model.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/models/terms.model.js), [bill.repository.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/repository/bill.repository.js), and [terms.repository.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/repository/terms.repository.js) are leftovers from `children-cloud-backend` and are not used by any route or service.
6. **Duplicate Middleware & Empty Test Suites:** `app.use(express.json())` is registered twice in [app.js](file:///d:/Misc%20Projects/misc-procurement-management-system-backend/app.js) (once without and once with `{ limit: "50mb" }`). The `test/` directories currently contain only `.gitkeep` placeholders.
