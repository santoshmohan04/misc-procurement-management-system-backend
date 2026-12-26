import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { PaymentStatus, PaymentType, Prisma } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { PrismaService } from "../database/prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    data: {
      paymentName: string;
      paymentType: PaymentType;
      paymentAmount: number | string;
      paymentStatus?: PaymentStatus;
      orderId?: string;
    },
    user: AuthenticatedUser,
    requestId?: string,
  ) {
    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          paymentName: data.paymentName,
          paymentType: data.paymentType,
          paymentAmount: new Prisma.Decimal(data.paymentAmount),
          paymentStatus: data.paymentStatus ?? PaymentStatus.PENDING,
          managerId: user.sub,
          orderId: data.orderId ?? null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.sub,
          action: "PAYMENT_CREATED",
          entityType: "Payment",
          entityId: created.id,
          requestId: requestId ?? null,
          metadata: {
            paymentName: created.paymentName,
            paymentAmount: created.paymentAmount.toString(),
            paymentStatus: created.paymentStatus,
          },
        },
      });

      return created;
    });

    await this.notifications.emit("payment.status", {
      entityId: payment.id,
      title: `Payment ${payment.paymentName}: ${payment.paymentStatus}`,
      message: `Payment of ${payment.paymentAmount.toString()} is ${
        payment.paymentStatus
      }.`,
      recipientUserIds: [user.sub],
    });

    return payment;
  }

  async findAll(query: {
    page: number;
    limit: number;
    managerId?: string;
    paymentStatus?: PaymentStatus;
  }) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.PaymentWhereInput = {
      ...(query.managerId ? { managerId: query.managerId } : {}),
      ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        skip,
        take: query.limit,
        include: {
          manager: { select: { id: true, name: true, email: true } },
          order: { select: { id: true, orderNumber: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit),
    };
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        manager: { select: { id: true, name: true, email: true } },
        order: { select: { id: true, orderNumber: true } },
      },
    });
    if (!payment) {
      throw new NotFoundException("Payment not found.");
    }
    return payment;
  }

  async update(
    id: string,
    data: Partial<{
      paymentName: string;
      paymentType: PaymentType;
      paymentAmount: number | string;
      paymentStatus: PaymentStatus;
    }>,
    user: AuthenticatedUser,
    requestId?: string,
  ) {
    const existing = await this.findOne(id);
    const updated = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id },
        data: {
          ...data,
          ...(data.paymentAmount !== undefined
            ? { paymentAmount: new Prisma.Decimal(data.paymentAmount) }
            : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.sub,
          action: "PAYMENT_UPDATED",
          entityType: "Payment",
          entityId: id,
          requestId: requestId ?? null,
          metadata: {
            previousStatus: existing.paymentStatus,
            nextStatus: payment.paymentStatus,
          },
        },
      });

      return payment;
    });

    if (data.paymentStatus && data.paymentStatus !== existing.paymentStatus) {
      await this.notifications.emit("payment.status", {
        entityId: updated.id,
        title: `Payment ${updated.paymentName}: ${updated.paymentStatus}`,
        message: `Payment status updated to ${updated.paymentStatus}.`,
        recipientUserIds: [updated.managerId],
      });
    }

    return updated;
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.payment.delete({ where: { id } });
  }

  async exportCsv(): Promise<string> {
    const rows = await this.prisma.payment.findMany({
      include: {
        manager: { select: { email: true } },
        order: { select: { orderNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const header = [
      "id",
      "paymentName",
      "paymentType",
      "paymentAmount",
      "paymentStatus",
      "managerEmail",
      "orderNumber",
      "createdAt",
    ].join(",");

    const lines = rows.map((row) =>
      [
        row.id,
        this.csvEscape(row.paymentName),
        row.paymentType,
        row.paymentAmount.toString(),
        row.paymentStatus,
        this.csvEscape(row.manager.email),
        this.csvEscape(row.order?.orderNumber ?? ""),
        row.createdAt.toISOString(),
      ].join(","),
    );

    return `${[header, ...lines].join("\n")}\n`;
  }

  private csvEscape(value: string): string {
    const formulaPrefix = /^[=+\-@\t\r]/;
    const sanitized = formulaPrefix.test(value) ? `'${value}` : value;
    if (
      sanitized.includes(",") ||
      sanitized.includes('"') ||
      sanitized.includes("\n") ||
      sanitized.includes("\r")
    ) {
      return `"${sanitized.replaceAll('"', '""')}"`;
    }
    return sanitized;
  }
}
