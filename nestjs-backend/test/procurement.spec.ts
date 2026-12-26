import "reflect-metadata";
import { randomUUID } from "node:crypto";
import cookie from "@fastify/cookie";
import { Test } from "@nestjs/testing";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { WsAdapter } from "@nestjs/platform-ws";
import {
  ApprovalStatus,
  Department,
  FulfillmentStatus,
  PaymentStatus,
  PaymentType,
  Prisma,
  Role,
} from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { AuthService } from "../src/auth/auth.service.js";
import { PG_POOL } from "../src/database/database.module.js";
import { PrismaService } from "../src/database/prisma.service.js";

describe("Core Procurement Modules", () => {
  let app: NestFastifyApplication;
  let token: string;

  const managerId = randomUUID();
  const supplierId = randomUUID();
  const productId = randomUUID();
  const orderId = randomUUID();
  const paymentId = randomUUID();

  const mockOrder = {
    id: orderId,
    orderNumber: "PO-TEST-001",
    orderType: "MATERIALS",
    description: "50 bags of cement",
    approval: ApprovalStatus.PENDING,
    status: FulfillmentStatus.PLACED,
    requiredDate: new Date("2027-01-15T00:00:00.000Z"),
    deliveryAddress: "Site A, Colombo",
    deliveredDate: null,
    rejectionNote: null,
    isReceiptPrinted: false,
    managerId,
    supplierId,
    createdAt: new Date("2026-12-26T00:00:00.000Z"),
    updatedAt: new Date("2026-12-26T00:00:00.000Z"),
    manager: {
      id: managerId,
      name: "Procurement Officer",
      email: "proc@example.com",
      role: Role.PROCUREMENT,
    },
    supplier: {
      id: supplierId,
      name: "ABC Hardware",
      company: "ABC Group",
      email: "abc@vendor.com",
      mobile: "0771112223",
      address: "Colombo",
    },
    items: [
      {
        id: randomUUID(),
        orderId,
        productId,
        unitPriceSnapshot: new Prisma.Decimal("1250.00"),
        qtyRequested: 10,
        qtyAvailable: 10,
        qtyDelivered: 0,
        product: { id: productId, title: "Portland Cement 50kg" },
      },
    ],
  };

  const mockPrisma = {
    user: {
      findUnique: async () => ({
        id: managerId,
        email: "proc@example.com",
        role: Role.PROCUREMENT,
        department: Department.PROCUREMENT,
        supplierId: null,
        deletedAt: null,
      }),
    },
    product: {
      findMany: async () => [
        {
          id: productId,
          title: "Portland Cement 50kg",
          availableQty: 100,
          price: new Prisma.Decimal("1250.00"),
          deletedAt: null,
        },
      ],
      updateMany: async () => ({ count: 1 }),
    },
    order: {
      create: async () => mockOrder,
      findUnique: async () => mockOrder,
      count: async () => 1,
      groupBy: async () => [
        { status: FulfillmentStatus.PLACED, _count: { _all: 1 } },
      ],
      findMany: async () => [
        { createdAt: new Date("2026-12-26T00:00:00.000Z") },
      ],
    },
    auditLog: {
      create: async () => ({ id: randomUUID() }),
      findMany: async () => [
        {
          id: randomUUID(),
          action: "ORDER_CREATED",
          entityType: "Order",
          entityId: orderId,
          createdAt: new Date("2026-12-26T00:00:00.000Z"),
          actor: {
            id: managerId,
            name: "Procurement Officer",
            email: "proc@example.com",
            role: Role.PROCUREMENT,
          },
        },
      ],
    },
    payment: {
      findMany: async () => [
        {
          id: paymentId,
          paymentName: "=CMD('calc')",
          paymentType: PaymentType.BANK_TRANSFER,
          paymentAmount: new Prisma.Decimal("12500.00"),
          paymentStatus: PaymentStatus.PAID,
          manager: { email: "proc@example.com" },
          order: { orderNumber: "PO-TEST-001" },
          createdAt: new Date("2026-12-26T00:00:00.000Z"),
        },
      ],
      aggregate: async () => ({
        _sum: { paymentAmount: new Prisma.Decimal("12500.00") },
        _count: { _all: 1 },
      }),
    },
    $transaction: async (
      fnOrArray: ((tx: unknown) => Promise<unknown>) | Promise<unknown>[],
    ) => {
      if (typeof fnOrArray === "function") {
        return fnOrArray(mockPrisma);
      }
      return Promise.all(fnOrArray);
    },
    $disconnect: async () => undefined,
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PG_POOL)
      .useValue({
        query: async () => ({ rows: [] }),
        end: async () => undefined,
      })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.register(cookie);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    const authService = app.get(AuthService);
    token = (
      authService as unknown as {
        signAccessToken: (p: Record<string, unknown>) => string;
      }
    ).signAccessToken({
      sub: managerId,
      email: "proc@example.com",
      role: Role.PROCUREMENT,
      supplierId: null,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("POST /api/v1/uploads/presign returns presigned URL and object key", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/uploads/presign",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        fileName: "cement.png",
        contentType: "image/png",
        folder: "products",
      },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.uploadUrl).toContain("X-Amz-Signature");
    expect(body.data.imageKey).toMatch(/^products\/.*cement\.png$/);
  });

  it("creates order transactionally, fetches timeline, and exports PO PDF", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/orders",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        orderType: "MATERIALS",
        description: "50 bags of cement",
        requiredDate: "2027-01-15",
        supplierId,
        deliveryAddress: "Site A, Colombo",
        items: [{ productId, qtyRequested: 10 }],
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.orderNumber).toBe("PO-TEST-001");

    const timelineRes = await app.inject({
      method: "GET",
      url: `/api/v1/orders/${orderId}/timeline`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(timelineRes.statusCode).toBe(200);
    expect(timelineRes.json().data[0].action).toBe("ORDER_CREATED");

    const pdfRes = await app.inject({
      method: "GET",
      url: `/api/v1/orders/${orderId}/po-pdf`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.headers["content-type"]).toBe("application/pdf");
    expect(pdfRes.body.startsWith("%PDF-")).toBe(true);
  });

  it("GET /api/v1/payments/export.csv returns CSV attachment", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/payments/export.csv",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.body).toContain("paymentName,paymentType,paymentAmount");
    expect(res.body).toContain("'=CMD('calc')");
  });

  it("GET /api/v1/dashboard returns role-aware KPIs and time-series", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/dashboard",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.scope).toBe("PROCUREMENT");
    expect(body.data.kpis.totalOrders).toBe(1);
    expect(body.data.ordersTimeSeries[0].date).toBe("2026-12-26");
  });
});
