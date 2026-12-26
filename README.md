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

Optional: seed sample data for UI testing:

```bash
yarn seed:ui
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
