# Frontend & Mobile Client Generation Guide

The NestJS 12 backend exports a standard OpenAPI 3.0 specification at `GET /openapi.json` and via `npm run openapi:export`.

## 1. Generate Typed TypeScript Models (`openapi-typescript`)

```bash
# 1. Export latest OpenAPI schema
npm run openapi:export

# 2. Generate TypeScript types
npm run clients:generate
# Output: generated/api-types.ts
```

For full React Query / Angular / Axios hooks, you can alternatively use **Orval**:

```bash
npx orval --input ./openapi.json --output ./generated/orval-client.ts
```

---

## 2. Client Integration Patterns

### Angular (SPA — Cookie Transport)

- Set `withCredentials: true` in an `HttpInterceptorFn` so the `HttpOnly` `refresh_token` cookie is sent to `/api/v1/auth/refresh`.
- Send `X-Client-Platform: web` on auth requests and copy the `csrf_token` cookie into the `X-CSRF-Token` header on mutating requests.

### React (SPA — `openapi-fetch` + Cookie Transport)

```ts
import createClient from "openapi-fetch";
import type { paths } from "./generated/api-types";

export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_URL,
  credentials: "include",
  headers: { "X-Client-Platform": "web" },
});
```

### Ionic (Capacitor — Mobile Bearer Transport)

- Store `accessToken` and `refreshToken` in `@capacitor/preferences` (or secure storage).
- Send `X-Client-Platform: mobile` and `deviceInfo` on `/api/v1/auth/login` and `/api/v1/auth/refresh`.
- Attach `Authorization: Bearer <accessToken>` on protected calls.

### React Native (Expo — Mobile Bearer Transport + Idempotency)

- Persist tokens in `expo-secure-store`.
- Send `X-Client-Platform: mobile` on login/refresh.
- Include `Idempotency-Key: <uuid>` on `POST /api/v1/orders` and `POST /api/v1/payments` so flaky mobile retries are safely deduplicated.
