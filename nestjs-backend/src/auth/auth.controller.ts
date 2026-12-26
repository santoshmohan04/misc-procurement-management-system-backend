import { randomBytes } from "node:crypto";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ApiBearerAuth,
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Role } from "@prisma/client";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { EnvConfig } from "../config/env.js";
import {
  AssignRoleDto,
  AssignRoleSchema,
  ForgotPasswordDto,
  ForgotPasswordSchema,
  LoginDto,
  LoginSchema,
  LogoutSchema,
  RefreshDto,
  RefreshSchema,
  RegisterDto,
  RegisterSchema,
  ResetPasswordDto,
  ResetPasswordSchema,
  parseWithZod,
} from "./auth.dto.js";
import { AuthService } from "./auth.service.js";
import type { AuthenticatedUser, ClientPlatform } from "./auth.types.js";
import { CurrentUser } from "./decorators/current-user.decorator.js";
import { Public } from "./decorators/public.decorator.js";
import { Roles } from "./decorators/roles.decorator.js";
import { validateCsrfHeader } from "./guards/jwt-auth.guard.js";
import { SupplierOwnershipGuard } from "./guards/supplier-ownership.guard.js";

type CookieFastifyRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
};

type CookieFastifyReply = FastifyReply & {
  setCookie: (
    name: string,
    value: string,
    options?: Record<string, unknown>,
  ) => FastifyReply;
  clearCookie: (
    name: string,
    options?: Record<string, unknown>,
  ) => FastifyReply;
};

