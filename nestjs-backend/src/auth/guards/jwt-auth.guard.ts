import { timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import {
  CanActivate,
  Inject,
  Injectable,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../../database/prisma.service.js";
import { AuthService } from "../auth.service.js";
import type { AuthenticatedUser } from "../auth.types.js";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function validateCsrfHeader(req: {
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
}): void {
  const cookieToken = req.cookies?.csrf_token;
  const rawHeader = req.headers["x-csrf-token"];
  const headerToken = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

  if (!cookieToken || !headerToken) {
    throw new UnauthorizedException("Missing CSRF token.");
  }

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new UnauthorizedException("Invalid CSRF token.");
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<
      FastifyRequest & {
        user?: AuthenticatedUser;
        cookies?: Record<string, string | undefined>;
      }
    >();

    const authHeader = req.headers.authorization;
    let token: string | undefined;
    let authenticatedViaCookie = false;

    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies?.access_token) {
      token = req.cookies.access_token;
      authenticatedViaCookie = true;
    }

    if (!token) {
      throw new UnauthorizedException("Authentication token is required.");
    }

    if (
      authenticatedViaCookie &&
      MUTATING_METHODS.has(req.method.toUpperCase())
    ) {
      validateCsrfHeader(req);
    }

    let payload: ReturnType<AuthService["verifyAccessToken"]>;
    try {
      payload = this.authService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedException("Invalid or expired access token.");
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        department: true,
        supplierId: true,
        deletedAt: true,
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException("User account is inactive or missing.");
    }

    req.user = {
      sub: user.id,
      email: user.email,
      role: user.role,
      department: user.department,
      supplierId: user.supplierId,
    };

    return true;
  }
}
