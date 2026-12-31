# Procurement Management System Backend

REST API backend for a **Procurement Management System** built with Node.js, Express.js, and MongoDB (Mongoose). It manages users, suppliers, product catalogs, purchase orders, delivery advice notes, payments, and dashboard analytics.

## Documentation

- [Codebase Overview](CODEBASE_OVERVIEW.md) — Endpoint reference, models, and technology summary
- [Architecture & Flow](ARCHITECTURE.md) — System architecture, features, and UI-to-API-to-DB flows

## Run Locally

Clone the project:

```bash
git clone https://github.com/miyurugunarathna/procurement-management-system-backend.git
```

Install dependencies:

```bash
yarn install
```

Configure environment variables in `.env` (e.g. `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL`, and `EMAIL_*` settings for password resets).

Start the development server:

```bash
yarn dev
```

Or run in production mode:

```bash
yarn start
```

Optional: seed sample data for UI testing (requires `MONGODB_URI`):

```bash
yarn seed:ui
```

The seed creates 30 users per role, 30 suppliers, 30 products per supplier, and
30 orders, delivery advice notes, and payments per manager. It also seeds 60
bills and 60 terms (legacy models). Supplier accounts are linked to suppliers;
orders, products, and delivery advice reference the same supplier. Seeded
records are refreshed on reruns without changing their IDs; only records in the
`UI` seed namespace are replaced. The default sample login password is
`Password@123`; set `UI_SEED_PASSWORD` to override it. Sample login emails are
`uiseed.site_manager.1@example.com`, `uiseed.senior.1@example.com`,
`uiseed.procurement.1@example.com`, and `uiseed.supplier.1@example.com`; replace
the `1` with any number from `1` to `30` for each role. Payments also get unique
seed invoice identifiers for databases with an existing unique `invoice` index.
To validate the generated data and counts without connecting to or modifying
MongoDB:

```bash
yarn seed:ui --dry-run
```

Run tests / lint / format checks:

```bash
yarn test
yarn lint
yarn format:check
```

## Tech Used

- **Runtime & Framework:** [Node.js](https://nodejs.org/en/), [Express.js](https://expressjs.com/)
- **Database:** MongoDB with Mongoose
- **Auth & Security:** JWT (`jsonwebtoken`), `bcrypt`, `express-rate-limit`, `cors`
- **Validation & Email:** `celebrate` / Joi, `nodemailer`
- **Templating & Tooling:** Pug, Jest, Supertest, ESLint, Prettier, Husky

## License

[GPL-3.0](LICENCE)