@ApiTags("Auth")
@Controller("api/v1/auth")
export class AuthController {
  private readonly cookieSecure: boolean;
  private readonly refreshTtlDays: number;

  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(ConfigService)
    private readonly config: ConfigService<EnvConfig, true>,
  ) {
    this.cookieSecure = this.config.get("COOKIE_SECURE", { infer: true });
    this.refreshTtlDays = this.config.get("JWT_REFRESH_TTL_DAYS", {
      infer: true,
    });
  }

  @Public()
  @Post("register")
  @ApiOperation({ summary: "Register a new user account" })
  @ApiBody({ type: RegisterDto })
  async register(@Body() body: unknown) {
    const input = parseWithZod(RegisterSchema, body);
    return this.authService.register(input);
  }

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Authenticate user (cookie transport for web, JSON for mobile)",
  })
  @ApiHeader({
    name: "X-Client-Platform",
    required: false,
    description:
      "'web' for HttpOnly cookie transport, 'mobile' for JSON tokens",
  })
  @ApiBody({ type: LoginDto })
  async login(
    @Body() body: unknown,
    @Req() req: CookieFastifyRequest,
    @Res({ passthrough: true }) res: CookieFastifyReply,
  ) {
    const input = parseWithZod(LoginSchema, body);
    const platform = this.resolvePlatform(req);
    const ua = req.headers["user-agent"];

    const result = await this.authService.login(input, {
      deviceInfo:
        input.deviceInfo ?? (Array.isArray(ua) ? ua[0] : ua) ?? platform,
      ipAddress: req.ip,
    });

    if (platform === "web") {
      this.setAuthCookies(res, result.refreshToken);
      return {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        transport: "cookie",
        user: result.user,
      };
    }

    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
      transport: "bearer",
      deviceInfo: input.deviceInfo ?? null,
      user: result.user,
    };
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Rotate refresh token with reuse detection",
  })
  @ApiHeader({
    name: "X-Client-Platform",
    required: false,
    description:
      "'web' reads refresh_token cookie (+ X-CSRF-Token), 'mobile' reads body.refreshToken",
  })
  @ApiBody({ type: RefreshDto })
  async refresh(
    @Body() body: unknown,
    @Req() req: CookieFastifyRequest,
    @Res({ passthrough: true }) res: CookieFastifyReply,
  ) {
    const input = parseWithZod(RefreshSchema, body ?? {});
    const platform = this.resolvePlatform(req);

    let rawRefreshToken = input.refreshToken;
    if (platform === "web") {
      validateCsrfHeader(req);
      rawRefreshToken = req.cookies?.refresh_token ?? rawRefreshToken;
    }

    const result = await this.authService.refresh(rawRefreshToken ?? "", {
      deviceInfo: input.deviceInfo,
      ipAddress: req.ip,
    });

    if (platform === "web") {
      this.setAuthCookies(res, result.refreshToken);
      return {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        transport: "cookie",
        user: result.user,
      };
    }

    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
      transport: "bearer",
      user: result.user,
    };
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Revoke current session refresh token" })
  async logout(
    @Body() body: unknown,
    @Req() req: CookieFastifyRequest,
    @Res({ passthrough: true }) res: CookieFastifyReply,
  ) {
    const input = parseWithZod(LogoutSchema, body ?? {});
    const platform = this.resolvePlatform(req);

    let rawRefreshToken = input.refreshToken;
    if (platform === "web") {
      if (req.cookies?.csrf_token) {
        validateCsrfHeader(req);
      }
      rawRefreshToken = req.cookies?.refresh_token ?? rawRefreshToken;
      this.clearAuthCookies(res);
    }

    return this.authService.logout(rawRefreshToken);
  }

  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth("bearer")
  @ApiOperation({
    summary: "Revoke all active refresh tokens for current user",
  })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: CookieFastifyRequest,
    @Res({ passthrough: true }) res: CookieFastifyReply,
  ) {
    if (this.resolvePlatform(req) === "web") {
      this.clearAuthCookies(res);
    }
    return this.authService.logoutAll(user.sub);
  }

  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Send password reset email" })
  @ApiBody({ type: ForgotPasswordDto })
  async forgotPassword(@Body() body: unknown) {
    const input = parseWithZod(ForgotPasswordSchema, body);
    return this.authService.forgotPassword(input.email);
  }

  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reset password using one-time token" })
  @ApiBody({ type: ResetPasswordDto })
  async resetPassword(@Body() body: unknown) {
    const input = parseWithZod(ResetPasswordSchema, body);
    return this.authService.resetPassword(input.token, input.newPassword);
  }

  @Get("me")
  @ApiBearerAuth("bearer")
  @ApiOperation({ summary: "Get authenticated user profile" })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Patch("users/:id/role")
  @Roles(Role.SENIOR, Role.PROCUREMENT)
  @ApiBearerAuth("bearer")
  @ApiOperation({
    summary: "Admin-only role and supplierId assignment",
  })
  @ApiBody({ type: AssignRoleDto })
  assignRole(@Param("id", ParseUUIDPipe) id: string, @Body() body: unknown) {
    const input = parseWithZod(AssignRoleSchema, body);
    return this.authService.assignRoleAndSupplier(id, input);
  }

  @Get("supplier-scope/:supplierId")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @UseGuards(SupplierOwnershipGuard)
  @ApiBearerAuth("bearer")
  @ApiOperation({
    summary: "Verify RBAC + SUPPLIER ownership guard for a supplierId",
  })
  checkSupplierScope(
    @Req() req: FastifyRequest & { params: { supplierId: string } },
  ) {
    return { supplierId: req.params.supplierId, authorized: true };
  }

  private resolvePlatform(req: CookieFastifyRequest): ClientPlatform {
    const header = req.headers["x-client-platform"];
    const val = (Array.isArray(header) ? header[0] : header)?.toLowerCase();
    if (val === "web") {
      return "web";
    }
    if (val === "mobile") {
      return "mobile";
    }
    return req.cookies?.refresh_token ? "web" : "mobile";
  }

  private setAuthCookies(res: CookieFastifyReply, refreshToken: string): void {
    const maxAgeSec = this.refreshTtlDays * 24 * 60 * 60;
    res.setCookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: "lax",
      path: "/api/v1/auth",
      maxAge: maxAgeSec,
    });

    const csrfToken = randomBytes(24).toString("hex");
    res.setCookie("csrf_token", csrfToken, {
      httpOnly: false,
      secure: this.cookieSecure,
      sameSite: "lax",
      path: "/",
      maxAge: maxAgeSec,
    });
  }

  private clearAuthCookies(res: CookieFastifyReply): void {
    res.clearCookie("refresh_token", { path: "/api/v1/auth" });
    res.clearCookie("csrf_token", { path: "/" });
  }
}
