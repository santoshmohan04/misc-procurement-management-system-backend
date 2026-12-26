import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ApprovalStatus,
  FulfillmentStatus,
  ItemAvailability,
  Prisma,
  Role,
} from "@prisma/client";
import PDFDocument from "pdfkit";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { assertSupplierOwnership } from "../auth/guards/supplier-ownership.guard.js";
import { PrismaService } from "../database/prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";

export interface OrderFilterQuery {
  page: number;
  limit: number;
  cursor?: string;
  search?: string;
  approval?: ApprovalStatus;
  status?: FulfillmentStatus;
  orderType?: string;
  supplierId?: string;
  managerId?: string;
  fromDate?: Date;
  toDate?: Date;
}

@Injectable()
export class OrdersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    data: {
      orderType: string;
      description: string;
      requiredDate: Date;
      supplierId: string;
      deliveryAddress: string;
      items: { productId: string; qtyRequested: number }[];
    },
    user: AuthenticatedUser,
    requestId?: string,
  ) {
    if (data.items.length === 0) {
      throw new BadRequestException("Order must contain at least one item.");
    }

    const orderNumber = `PO-${Date.now()
      .toString(36)
      .toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const productIds = data.items.map((item) => item.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, deletedAt: null },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));
      for (const item of data.items) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new BadRequestException(
            `Product ${item.productId} not found or deleted.`,
          );
        }
        const decremented = await tx.product.updateMany({
          where: {
            id: item.productId,
            deletedAt: null,
            availableQty: { gte: item.qtyRequested },
          },
          data: {
            availableQty: { decrement: item.qtyRequested },
          },
        });
        if (decremented.count === 0) {
          throw new BadRequestException(
            `Insufficient stock for product ${product.title}: requested ${item.qtyRequested}, available ${product.availableQty}.`,
          );
        }
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          orderType: data.orderType,
          description: data.description,
          requiredDate: data.requiredDate,
          deliveryAddress: data.deliveryAddress,
          managerId: user.sub,
          supplierId: data.supplierId,
          items: {
            create: data.items.map((item) => {
              const product = productMap.get(item.productId)!;
              return {
                productId: item.productId,
                unitPriceSnapshot: product.price,
                qtyRequested: item.qtyRequested,
              };
            }),
          },
        },
        include: {
          items: { include: { product: true } },
          manager: {
            select: { id: true, name: true, email: true, role: true },
          },
          supplier: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.sub,
          action: "ORDER_CREATED",
          entityType: "Order",
          entityId: order.id,
          requestId: requestId ?? null,
          metadata: {
            orderNumber: order.orderNumber,
            itemCount: order.items.length,
          },
        },
      });

      return order;
    });

    return created;
  }

  async findAll(query: OrderFilterQuery, user: AuthenticatedUser) {
    const effectiveSupplierId =
      user.role === Role.SUPPLIER
        ? user.supplierId ?? undefined
        : query.supplierId;

    const where: Prisma.OrderWhereInput = {
      ...(query.approval ? { approval: query.approval } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.orderType
        ? { orderType: { equals: query.orderType, mode: "insensitive" } }
        : {}),
      ...(effectiveSupplierId ? { supplierId: effectiveSupplierId } : {}),
      ...(query.managerId ? { managerId: query.managerId } : {}),
      ...(query.fromDate || query.toDate
        ? {
            createdAt: {
              ...(query.fromDate ? { gte: query.fromDate } : {}),
              ...(query.toDate ? { lte: query.toDate } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { orderNumber: { contains: query.search, mode: "insensitive" } },
              { orderType: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
              {
                deliveryAddress: {
                  contains: query.search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };

    const include = {
      manager: { select: { id: true, name: true, email: true, role: true } },
      supplier: {
        select: { id: true, name: true, company: true, email: true },
      },
      items: { include: { product: { select: { id: true, title: true } } } },
    } as const;

    if (query.cursor) {
      const items = await this.prisma.order.findMany({
        where,
        take: query.limit + 1,
        cursor: { id: query.cursor },
        skip: 1,
        include,
        orderBy: { createdAt: "desc" },
      });
      const hasMore = items.length > query.limit;
      const sliced = hasMore ? items.slice(0, query.limit) : items;
      const nextCursor = hasMore ? sliced[sliced.length - 1]?.id ?? null : null;
      return {
        items: sliced,
        limit: query.limit,
        nextCursor,
        hasMore,
      };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip,
        take: query.limit,
        include,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit),
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        manager: { select: { id: true, name: true, email: true, role: true } },
        supplier: true,
        items: { include: { product: true } },
      },
    });
    if (!order) {
      throw new NotFoundException("Order not found.");
    }
    assertSupplierOwnership(user, order.supplierId);
    return order;
  }

  async update(
    id: string,
    data: Partial<{
      approval: ApprovalStatus;
      status: FulfillmentStatus;
      rejectionNote: string;
      requiredDate: Date;
      deliveryAddress: string;
      deliveredDate: Date;
      isReceiptPrinted: boolean;
      items: {
        productId: string;
        qtyAvailable?: number;
        qtyDelivered?: number;
        availability?: ItemAvailability;
      }[];
    }>,
    user: AuthenticatedUser,
    requestId?: string,
  ) {
    const existing = await this.findOne(id, user);
    this.assertValidTransition(existing, data);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (data.items) {
        for (const item of data.items) {
          await tx.orderItem.updateMany({
            where: { orderId: id, productId: item.productId },
            data: {
              ...(item.qtyAvailable !== undefined
                ? { qtyAvailable: item.qtyAvailable }
                : {}),
              ...(item.qtyDelivered !== undefined
                ? { qtyDelivered: item.qtyDelivered }
                : {}),
              ...(item.availability !== undefined
                ? { availability: item.availability }
                : {}),
            },
          });
        }
      }

      const order = await tx.order.update({
        where: { id },
        data: {
          ...(data.approval !== undefined ? { approval: data.approval } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.rejectionNote !== undefined
            ? { rejectionNote: data.rejectionNote }
            : {}),
          ...(data.requiredDate !== undefined
            ? { requiredDate: data.requiredDate }
            : {}),
          ...(data.deliveryAddress !== undefined
            ? { deliveryAddress: data.deliveryAddress }
            : {}),
          ...(data.deliveredDate !== undefined
            ? { deliveredDate: data.deliveredDate }
            : {}),
          ...(data.isReceiptPrinted !== undefined
            ? { isReceiptPrinted: data.isReceiptPrinted }
            : {}),
        },
        include: {
          manager: { select: { id: true, name: true, email: true } },
          supplier: { select: { id: true, name: true, email: true } },
          items: { include: { product: true } },
        },
      });

      const action =
        data.approval && data.approval !== existing.approval
          ? `ORDER_${data.approval}`
          : data.status && data.status !== existing.status
          ? `ORDER_STATUS_${data.status}`
          : "ORDER_UPDATED";

      await tx.auditLog.create({
        data: {
          actorId: user.sub,
          action,
          entityType: "Order",
          entityId: id,
          requestId: requestId ?? null,
          metadata: {
            previousApproval: existing.approval,
            nextApproval: order.approval,
            previousStatus: existing.status,
            nextStatus: order.status,
          },
        },
      });

      return order;
    });

    if (data.approval && data.approval !== existing.approval) {
      await this.notifications.emit("order.approval", {
        entityId: updated.id,
        title: `Order ${updated.orderNumber} ${updated.approval}`,
        message: `Order ${updated.orderNumber} approval changed to ${updated.approval}.`,
        recipientUserIds: [updated.managerId],
        recipientSupplierId: updated.supplierId,
        emails: [updated.manager.email, updated.supplier.email].filter(Boolean),
      });
    }

    if (data.status && data.status !== existing.status) {
      await this.notifications.emit("order.dispatch", {
        entityId: updated.id,
        title: `Order ${updated.orderNumber} ${updated.status}`,
        message: `Order ${updated.orderNumber} fulfillment status is now ${updated.status}.`,
        recipientUserIds: [updated.managerId],
        recipientSupplierId: updated.supplierId,
      });
    }

    return updated;
  }

  async bulkUpdate(
    ids: string[],
    update: Partial<{
      approval: ApprovalStatus;
      status: FulfillmentStatus;
      rejectionNote: string;
      isReceiptPrinted: boolean;
    }>,
    user: AuthenticatedUser,
    requestId?: string,
  ) {
    if (ids.length === 0) {
      throw new BadRequestException("ids array must not be empty.");
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const existingOrders = await tx.order.findMany({
        where: { id: { in: ids } },
        select: { id: true, status: true, approval: true },
      });

      if (existingOrders.length === 0) {
        throw new NotFoundException(
          "No matching orders found for bulk update.",
        );
      }

      for (const order of existingOrders) {
        this.assertValidTransition(order, update);
      }

      const updated = await tx.order.updateMany({
        where: { id: { in: existingOrders.map((o) => o.id) } },
        data: update,
      });

      await tx.auditLog.createMany({
        data: existingOrders.map((order) => ({
          actorId: user.sub,
          action: "ORDER_BULK_UPDATED",
          entityType: "Order",
          entityId: order.id,
          requestId: requestId ?? null,
          metadata: update,
        })),
      });

      return updated;
    });

    if (update.approval) {
      await this.notifications.emit("order.approval", {
        entityId: ids[0],
        title: `Bulk Order Approval: ${update.approval}`,
        message: `${result.count} order(s) updated to ${update.approval}.`,
        metadata: { ids, approval: update.approval },
      });
    }

    return { updatedCount: result.count };
  }

  private assertValidTransition(
    existing: { status: FulfillmentStatus; approval: ApprovalStatus },
    next: { status?: FulfillmentStatus; approval?: ApprovalStatus },
  ): void {
    if (
      next.status &&
      existing.status === FulfillmentStatus.CANCELLED &&
      next.status !== FulfillmentStatus.CANCELLED
    ) {
      throw new BadRequestException(
        "Cannot transition a CANCELLED order to another fulfillment status.",
      );
    }

    if (
      next.status &&
      existing.status === FulfillmentStatus.DELIVERED &&
      next.status === FulfillmentStatus.PLACED
    ) {
      throw new BadRequestException(
        "Cannot revert a DELIVERED order back to PLACED.",
      );
    }
  }

  async remove(id: string, user: AuthenticatedUser, requestId?: string) {
    await this.findOne(id, user);
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.order.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId: user.sub,
          action: "ORDER_DELETED",
          entityType: "Order",
          entityId: id,
          requestId: requestId ?? null,
          metadata: { orderNumber: deleted.orderNumber },
        },
      });
      return deleted;
    });
  }

  async getTimeline(id: string, user: AuthenticatedUser) {
    await this.findOne(id, user);
    return this.prisma.auditLog.findMany({
      where: { entityType: "Order", entityId: id },
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async generatePurchaseOrderPdf(
    id: string,
    user: AuthenticatedUser,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const order = await this.findOne(id, user);

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48 });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      doc.fontSize(20).text("PURCHASE ORDER", { align: "left" });
      doc.moveDown(0.5);
      doc.fontSize(11).text(`Order Number: ${order.orderNumber}`);
      doc.text(`Order Type: ${order.orderType}`);
      doc.text(`Approval: ${order.approval} | Status: ${order.status}`);
      doc.text(
        `Required Date: ${order.requiredDate.toISOString().slice(0, 10)}`,
      );
      doc.text(`Delivery Address: ${order.deliveryAddress}`);
      doc.moveDown();

      doc.fontSize(12).text("Supplier", { underline: true });
      doc
        .fontSize(10)
        .text(`${order.supplier.company} (${order.supplier.name})`);
      doc.text(`${order.supplier.email} | ${order.supplier.mobile}`);
      doc.moveDown();

      doc.fontSize(12).text("Line Items", { underline: true });
      doc.moveDown(0.3);

      let grandTotal = 0;
      for (const item of order.items) {
        const unitPrice = Number(item.unitPriceSnapshot);
        const lineTotal = unitPrice * item.qtyRequested;
        grandTotal += lineTotal;
        doc
          .fontSize(10)
          .text(
            `- ${item.product.title} | Qty: ${
              item.qtyRequested
            } | Unit: ${unitPrice.toFixed(2)} | Line Total: ${lineTotal.toFixed(
              2,
            )}`,
          );
      }

      doc.moveDown();
      doc
        .fontSize(12)
        .text(`Total: ${grandTotal.toFixed(2)}`, { align: "right" });
      doc.end();
    });

    return {
      buffer,
      filename: `PO-${order.orderNumber}.pdf`,
    };
  }
}
