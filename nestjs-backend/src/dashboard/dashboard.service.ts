import { Inject, Injectable } from "@nestjs/common";
import { ApprovalStatus, PaymentStatus, Prisma, Role } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class DashboardService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getStats(user: AuthenticatedUser) {
    const orderWhere: Prisma.OrderWhereInput =
      user.role === Role.SUPPLIER && user.supplierId
        ? { supplierId: user.supplierId }
        : user.role === Role.SITE_MANAGER
        ? { managerId: user.sub }
        : {};

    const paymentWhere: Prisma.PaymentWhereInput =
      user.role === Role.SUPPLIER
        ? { id: "00000000-0000-0000-0000-000000000000" }
        : user.role === Role.SITE_MANAGER
        ? { managerId: user.sub }
        : {};

    const [
      totalOrders,
      pendingOrders,
      approvedOrders,
      deliveryStats,
      paymentAgg,
      paidPaymentAgg,
      recentOrders,
    ] = await this.prisma.$transaction([
      this.prisma.order.count({ where: orderWhere }),
      this.prisma.order.count({
        where: { ...orderWhere, approval: ApprovalStatus.PENDING },
      }),
      this.prisma.order.count({
        where: { ...orderWhere, approval: ApprovalStatus.APPROVED },
      }),
      this.prisma.order.groupBy({
        by: ["status"],
        where: orderWhere,
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
      this.prisma.payment.aggregate({
        where: paymentWhere,
        _sum: { paymentAmount: true },
        _count: { _all: true },
      }),
      this.prisma.payment.aggregate({
        where: { ...paymentWhere, paymentStatus: PaymentStatus.PAID },
        _sum: { paymentAmount: true },
      }),
      this.prisma.order.findMany({
        where: orderWhere,
        select: { createdAt: true },
        orderBy: { createdAt: "asc" },
        take: 500,
      }),
    ]);

    const ordersByDay = new Map<string, number>();
    for (const row of recentOrders) {
      const day = row.createdAt.toISOString().slice(0, 10);
      ordersByDay.set(day, (ordersByDay.get(day) ?? 0) + 1);
    }

    return {
      scope: user.role,
      kpis: {
        totalOrders,
        pendingOrders,
        approvedOrders,
        totalPaymentsCount: paymentAgg._count._all,
        totalPaymentsAmount: (paymentAgg._sum.paymentAmount ?? 0).toString(),
        paidPaymentsAmount: (paidPaymentAgg._sum.paymentAmount ?? 0).toString(),
      },
      deliveryStats: deliveryStats.map((entry) => ({
        status: entry.status,
        count:
          typeof entry._count === "object" && entry._count
            ? entry._count._all ?? 0
            : 0,
      })),
      ordersTimeSeries: Array.from(ordersByDay.entries()).map(
        ([date, count]) => ({ date, count }),
      ),
    };
  }
}
