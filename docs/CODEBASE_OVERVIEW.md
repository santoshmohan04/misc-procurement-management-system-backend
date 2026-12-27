# Codebase Overview — Procurement Management System Backend

> Historical reference only. At the time of writing the active backend lived in `nestjs-backend/`; it now lives at the repository root. Legacy paths are relative to `migration-reference/`. See [migration readiness](MIGRATION_READINESS.md) for current decisions and validation.


## 📦 Repository Overview

**Name:** `misc-procurement-management-system-backend` (`package.json` name: `children-cloud-backend`)  
**Purpose:** A REST API backend for a **Procurement Management System** — managing users, suppliers, products, purchase orders, delivery advice notes, payments, and dashboard analytics.

---

## 🛠️ Key Technologies

| Technology                    | Purpose                                                                   |
| ----------------------------- | ------------------------------------------------------------------------- |
| **Node.js + Express.js**      | HTTP server & routing framework                                           |
| **MongoDB + Mongoose**        | Database & ODM (Object Document Mapper)                                   |
| **bcrypt**                    | Password hashing                                                          |
| **jsonwebtoken (JWT)**        | Access (`1h`) & refresh (`7d`) authentication tokens                      |
| **celebrate + Joi**           | Request validation (used on `/user`, `/supplier`, and `/order` routes)    |
| **express-rate-limit**        | API rate limiting (`100` requests per `15` minutes on `/api` & `/api/v1`) |
| **nodemailer**                | Sending password reset emails                                             |
| **dotenv**                    | Environment variable management                                           |
| **pug**                       | Server-side HTML templating (health-check landing page at `GET /`)        |
| **ESLint + Prettier + Husky** | Code quality & pre-commit hooks                                           |
| **Jest + Supertest + Babel**  | Testing framework (test directories scaffolded; no test specs added yet)  |

---

## 🗂️ Directory Structure

```
├── app.js              # Express app setup (CORS, body parsers, rate limiter, routes, Pug)
├── server.js           # HTTP server entry point (listens on PORT or 5000)
├── routes/             # Route definitions — maps HTTP verbs/paths to controllers
├── controllers/        # Request handlers — parse req/res, call services, format responses
├── services/           # Business logic layer (auth, hashing, emails, transformations)
├── repository/         # Data access layer — direct Mongoose DB queries & aggregations
├── models/             # Mongoose schema/model definitions
├── middleware/         # Auth & RBAC middleware (authenticate, authorizeRoles)
├── schema/             # Joi validation schemas (used via celebrate)
├── utils/              # Helpers: dbConnect, AppError, Success, seedUser, seedUiData
├── views/              # Pug template (single landing page: "All systems up and running.")
├── public/             # Static assets (styles.css)
└── test/               # Test folders: unit/, intergration/ (sic), functional/ (.gitkeep only)
```

### Layered Architecture

```
Request → Rate Limiter → Route → (celebrate validation) → (authenticate / authorizeRoles) → Controller → Service → Repository → MongoDB
```

---

## 🔐 Authentication & Password Recovery

- **Mechanism:** JWT (JSON Web Tokens) via `Bearer` token in the `Authorization` header.
- **Auth Flow:**
  1. `POST /api/user` — Register (password bcrypt-hashed before storage).
  2. `POST /api/user/login` — Verifies credentials and returns `{ token, refreshToken }` (`token` expires in **1h**; `refreshToken` expires in **7d** and is persisted on `User.refreshToken`).
  3. `POST /api/user/refresh` — Validates `refreshToken` against the stored token and issues a new **1h** access `token`.
  4. `POST /api/forgot-password` — Generates a SHA-256 hashed reset token (10-minute expiry) and emails a reset link via `nodemailer`.
  5. `POST /api/reset-password` — Validates the reset token and updates the user's bcrypt-hashed password.
  6. Protected routes use `authenticate` (verifies JWT using `JWT_SECRET`, loads `User` without `password`, attaches `req.user`, or returns `401 Unauthorized`). Role-restricted routes additionally use `authorizeRoles(...roles)` (`403 Forbidden`).

---

## 🗄️ Database Connectivity

- **Database:** MongoDB (connection URI from `process.env.MONGODB_URI`).
- **ODM:** Mongoose (`^6.2.9`).
- Connection is established once at startup via `connect()` in [dbConnect.js](../migration-reference/utils/dbConnect.js).
- A `disconnect()` helper is available for teardown.

