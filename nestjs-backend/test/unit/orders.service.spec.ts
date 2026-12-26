import { randomUUID } from "node:crypto";
import { BadRequestException } from "@nestjs/common";
import {
  ApprovalStatus,
  Department,
  FulfillmentStatus,
  Prisma,
  Role,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "../../src/auth/auth.types.js";
import type { PrismaService } from "../../src/database/prisma.service.js";
import type { NotificationsService } from "../../src/notifications/notifications.service.js";
import { OrdersService } from "../../src/orders/orders.service.js";

describe("OrdersService (unit)", () => {
  const managerUser: AuthenticatedUser = {
    sub: randomUUID(),
    email: "mgr@example.com",
    role: Role.SITE_MANAGER,
    department: Department.ONSITE,
    supplierId: null,
  };

  const mockNotifications = {
    emit: vi.fn().mockResolvedValue(undefined),
  } as unknown as NotificationsService;

  it("rolls back order creation when product stock is insufficient", async () => {
    const productId = randomUUID();
    const supplierId = randomUUID();
    const createOrderSpy = vi.fn();

    const mockPrisma = {
      product: {
        findMany: async () => [
          {
            id: productId,
            title: "Steel Rods",
            availableQty: 2,
            price: new Prisma.Decimal("500.00"),
            deletedAt: null,
          },
        ],
        updateMany: async () => ({ count: 0 }),
      },
      order: { create: createOrderSpy },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(mockPrisma),
    } as unknown as PrismaService;

    const service = new OrdersService(mockPrisma, mockNotifications);

    await expect(
      service.create(
        {
          orderType: "MATERIALS",
          description: "Need 10 steel rods",
          requiredDate: new Date("2027-02-01"),
          supplierId,
          deliveryAddress: "Site B",
          items: [{ productId, qtyRequested: 10 }],
        },
        managerUser,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(createOrderSpy).not.toHaveBeenCalled();
  });

  it("rejects invalid fulfillment status transitions (CANCELLED -> DELIVERED)", async () => {
    const orderId = randomUUID();
    const mockPrisma = {
      order: {
        findUnique: async () => ({
          id: orderId,
          orderNumber: "PO-001",
          approval: ApprovalStatus.REJECTED,
          status: FulfillmentStatus.CANCELLED,
          supplierId: randomUUID(),
          managerId: managerUser.sub,
          items: [],
          manager: {},
          supplier: {},
        }),
      },
    } as unknown as PrismaService;

    const service = new OrdersService(mockPrisma, mockNotifications);

    await expect(
      service.update(
        orderId,
        { status: FulfillmentStatus.DELIVERED },
        managerUser,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects bulkUpdate when any order has an invalid transition", async () => {
    const orderId = randomUUID();
    const updateManySpy = vi.fn();
    const mockPrisma = {
      order: {
        findMany: async () => [
          {
            id: orderId,
            status: FulfillmentStatus.CANCELLED,
            approval: ApprovalStatus.REJECTED,
          },
        ],
        updateMany: updateManySpy,
      },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(mockPrisma),
    } as unknown as PrismaService;

    const service = new OrdersService(mockPrisma, mockNotifications);

    await expect(
      service.bulkUpdate(
        [orderId],
        { status: FulfillmentStatus.DELIVERED },
        managerUser,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(updateManySpy).not.toHaveBeenCalled();
  });
});
