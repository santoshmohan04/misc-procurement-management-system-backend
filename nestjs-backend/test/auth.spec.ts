import "reflect-metadata";
import { randomUUID } from "node:crypto";
import cookie from "@fastify/cookie";
import { Test } from "@nestjs/testing";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { WsAdapter } from "@nestjs/platform-ws";
import { Department, Role } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { PG_POOL } from "../src/database/database.module.js";
import { PrismaService } from "../src/database/prisma.service.js";

interface MockUser {
  id: string;
  name: string;
  nic: string;
  email: string;
  mobile: string;
  department: Department;
  passwordHash: string;
  role: Role;
  siteName: string | null;
  supplierId: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  deviceInfo: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
  createdAt: Date;
}

function createInMemoryPrismaMock() {
  const users: MockUser[] = [];
  const refreshTokens: MockRefreshToken[] = [];

  const api = {
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; email?: string };
      }) => {
        if (where.id) return users.find((u) => u.id === where.id) ?? null;
        if (where.email) {
          return users.find((u) => u.email === where.email) ?? null;
        }
        return null;
      },
      create: async ({
        data,
        select,
      }: {
        data: Partial<MockUser>;
        select?: Record<string, boolean>;
      }) => {
        const now = new Date();
        const user: MockUser = {
          id: randomUUID(),
          name: data.name ?? "",
          nic: data.nic ?? "",
          email: data.email ?? "",
          mobile: data.mobile ?? "",
          department: data.department ?? Department.ONSITE,
          passwordHash: data.passwordHash ?? "",
          role: data.role ?? Role.SITE_MANAGER,
          siteName: data.siteName ?? null,
          supplierId: data.supplierId ?? null,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        users.push(user);
        if (select) {
          return Object.fromEntries(
            Object.entries(user).filter(([k]) => select[k]),
          );
        }
        return user;
      },
    },
    refreshToken: {
      create: async ({ data }: { data: Partial<MockRefreshToken> }) => {
        const row: MockRefreshToken = {
          id: randomUUID(),
          userId: data.userId ?? "",
          tokenHash: data.tokenHash ?? "",
          deviceInfo: data.deviceInfo ?? null,
          ipAddress: data.ipAddress ?? null,
          expiresAt: data.expiresAt ?? new Date(),
          revokedAt: null,
          replacedByTokenId: null,
          createdAt: new Date(),
        };
        refreshTokens.push(row);
        return row;
      },
      findUnique: async ({
        where,
        include,
      }: {
        where: { tokenHash: string };
        include?: { user?: boolean };
      }) => {
        const row =
          refreshTokens.find((t) => t.tokenHash === where.tokenHash) ?? null;
        if (!row) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === row.userId) ?? null;
          return { ...row, user };
        }
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockRefreshToken>;
      }) => {
        const row = refreshTokens.find((t) => t.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string; tokenHash?: string; revokedAt?: null };
        data: Partial<MockRefreshToken>;
      }) => {
        let count = 0;
        for (const row of refreshTokens) {
          const matchUser = !where.userId || row.userId === where.userId;
          const matchHash =
            !where.tokenHash || row.tokenHash === where.tokenHash;
          const matchActive =
            where.revokedAt === undefined || row.revokedAt === null;
          if (matchUser && matchHash && matchActive) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    $transaction: async (
      fnOrArray: ((tx: unknown) => Promise<unknown>) | Promise<unknown>[],
    ) => {
      if (typeof fnOrArray === "function") {
        return fnOrArray(api);
      }
      return Promise.all(fnOrArray);
    },
    $disconnect: async () => undefined,
    _reset: () => {
      users.length = 0;
      refreshTokens.length = 0;
    },
    _refreshTokens: refreshTokens,
  };

  return api;
}

