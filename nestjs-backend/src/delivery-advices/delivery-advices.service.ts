import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { assertSupplierOwnership } from "../auth/guards/supplier-ownership.guard.js";
import { PrismaService } from "../database/prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";

@Injectable()
export class DeliveryAdvicesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    data: {
      orderId: string;
      supplierId?: string;
      managerId?: string;
      deliveryItems: string;
      deliveredDate: Date;
      quantity: number;
      description: string;
      unitPrice: number | string;
      podFileUrl?: string;
      podFileKey?: string;
    },
    user: AuthenticatedUser,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: data.orderId },
    });
    if (!order) {
      throw new BadRequestException("Referenced order not found.");
    }

    const supplierId =
      user.role === Role.SUPPLIER
        ? user.supplierId ?? order.supplierId
        : data.supplierId ?? order.supplierId;
    assertSupplierOwnership(user, supplierId);

    const managerId = data.managerId ?? order.managerId;
    const unitPrice = new Prisma.Decimal(data.unitPrice);
    const total = unitPrice.mul(data.quantity);

    const advice = await this.prisma.deliveryAdvice.create({
      data: {
        orderId: data.orderId,
        supplierId,
        managerId,
        deliveryItems: data.deliveryItems,
        deliveredDate: data.deliveredDate,
        quantity: data.quantity,
        description: data.description,
        unitPrice,
        total,
        podFileUrl: data.podFileUrl ?? null,
        podFileKey: data.podFileKey ?? null,
      },
    });

    await this.notifications.emit("order.dispatch", {
      entityId: advice.id,
      title: `Delivery Advice Recorded for ${order.orderNumber}`,
      message: `${advice.deliveryItems} (qty ${advice.quantity}) dispatched.`,
      recipientUserIds: [managerId],
      recipientSupplierId: supplierId,
      metadata: { orderId: order.id, podFileUrl: advice.podFileUrl },
    });

    return advice;
  }

  async findAll(
    query: {
      page: number;
      limit: number;
      supplierId?: string;
      managerId?: string;
    },
    user: AuthenticatedUser,
  ) {
    const skip = (query.page - 1) * query.limit;
    const supplierId =
      user.role === Role.SUPPLIER
        ? user.supplierId ?? undefined
        : query.supplierId;

    const where: Prisma.DeliveryAdviceWhereInput = {
      ...(supplierId ? { supplierId } : {}),
      ...(query.managerId ? { managerId: query.managerId } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.deliveryAdvice.findMany({
        where,
        skip,
        take: query.limit,
        include: {
          order: { select: { id: true, orderNumber: true, status: true } },
          supplier: { select: { id: true, name: true, company: true } },
          manager: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.deliveryAdvice.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit),
    };
  }

  async update(
    id: string,
    data: Partial<{
      deliveryItems: string;
      deliveredDate: Date;
      quantity: number;
      description: string;
      unitPrice: number | string;
      podFileUrl: string;
      podFileKey: string;
    }>,
    user: AuthenticatedUser,
  ) {
    const existing = await this.prisma.deliveryAdvice.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Delivery advice not found.");
    }
    assertSupplierOwnership(user, existing.supplierId);

    const nextQty = data.quantity ?? existing.quantity;
    const nextUnitPrice =
      data.unitPrice !== undefined
        ? new Prisma.Decimal(data.unitPrice)
        : existing.unitPrice;
    const nextTotal = nextUnitPrice.mul(nextQty);

    return this.prisma.deliveryAdvice.update({
      where: { id },
      data: {
        ...data,
        unitPrice: nextUnitPrice,
        total: nextTotal,
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.deliveryAdvice.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Delivery advice not found.");
    }
    return this.prisma.deliveryAdvice.delete({ where: { id } });
  }
}
