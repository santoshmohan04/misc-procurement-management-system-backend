import { createHash, randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Role } from "@prisma/client";
import * as argon2 from "argon2";
import jwt, { type SignOptions } from "jsonwebtoken";
import { PinoLogger } from "nestjs-pino";
import nodemailer from "nodemailer";
import type { z } from "zod";
import type { EnvConfig } from "../config/env.js";
import { PrismaService } from "../database/prisma.service.js";
import type {
  AssignRoleSchema,
  LoginSchema,
  RegisterSchema,
} from "./auth.dto.js";
import type { AccessTokenPayload, SessionMetadata } from "./auth.types.js";

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;

@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly accessTtl: string;
  private readonly refreshSecret: string;
  private readonly refreshTtlDays: number;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService)
    private readonly config: ConfigService<EnvConfig, true>,
    @Inject(PinoLogger) private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AuthService.name);
    this.accessSecret = this.config.get("JWT_ACCESS_SECRET", { infer: true });
    this.accessTtl = this.config.get("JWT_ACCESS_TTL", { infer: true });
    this.refreshSecret = this.config.get("JWT_REFRESH_SECRET", { infer: true });
    this.refreshTtlDays = this.config.get("JWT_REFRESH_TTL_DAYS", {
      infer: true,
    });
  }

  async register(input: RegisterInput) {
    const email = input.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException("A user with this email already exists.");
    }

    const passwordHash = await argon2.hash(input.password);
    const user = await this.prisma.user.create({
      data: {
        name: input.name,
        nic: input.nic,
        email,
        mobile: input.mobile,
        department: input.department,
        passwordHash,
        role: Role.SITE_MANAGER,
        siteName: input.siteName ?? null,
        supplierId: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        siteName: true,
        supplierId: true,
        createdAt: true,
      },
    });

    return user;
  }

  async assignRoleAndSupplier(
    userId: string,
    input: z.infer<typeof AssignRoleSchema>,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!existing || existing.deletedAt !== null) {
      throw new NotFoundException("User not found.");
    }

    if (input.role === Role.SUPPLIER && !input.supplierId) {
      throw new BadRequestException(
        "supplierId is required when assigning Role.SUPPLIER.",
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          role: input.role,
          supplierId:
            input.role === Role.SUPPLIER ? input.supplierId ?? null : null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          department: true,
          supplierId: true,
        },
      });

      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      return user;
    });

    return updated;
  }

  async login(input: LoginInput, meta: SessionMetadata) {
    const email = input.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    const valid = await argon2.verify(user.passwordHash, input.password);
    if (!valid) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    const accessToken = this.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      supplierId: user.supplierId,
    });

    const rawRefreshToken = this.signRefreshToken(user.id);
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = this.computeRefreshExpiry();

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        deviceInfo: input.deviceInfo ?? meta.deviceInfo ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: this.accessTtl,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        supplierId: user.supplierId,
      },
    };
  }

  async refresh(rawRefreshToken: string, meta: SessionMetadata) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Refresh token is required.");
    }

    try {
      jwt.verify(rawRefreshToken, this.refreshSecret);
    } catch {
      throw new UnauthorizedException("Invalid or expired refresh token.");
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException("Refresh token not recognized.");
    }

    // Reuse detection: if a revoked token is replayed, revoke ALL active tokens for the user
    if (stored.revokedAt !== null) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.warn(
        { userId: stored.userId, tokenId: stored.id },
        "Refresh token reuse detected; revoked all active sessions for user.",
      );
      throw new UnauthorizedException(
        "Refresh token reuse detected. All sessions have been revoked.",
      );
    }

    if (stored.expiresAt <= new Date() || stored.user.deletedAt !== null) {
      throw new UnauthorizedException(
        "Refresh token expired or user is inactive.",
      );
    }

    const newRawRefreshToken = this.signRefreshToken(stored.userId);
    const newTokenHash = this.hashToken(newRawRefreshToken);
    const expiresAt = this.computeRefreshExpiry();
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          userId: stored.userId,
          tokenHash: newTokenHash,
          deviceInfo: meta.deviceInfo ?? stored.deviceInfo,
          ipAddress: meta.ipAddress ?? stored.ipAddress,
          expiresAt,
        },
      });

      await tx.refreshToken.update({
        where: { id: stored.id },
        data: {
          revokedAt: now,
          replacedByTokenId: created.id,
        },
      });
    });

    const accessToken = this.signAccessToken({
      sub: stored.user.id,
      email: stored.user.email,
      role: stored.user.role,
      supplierId: stored.user.supplierId,
    });

    return {
      accessToken,
      refreshToken: newRawRefreshToken,
      expiresIn: this.accessTtl,
      user: {
        id: stored.user.id,
        name: stored.user.name,
        email: stored.user.email,
        role: stored.user.role,
        department: stored.user.department,
        supplierId: stored.user.supplierId,
      },
    };
  }

  async logout(rawRefreshToken?: string): Promise<{ revoked: boolean }> {
    if (!rawRefreshToken) {
      return { revoked: false };
    }
    const tokenHash = this.hashToken(rawRefreshToken);
    const result = await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: result.count > 0 };
  }

  async logoutAll(userId: string): Promise<{ revokedCount: number }> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revokedCount: result.count };
  }

  async forgotPassword(emailInput: string): Promise<{ sent: boolean }> {
    const email = emailInput.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.deletedAt !== null) {
      return { sent: true };
    }

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const clientUrl = this.config.get("CLIENT_URL", { infer: true });
    const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

    try {
      const transporter = nodemailer.createTransport({
        host: this.config.get("SMTP_HOST", { infer: true }),
        port: this.config.get("SMTP_PORT", { infer: true }),
        secure: false,
      });

      await transporter.sendMail({
        from: this.config.get("EMAIL_FROM", { infer: true }),
        to: user.email,
        subject: "Password Reset Request",
        text: `Reset your password using this link (valid for 15 minutes): ${resetUrl}`,
      });
    } catch (err) {
      this.logger.warn(
        { err, userId: user.id },
        "Failed to dispatch password reset email via SMTP.",
      );
    }

    return { sent: true };
  }

  async resetPassword(
    rawToken: string,
    newPassword: string,
  ): Promise<{ reset: boolean }> {
    const tokenHash = this.hashToken(rawToken);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
      throw new BadRequestException(
        "Password reset token is invalid or expired.",
      );
    }

    const passwordHash = await argon2.hash(newPassword);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return { reset: true };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    return jwt.verify(token, this.accessSecret) as AccessTokenPayload;
  }

  private signAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.accessSecret, {
      expiresIn: this.accessTtl as SignOptions["expiresIn"],
    });
  }

  private signRefreshToken(userId: string): string {
    return jwt.sign(
      { sub: userId, jti: randomBytes(16).toString("hex") },
      this.refreshSecret,
      { expiresIn: `${this.refreshTtlDays}d` },
    );
  }

  private computeRefreshExpiry(): Date {
    return new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
