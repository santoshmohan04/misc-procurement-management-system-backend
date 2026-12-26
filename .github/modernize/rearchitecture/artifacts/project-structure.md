# Project structure

- Type: backend repository, with an active Nest application and archived Express application.
- Active entry: `nestjs-backend/src/main.ts`; wiring: `src/app.module.ts`; layers: controllers/services, Prisma database provider, guards, interceptors, filters.
- Archived entry: `migration-reference/server.js` and `app.js`; layers: routes (9), controllers (9), services (9), repositories (11), models (10), middleware (1), Joi schemas (3 plus index), utilities (5), Pug/static files and test placeholders.
- Domains: authentication/users, suppliers, products, orders/OrderNew, delivery advice, payments, dashboard, system/health. Bills/Terms are unwired reference artifacts.
- Active modules: auth, suppliers, products, orders, delivery advices, payments, dashboard, database, notifications, uploads, health and system.
- Inventory and cleanup ownership are in `docs/REPOSITORY_STRUCTURE.md`.