---

## 📡 API Endpoints

All API routes are mounted under **both** `/api` and `/api/v1` (shown below with `/api`).

### 🔑 Root Auth Helpers — `/api`

| Method | Path               | Auth | Roles | Description                      |
| ------ | ------------------ | ---- | ----- | -------------------------------- |
| POST   | `/forgot-password` | ❌   | —     | Send password reset email        |
| POST   | `/reset-password`  | ❌   | —     | Reset password using email token |

### 👤 Users — `/api/user`

| Method | Path       | Auth | Roles                             | Description                     |
| ------ | ---------- | ---- | --------------------------------- | ------------------------------- |
| POST   | `/`        | ❌   | —                                 | Register new user               |
| POST   | `/login`   | ❌   | —                                 | Login, returns token & refresh  |
| POST   | `/refresh` | ❌   | —                                 | Exchange refreshToken for token |
| GET    | `/me`      | ✅   | any                               | View own profile                |
| GET    | `/`        | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT | List all users                  |
| PUT    | `/:id`     | ✅   | any                               | Update user                     |
| DELETE | `/:id`     | ✅   | SITE_MANAGER, SENIOR              | Delete user                     |

**User roles:** `SITE_MANAGER`, `PROCUREMENT`, `SENIOR`, `SUPPLIER`  
**Departments:** `PROCUREMENT`, `MANAGEMENT`, `ONSITE`, `OTHER`

### 🏭 Suppliers — `/api/supplier`

| Method | Path           | Auth | Roles | Description        |
| ------ | -------------- | ---- | ----- | ------------------ |
| POST   | `/`            | ✅   | any   | Create supplier    |
| GET    | `/`            | ✅   | any   | List all suppliers |
| GET    | `/:supplierId` | ✅   | any   | Get supplier by ID |
| PUT    | `/:supplierId` | ✅   | any   | Update supplier    |
| DELETE | `/:supplierId` | ✅   | any   | Delete supplier    |

### 📋 Orders (legacy) — `/api/order`

| Method | Path        | Auth | Roles | Description                                      |
| ------ | ----------- | ---- | ----- | ------------------------------------------------ |
| POST   | `/`         | ✅   | any\* | Create order (\*service requires `SITE_MANAGER`) |
| GET    | `/`         | ✅   | any   | List all orders                                  |
| GET    | `/:orderId` | ✅   | any   | Get order                                        |
| PUT    | `/:orderId` | ✅   | any   | Update order                                     |
| DELETE | `/:orderId` | ✅   | any   | Delete order                                     |

### 📦 Orders (active) — `/api/orderNew`

| Method | Path           | Auth | Roles                                       | Description                                     |
| ------ | -------------- | ---- | ------------------------------------------- | ----------------------------------------------- |
| POST   | `/`            | ✅   | any                                         | Create order (sets `manager` to `req.user._id`) |
| POST   | `/bulk-update` | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT           | Bulk update orders by `ids`                     |
| GET    | `/`            | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT           | List orders (paginated + text `search`)         |
| GET    | `/single/:id`  | ✅   | any                                         | Get single order                                |
| GET    | `/manager`     | ✅   | any                                         | Orders for logged-in manager                    |
| GET    | `/supplier`    | ✅   | any                                         | Orders for logged-in supplier                   |
| PUT    | `/:id`         | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT, SUPPLIER | Update order                                    |
| DELETE | `/:id`         | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT           | Delete order                                    |

### 🚚 Delivery Advice — `/api/deliveryAdvice`

| Method | Path        | Auth | Roles                                       | Description            |
| ------ | ----------- | ---- | ------------------------------------------- | ---------------------- |
| POST   | `/`         | ✅   | any                                         | Create delivery advice |
| GET    | `/`         | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT, SUPPLIER | List all               |
| GET    | `/manager`  | ✅   | any                                         | Filtered by manager    |
| GET    | `/supplier` | ✅   | any                                         | Filtered by supplier   |
| PUT    | `/:id`      | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT, SUPPLIER | Update                 |
| DELETE | `/:id`      | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT           | Delete                 |

### 🛒 Products — `/api/product`

