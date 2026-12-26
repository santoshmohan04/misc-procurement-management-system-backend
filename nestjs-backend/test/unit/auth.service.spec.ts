import { randomUUID } from "node:crypto";
import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Department, Role } from "@prisma/client";
import { PinoLogger } from "nestjs-pino";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../../src/auth/auth.service.js";
import type { EnvConfig } from "../../src/config/env.js";
import type { PrismaService } from "../../src/database/prisma.service.js";

describe("AuthService (unit)", () => {
  let authService: AuthService;
  const users: Record<string, unknown>[] = [];
  const refreshTokens: Record<string, unknown>[] = [];

  const mockConfig = {
    get: (key: string) => {
      const defaults: Record<string, unknown> = {
        JWT_ACCESS_SECRET: "unit-test-access-secret-123456",
        JWT_ACCESS_TTL: "15m",
        JWT_REFRESH_SECRET: "unit-test-refresh-secret-123456",
        JWT_REFRESH_TTL_DAYS: 14,
        CLIENT_URL: "http://localhost:3000",
        SMTP_HOST: "localhost",
        SMTP_PORT: 1025,
        EMAIL_FROM: "noreply@pms.local",
      };
      return defaults[key];
    },
  } as unknown as ConfigService<EnvConfig, true>;

  const mockLogger = {
    setContext: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  } as unknown as PinoLogger;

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
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const user = {
          id: randomUUID(),
          ...data,
          deletedAt: null,
          createdAt: new Date(),
        };
        users.push(user);
        return user;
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
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(mockPrisma),
  } as unknown as PrismaService;

  beforeEach(() => {
    users.length = 0;
    refreshTokens.length = 0;
    vi.clearAllMocks();
    authService = new AuthService(mockPrisma, mockConfig, mockLogger);
  });

  it("rotates refresh tokens and revokes all active tokens on reuse", async () => {
    await authService.register({
      name: "Unit User",
      nic: "991234567V",
      email: "unit@example.com",
      mobile: "0771234567",
      department: Department.PROCUREMENT,
      role: Role.PROCUREMENT,
      password: "Password@123",
    });

    const session = await authService.login(
      { email: "unit@example.com", password: "Password@123" },
      { deviceInfo: "Vitest" },
    );

    const rotated = await authService.refresh(session.refreshToken, {});
    expect(rotated.refreshToken).not.toBe(session.refreshToken);
    expect(refreshTokens).toHaveLength(2);
    expect(refreshTokens[0].revokedAt).toBeInstanceOf(Date);
    expect(refreshTokens[1].revokedAt).toBeNull();

    // Replay revoked token -> triggers reuse detection
    await expect(authService.refresh(session.refreshToken, {})).rejects.toThrow(
      UnauthorizedException,
    );

    // Second (previously active) token must now be revoked too
    expect(refreshTokens[1].revokedAt).toBeInstanceOf(Date);
  });
});
