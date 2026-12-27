import {
  CanActivate,
  ForbiddenException,
  Injectable,
  type ExecutionContext,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { FastifyRequest } from "fastify";
import type { AuthenticatedUser } from "../auth.types.js";

/**
 * Helper for service/controller-level ownership enforcement.
 * Ensures SUPPLIER users can only read/mutate records belonging to their own supplierId.
 */
export function assertSupplierOwnership(
  user: AuthenticatedUser,
  targetSupplierId: string | null | undefined,
): void {
  if (user.role !== Role.SUPPLIER) {
    return;
  }

  if (
    !user.supplierId ||
    !targetSupplierId ||
    user.supplierId !== targetSupplierId
  ) {
    throw new ForbiddenException(
      "Suppliers may only access records belonging to their own supplierId.",
    );
  }
}

/**
 * Route-level guard that enforces supplierId ownership from params, query, or body
 * whenever the authenticated user has role === SUPPLIER.
 */
@Injectable()
export class SupplierOwnershipGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<
      FastifyRequest & {
        user?: AuthenticatedUser;
        params?: Record<string, string | undefined>;
        query?: Record<string, string | undefined>;
        body?: Record<string, unknown>;
      }
    >();

    const user = req.user;
    if (!user) {
      throw new ForbiddenException("Authenticated user context missing.");
    }

    if (user.role !== Role.SUPPLIER) {
      return true;
    }

    const targetSupplierId =
      req.params?.supplierId ??
      req.query?.supplierId ??
      (typeof req.body?.supplierId === "string"
        ? req.body.supplierId
        : undefined);

    assertSupplierOwnership(user, targetSupplierId);
    return true;
  }
}
