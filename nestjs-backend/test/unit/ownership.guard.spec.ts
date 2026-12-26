import { randomUUID } from "node:crypto";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Department, Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { AuthenticatedUser } from "../../src/auth/auth.types.js";
import {
  SupplierOwnershipGuard,
  assertSupplierOwnership,
} from "../../src/auth/guards/supplier-ownership.guard.js";

function makeContext(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe("SupplierOwnershipGuard (unit)", () => {
  const guard = new SupplierOwnershipGuard();
  const ownSupplierId = randomUUID();
  const otherSupplierId = randomUUID();

  const supplierUser: AuthenticatedUser = {
    sub: randomUUID(),
    email: "sup@vendor.com",
    role: Role.SUPPLIER,
    department: Department.OTHER,
    supplierId: ownSupplierId,
  };

  const procurementUser: AuthenticatedUser = {
    sub: randomUUID(),
    email: "proc@pms.com",
    role: Role.PROCUREMENT,
    department: Department.PROCUREMENT,
    supplierId: null,
  };

  it("allows SUPPLIER user accessing their own supplierId", () => {
    expect(() =>
      assertSupplierOwnership(supplierUser, ownSupplierId),
    ).not.toThrow();
    expect(
      guard.canActivate(
        makeContext({
          user: supplierUser,
          params: { supplierId: ownSupplierId },
        }),
      ),
    ).toBe(true);
  });

  it("throws ForbiddenException when SUPPLIER accesses another supplierId", () => {
    expect(() =>
      assertSupplierOwnership(supplierUser, otherSupplierId),
    ).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(
        makeContext({
          user: supplierUser,
          params: { supplierId: otherSupplierId },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it("allows non-SUPPLIER roles across any supplierId", () => {
    expect(
      guard.canActivate(
        makeContext({
          user: procurementUser,
          params: { supplierId: otherSupplierId },
        }),
      ),
    ).toBe(true);
  });
});
