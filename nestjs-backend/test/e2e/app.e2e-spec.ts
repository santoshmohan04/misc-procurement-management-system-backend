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
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../../src/app.module.js";
import { PG_POOL } from "../../src/database/database.module.js";
import { PrismaService } from "../../src/database/prisma.service.js";
import { buildOpenApiDocument } from "../../src/openapi.js";

describe("App E2E (Supertest)", () => {
  let app: NestFastifyApplication;
  const users: Record<string, unknown>[] = [];
  const refreshTokens: Record<string, unknown>[] = [];
  const suppliers: Record<string, unknown>[] = [];

  const mockPrisma = {
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; email?: string };
      }) =>
        users.find(
          (u) =>
            (where.id && u.id === where.id) ||
            (where.email && u.email === where.email),
        ) ?? null,
      create: async ({
        data,
        select,
      }: {
        data: Record<string, unknown>;
        select?: Record<string, boolean>;
      }) => {
        const row = {
          id: randomUUID(),
          ...data,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        users.push(row);
        if (select) {
          return Object.fromEntries(
            Object.entries(row).filter(([k]) => select[k]),
          );
        }
        return row;
      },
    },
    refreshToken: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: randomUUID(),
          ...data,
          revokedAt: null,
          replacedByTokenId: null,
          createdAt: new Date(),
        };
        refreshTokens.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        const row = refreshTokens.find((t) => t.tokenHash === where.tokenHash);
        if (!row) return null;
        const user = users.find((u) => u.id === row.userId);
        return { ...row, user };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const row = refreshTokens.find((t) => t.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string; revokedAt?: null };
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of refreshTokens) {
          if (
            (!where.userId || row.userId === where.userId) &&
            row.revokedAt === null
          ) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    supplier: {
      findUnique: async ({ where }: { where: { email?: string } }) =>
        suppliers.find((s) => s.email === where.email) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: randomUUID(),
          ...data,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        suppliers.push(row);
        return row;
      },
    },
    $transaction: async (
      fnOrArray: ((tx: unknown) => Promise<unknown>) | Promise<unknown>[],
    ) => {
      if (typeof fnOrArray === "function") return fnOrArray(mockPrisma);
      return Promise.all(fnOrArray);
    },
    $disconnect: async () => undefined,
  };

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

    const openApiDoc = buildOpenApiDocument(app, "2.0.0");
    app
      .getHttpAdapter()
      .getInstance()
      .get("/openapi.json", async () => openApiDoc);

    await app.listen(0, "127.0.0.1");
  });

  beforeEach(() => {
    users.length = 0;
    refreshTokens.length = 0;
    suppliers.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it("covers login, cookie vs bearer refresh, RBAC 403, Idempotency-Key replay, /health, and /openapi.json", async () => {
    const server = app.getHttpServer();

    // 1. /health and /openapi.json
    const healthRes = await request(server).get("/health").expect(200);
    expect(healthRes.body).toHaveProperty("status");

    const openApiRes = await request(server).get("/openapi.json").expect(200);
    expect(openApiRes.body.openapi).toBe("3.0.0");
    expect(openApiRes.body.paths).toHaveProperty("/api/v1/auth/login");

    // 2. Register users (defaults to SITE_MANAGER); promote one to PROCUREMENT and one to SUPPLIER
    const supReg = await request(server)
      .post("/api/v1/auth/register")
      .send({
        name: "Supplier E2E",
        nic: "991111111V",
        email: "e2e.sup@example.com",
        mobile: "0770000001",
        department: Department.OTHER,
        password: "Password@123",
      })
      .expect(201);

    const procReg = await request(server)
      .post("/api/v1/auth/register")
      .send({
        name: "Proc E2E",
        nic: "992222222V",
        email: "e2e.proc@example.com",
        mobile: "0770000002",
        department: Department.PROCUREMENT,
        password: "Password@123",
      })
      .expect(201);

    const supUser = users.find((u) => u.id === supReg.body.data.id)!;
    supUser.role = Role.SUPPLIER;
    const procUser = users.find((u) => u.id === procReg.body.data.id)!;
    procUser.role = Role.PROCUREMENT;

    // 3. Mobile login + Bearer refresh
    const mobileLogin = await request(server)
      .post("/api/v1/auth/login")
      .set("X-Client-Platform", "mobile")
      .send({
        email: "e2e.sup@example.com",
        password: "Password@123",
        deviceInfo: "E2E-Mobile",
      })
      .expect(200);

    const supToken = mobileLogin.body.data.accessToken as string;
    const mobileRefresh = mobileLogin.body.data.refreshToken as string;

    await request(server)
      .post("/api/v1/auth/refresh")
      .set("X-Client-Platform", "mobile")
      .send({ refreshToken: mobileRefresh })
      .expect(200);

    // 4. Web login + Cookie refresh with CSRF
    const webLogin = await request(server)
      .post("/api/v1/auth/login")
      .set("X-Client-Platform", "web")
      .send({
        email: "e2e.proc@example.com",
        password: "Password@123",
      })
      .expect(200);

    const procToken = webLogin.body.data.accessToken as string;
    const setCookies = webLogin.headers["set-cookie"] as unknown as string[];
    const csrfPair = setCookies.find((c) => c.startsWith("csrf_token="))!;
    const csrfValue = csrfPair.split(";")[0].split("=")[1];
    const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");

    await request(server)
      .post("/api/v1/auth/refresh")
      .set("X-Client-Platform", "web")
      .set("Cookie", cookieHeader)
      .set("X-CSRF-Token", csrfValue)
      .expect(200);

    // 5. RBAC 403 check: SUPPLIER cannot access GET /api/v1/payments
    await request(server)
      .get("/api/v1/payments")
      .set("Authorization", `Bearer ${supToken}`)
      .expect(403);

    // 6. Idempotency-Key replay on POST /api/v1/suppliers
    const idempKey = randomUUID();
    const firstSupplier = await request(server)
      .post("/api/v1/suppliers")
      .set("Authorization", `Bearer ${procToken}`)
      .set("Idempotency-Key", idempKey)
      .send({
        name: "Idemp Vendor",
        mobile: "0779998888",
        email: "idemp@vendor.com",
        company: "Idemp Co",
        address: "Colombo 03",
      })
      .expect(201);

    const replayedSupplier = await request(server)
      .post("/api/v1/suppliers")
      .set("Authorization", `Bearer ${procToken}`)
      .set("Idempotency-Key", idempKey)
      .send({
        name: "Idemp Vendor",
        mobile: "0779998888",
        email: "idemp@vendor.com",
        company: "Idemp Co",
        address: "Colombo 03",
      })
      .expect(201);

    expect(replayedSupplier.headers["x-idempotent-replay"]).toBe("true");
    expect(replayedSupplier.body.data.id).toBe(firstSupplier.body.data.id);
    expect(suppliers).toHaveLength(1);
  });
});