describe("AuthModule & RBAC Guards", () => {
  let app: NestFastifyApplication;
  const mockPrisma = createInMemoryPrismaMock();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PG_POOL)
      .useValue({
        query: async () => ({ rows: [] }),
        end: async () => undefined,
      })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.register(cookie);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  beforeEach(() => {
    mockPrisma._reset();
  });

  afterAll(async () => {
    await app.close();
  });

  it("registers with argon2, logs in (mobile), rotates refresh token, and detects reuse", async () => {
    const regRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        name: "Alice Manager",
        nic: "991234567V",
        email: "alice@example.com",
        mobile: "0771234567",
        department: "PROCUREMENT",
        role: "PROCUREMENT",
        password: "StrongPassword@123",
      },
    });
    expect(regRes.statusCode).toBe(201);
    const regBody = regRes.json();
    expect(regBody.data.email).toBe("alice@example.com");
    expect(regBody.data.passwordHash).toBeUndefined();

    // Mobile login
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { "x-client-platform": "mobile" },
      payload: {
        email: "alice@example.com",
        password: "StrongPassword@123",
        deviceInfo: "Pixel 9 / Android 16",
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const loginBody = loginRes.json();
    expect(loginBody.data.transport).toBe("bearer");
    expect(loginBody.data.accessToken).toBeTruthy();
    expect(loginBody.data.refreshToken).toBeTruthy();
    expect(loginBody.data.deviceInfo).toBe("Pixel 9 / Android 16");

    const firstRefresh = loginBody.data.refreshToken as string;

    // Rotate refresh token
    const refreshRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { "x-client-platform": "mobile" },
      payload: { refreshToken: firstRefresh },
    });
    expect(refreshRes.statusCode).toBe(200);
    const secondRefresh = refreshRes.json().data.refreshToken as string;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Replay revoked firstRefresh -> reuse detection revokes ALL active tokens
    const replayRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { "x-client-platform": "mobile" },
      payload: { refreshToken: firstRefresh },
    });
    expect(replayRes.statusCode).toBe(401);
    expect(replayRes.json().message).toContain("reuse detected");

    // Second refresh token should now also be revoked
    const afterReuseRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { "x-client-platform": "mobile" },
      payload: { refreshToken: secondRefresh },
    });
    expect(afterReuseRes.statusCode).toBe(401);
  });

  it("uses HttpOnly cookie + CSRF validation when X-Client-Platform is web", async () => {
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        name: "Web User",
        nic: "991234568V",
        email: "web@example.com",
        mobile: "0771234568",
        password: "StrongPassword@123",
      },
    });

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { "x-client-platform": "web" },
      payload: { email: "web@example.com", password: "StrongPassword@123" },
    });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json().data.transport).toBe("cookie");
    expect(loginRes.json().data.refreshToken).toBeUndefined();

    const cookies = loginRes.cookies as {
      name: string;
      value: string;
      httpOnly?: boolean;
      sameSite?: string;
    }[];
    const refreshCookie = cookies.find((c) => c.name === "refresh_token");
    const csrfCookie = cookies.find((c) => c.name === "csrf_token");
    expect(refreshCookie?.httpOnly).toBe(true);
    expect(refreshCookie?.sameSite).toBe("Lax");
    expect(csrfCookie?.value).toBeTruthy();

    // Missing CSRF header -> 401
    const noCsrfRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: {
        "x-client-platform": "web",
        cookie: `refresh_token=${refreshCookie!.value}; csrf_token=${
          csrfCookie!.value
        }`,
      },
    });
    expect(noCsrfRes.statusCode).toBe(401);

    // Valid CSRF header -> 200
    const validRefreshRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: {
        "x-client-platform": "web",
        "x-csrf-token": csrfCookie!.value,
        cookie: `refresh_token=${refreshCookie!.value}; csrf_token=${
          csrfCookie!.value
        }`,
      },
    });
    expect(validRefreshRes.statusCode).toBe(200);
    expect(validRefreshRes.json().data.accessToken).toBeTruthy();
  });

  it("enforces global JwtAuthGuard, @Roles, and SUPPLIER ownership guard", async () => {
    // Unauthenticated access to protected route -> 401
    const unauth = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
    });
    expect(unauth.statusCode).toBe(401);

    const ownSupplierId = randomUUID();
    const otherSupplierId = randomUUID();

    await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        name: "Supplier User",
        nic: "991234569V",
        email: "sup@example.com",
        mobile: "0771234569",
        department: "OTHER",
        role: "SUPPLIER",
        supplierId: ownSupplierId,
        password: "StrongPassword@123",
      },
    });

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { "x-client-platform": "mobile" },
      payload: { email: "sup@example.com", password: "StrongPassword@123" },
    });
    const token = loginRes.json().data.accessToken as string;

    const meRes = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().data.supplierId).toBe(ownSupplierId);

    // Own supplierId -> 200
    const ownScopeRes = await app.inject({
      method: "GET",
      url: `/api/v1/auth/supplier-scope/${ownSupplierId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(ownScopeRes.statusCode).toBe(200);

    // Another supplierId -> 403 Forbidden
    const otherScopeRes = await app.inject({
      method: "GET",
      url: `/api/v1/auth/supplier-scope/${otherSupplierId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherScopeRes.statusCode).toBe(403);

    // Logout all -> revokes active refresh tokens
    const logoutAllRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout-all",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(logoutAllRes.statusCode).toBe(200);
    expect(logoutAllRes.json().data.revokedCount).toBe(1);
  });
});
