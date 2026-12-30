# Client Generation Guide

The active NestJS backend exports an OpenAPI 3.0 document at `GET /openapi.json`
outside production and writes the specification to the root `openapi.json` with
`npm run openapi:export`.

## Current generated artifact

```bash
npm run openapi:export
npm run clients:generate
```

The current custom generator writes `generated/api-types.ts` from root
`openapi.json`. It records operation paths and schema names, but response
payloads are typed as `unknown` and schema properties as
`Record<string, unknown>`. It assumes HTTP 200 for every method and emits no
parameters, request bodies or operation-specific schemas. The exported OpenAPI
has 33 paths/46 operations/14 schemas; many method responses are only generic
`200` descriptions and query/body field details are incomplete. Treat it as a lightweight path/schema index, not a
fully typed API client. The tracked generated file is produced by this script;
keep it in sync by running the command after an intentional OpenAPI change.

The lockfile includes `openapi-typescript`, but its CLI currently fails before
startup in this installed toolchain: `npm exec -- openapi-typescript --help`
throws a `TypeError` while reading `ts.factory`. Do not rely on that CLI until
the compatibility issue is resolved. No dependency change was made during this
document review.

For generated React Query, Angular, or Axios clients, Orval is another option.
It is not part of the locked dependency set, so install/pin it deliberately
before relying on it in automation:

```bash
npx orval --input ./openapi.json --output ./generated/orval-client.ts
```

## Client integration patterns

### Angular (SPA — cookie transport)

- Set `withCredentials: true` in an `HttpInterceptorFn` so the `HttpOnly`
  `refresh_token` cookie is sent to `/api/v1/auth/refresh`.
- Send `X-Client-Platform: web` on auth requests and copy the `csrf_token`
  cookie into the `X-CSRF-Token` header on mutating requests.
- The login/refresh response includes `accessToken` in JSON; no `access_token`
  cookie is currently issued. Send that token as `Authorization: Bearer <accessToken>`
  on protected calls unless access-cookie issuance is implemented.

### React (SPA — cookie transport)

```ts
import createClient from "openapi-fetch";
import type { paths } from "./generated/api-types";

export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_URL,
  credentials: "include",
  headers: { "X-Client-Platform": "web" },
});
```

The checked-in lightweight `paths` interface has unknown response payloads;
use a field-level generated types file when compile-time response typing is
required.

### Ionic / Capacitor (mobile bearer transport)

- Store access and refresh tokens in secure storage.
- Send `X-Client-Platform: mobile` and `deviceInfo` on login/refresh.
- Attach `Authorization: Bearer <accessToken>` on protected calls.

### React Native / Expo (mobile bearer transport + idempotency)

- Persist tokens in `expo-secure-store`.
- Send `X-Client-Platform: mobile` on login/refresh.
- Include `Idempotency-Key: <uuid>` on `POST /api/v1/orders` and
  `POST /api/v1/payments` so retries can be deduplicated.
