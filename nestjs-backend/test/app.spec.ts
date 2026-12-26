import "reflect-metadata";
import {
  ServiceUnavailableException,
  BadRequestException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { WsAdapter } from "@nestjs/platform-ws";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { parseCorsOrigins, validateEnv } from "../src/config/env.js";
import { PG_POOL } from "../src/database/database.module.js";

describe("NestJS 12 ESM Backend Scaffold", () => {
  let app: NestFastifyApplication;
  let databaseAvailable = false;

  beforeAll(async () => {
    const mockPool = {
      query: async () => {
        if (!databaseAvailable) {
          throw new Error("DB not running in unit test");
        }
        return { rows: [] };
      },
      end: async () => undefined,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PG_POOL)
      .useValue(mockPool)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("validates env with Zod and parses CORS origins", () => {
    const env = validateEnv({ PORT: "4000", NODE_ENV: "test" });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("test");
    expect(parseCorsOrigins("*")).toBe(true);
    expect(parseCorsOrigins("http://a.com, http://b.com")).toEqual([
      "http://a.com",
      "http://b.com",
    ]);
    expect(() => validateEnv({ PORT: "not-a-number" })).toThrow();
    expect(() => validateEnv({ NODE_ENV: "production" })).toThrow(
      /Insecure production environment/,
    );
    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        JWT_ACCESS_SECRET: "a".repeat(32),
        JWT_REFRESH_SECRET: "b".repeat(32),
        COOKIE_SECURE: "true",
      }),
    ).not.toThrow();
  });

  it("GET / returns status card HTML with links", async () => {
    const res = await app.inject({ method: "GET", url: "/" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.body).toContain("Procurement Management System API");
    expect(res.body).toContain("PostgreSQL 18 (Prisma)");
    expect(res.body).toContain("/docs");
    expect(res.body).toContain("/health");
    expect(res.body).toContain("/changelog");
    expect(res.body).toContain("/auth-guide");
  });

  it("GET /changelog and GET /auth-guide return HTML", async () => {
    const changelog = await app.inject({ method: "GET", url: "/changelog" });
    expect(changelog.statusCode).toBe(200);
    expect(changelog.body).toContain("Changelog");
    expect(changelog.body).toContain("PostgreSQL 18 (Prisma");

    const authGuide = await app.inject({ method: "GET", url: "/auth-guide" });
    expect(authGuide.statusCode).toBe(200);
    expect(authGuide.body).toContain("SITE_MANAGER");
    expect(authGuide.body).toContain("Web SPA (Cookie-Based)");
    expect(authGuide.body).toContain("Mobile / CLI (Bearer Token)");
  });

  it("GET /health is non-throwing even when dependencies are down", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty("status");
    expect(body).toHaveProperty("details");
    expect(body.details).toHaveProperty("database");
    expect(body.details).toHaveProperty("storage");
    expect(body.details).toHaveProperty("mail");

    databaseAvailable = true;
    try {
      const connected = await app.inject({ method: "GET", url: "/health" });
      expect(connected.json().details.database.engine).toBe("postgresql-18");
    } finally {
      databaseAvailable = false;
    }
  });

  it("AllExceptionsFilter returns standard error envelope on 404", async () => {
    const res = await app.inject({ method: "GET", url: "/non-existent-route" });
    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body).toMatchObject({
      statusCode: 404,
      errorCode: "NOT_FOUND",
    });
    expect(body).toHaveProperty("message");
    expect(body).toHaveProperty("details");
    expect(body).toHaveProperty("requestId");
    expect(body).toHaveProperty("timestamp");
  });

  it("sanity checks Nest exception classes", () => {
    expect(new ServiceUnavailableException().getStatus()).toBe(503);
    expect(new BadRequestException().getStatus()).toBe(400);
  });
});