| Method | Path        | Auth | Roles                                       | Description                     |
| ------ | ----------- | ---- | ------------------------------------------- | ------------------------------- |
| POST   | `/`         | ✅   | any                                         | Create product                  |
| GET    | `/`         | ✅   | any                                         | List all products               |
| GET    | `/supplier` | ✅   | any                                         | Products for logged-in supplier |
| PUT    | `/:id`      | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT, SUPPLIER | Update product                  |
| DELETE | `/:id`      | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT, SUPPLIER | Delete product                  |

### 💳 Payments — `/api/payment`

| Method | Path       | Auth | Roles                             | Description                   |
| ------ | ---------- | ---- | --------------------------------- | ----------------------------- |
| POST   | `/`        | ✅   | any                               | Create payment                |
| GET    | `/`        | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT | List all payments             |
| GET    | `/manager` | ✅   | any                               | Payments by logged-in manager |
| GET    | `/:id`     | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT | Get payment by ID             |
| PUT    | `/:id`     | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT | Update payment                |
| DELETE | `/:id`     | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT | Delete payment                |

### 📊 Dashboard — `/api/dashboard`

| Method | Path | Auth | Roles                             | Description                                                                        |
| ------ | ---- | ---- | --------------------------------- | ---------------------------------------------------------------------------------- |
| GET    | `/`  | ✅   | SITE_MANAGER, SENIOR, PROCUREMENT | Aggregate stats (`totalOrders`, `pendingOrders`, `totalPayments`, `deliveryStats`) |

---

## 🗃️ Data Models (MongoDB Collections)

| Model              | Key Fields                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User**           | `name`, `nic`, `email`, `mobile`, `department`, `password` (hashed), `role`, `siteName`, `supplier`, `refreshToken`                                                                                                                                                                                                                         |
| **Supplier**       | `name`, `mobile`, `email`, `company`, `address`                                                                                                                                                                                                                                                                                             |
| **Order**          | `orderType`, `description`, `items[]` (`productId` ref `Product`, `qty`, `available`, `deliveredQuantity`), `approval`, `status`, `requiredDate`, `deliveryAddress`, `deliveredDate`, `rejectionNote`, `isReceiptPrinted`, `manager` (ref `User`), `supplier` (ref `Supplier`); text index on `description`, `orderType`, `deliveryAddress` |
| **DeliveryAdvice** | `orderID`, `deliveryItems`, `deliveredDate`, `quantity`, `description`, `unitPrice`, `total`, `supplierID`, `managerID`                                                                                                                                                                                                                     |
| **Product**        | `itemName`, `title`, `itemBrand`, `image`, `description`, `measuringUnit`, `availableQty`, `price`, `inStock`, `supplierID`                                                                                                                                                                                                                 |
| **Payment**        | `paymentName`, `paymentType`, `paymentAmount`, `paymentStatus`, `managerID` (+ `timestamps: true`)                                                                                                                                                                                                                                          |

_(Unused legacy models `Bill` and `Term` also exist in `models/` from an earlier template and are not wired to any route.)_

---

## 🌐 Frontend Consumption

The API is designed to be consumed by a **separate frontend SPA**:

- **CORS** is enabled globally (`app.use(cors())`).
- Success responses follow a uniform shape via `Success(data, message)`: `{ status: 200, data: {...}, message: "..." }`.
- Errors return HTTP status codes with either a message string or `{ success: false, message }` (depending on the controller).
- The frontend authenticates by sending `Authorization: Bearer <token>` on protected routes and refreshing expired tokens via `POST /api/user/refresh`.
- `GET /` serves a Pug health-check page ("All systems up and running.").

---

## ⚠️ Notable Observations

1. **Auth & RBAC coverage** — Public endpoints are limited to user registration, login, token refresh, password reset, and `GET /`. All resource endpoints require `authenticate`, and sensitive/mutating routes enforce `authorizeRoles`.
2. **Single Order model** — The separate `OrderNew` model (`models/delivery.model.js`) has been removed and replaced with a stub comment. `/api/orderNew` routes now use the normalized `Order` model, matching `/api/order`.
3. **Token expiry** — Access tokens expire in `1h`; refresh tokens expire in `7d`.
4. **Request body size & rate limiting** — Body parsers allow up to `50mb` (for base64 product images). Both `/api` and `/api/v1` are rate-limited to `100` requests per `15` minutes per IP.
5. **Unused legacy artifacts** — `models/bill.model.js`, `models/terms.model.js`, `repository/bill.repository.js`, and `repository/terms.repository.js` are unused leftovers from `children-cloud-backend`.
