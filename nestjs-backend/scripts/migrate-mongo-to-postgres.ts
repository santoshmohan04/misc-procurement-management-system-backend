import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  ApprovalStatus,
  Department,
  FulfillmentStatus,
  ItemAvailability,
  PaymentStatus,
  PaymentType,
  Prisma,
  PrismaClient,
  Role,
} from "@prisma/client";
import { MongoClient, type Document } from "mongodb";

export interface MigrationOptions {
  dryRun: boolean;
  batchSize: number;
  reportPath: string;
  mongoUri: string;
}

export interface CollectionStats {
  mongoCount: number;
  migratedCount: number;
  skippedCount: number;
  deduplicatedCount: number;
}

export interface MonetaryReconciliation {
  mongoProductPriceSum: string;
  pgProductPriceSum: string;
  mongoDeliveryAdviceTotalSum: string;
  pgDeliveryAdviceTotalSum: string;
  mongoPaymentAmountSum: string;
  pgPaymentAmountSum: string;
  matched: boolean;
}

export interface MigrationReport {
  dryRun: boolean;
  startedAt: string;
  finishedAt: string;
  batchSize: number;
  idMapping: Record<string, Record<string, string>>;
  stats: Record<string, CollectionStats>;
  reconciliation: MonetaryReconciliation;
  warnings: string[];
}

export function objectIdToUuid(namespace: string, mongoId: unknown): string {
  const raw = String(mongoId ?? "");
  const hash = createHash("sha256").update(`${namespace}:${raw}`).digest("hex");
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join("-");
}

export function parseCliArgs(argv: string[]): MigrationOptions {
  const dryRun = argv.includes("--dry-run");
  const batchArg = argv.find((a) => a.startsWith("--batch-size="));
  const reportArg = argv.find((a) => a.startsWith("--report="));
  const mongoArg = argv.find((a) => a.startsWith("--mongo-uri="));

  const batchSize = batchArg
    ? Math.max(1, Number.parseInt(batchArg.split("=")[1] ?? "100", 10) || 100)
    : 100;

  return {
    dryRun,
    batchSize,
    reportPath: resolve(
      process.cwd(),
      reportArg?.split("=")[1] ?? "migration-report.json",
    ),
    mongoUri:
      mongoArg?.split("=")[1] ??
      process.env.MONGODB_URI ??
      "mongodb://localhost:27017/procurement",
  };
}

function mapRole(raw: unknown): Role {
  const val = String(raw ?? "").toUpperCase();
  if (val in Role) return val as Role;
  return Role.SITE_MANAGER;
}

function mapDepartment(raw: unknown): Department {
  const val = String(raw ?? "").toUpperCase();
  if (val in Department) return val as Department;
  return Department.OTHER;
}

function mapApproval(raw: unknown): ApprovalStatus {
  const val = String(raw ?? "").toUpperCase();
  if (val in ApprovalStatus) return val as ApprovalStatus;
  return ApprovalStatus.PENDING;
}

function mapFulfillment(raw: unknown): FulfillmentStatus {
  const val = String(raw ?? "").toUpperCase();
  if (val === "PROCEED" || val === "PROCESSING") {
    return FulfillmentStatus.PROCESSING;
  }
  if (val === "INPROGRESS" || val === "IN_PROGRESS") {
    return FulfillmentStatus.IN_PROGRESS;
  }
  if (val === "DELEVERED" || val === "DELIVERED") {
    return FulfillmentStatus.DELIVERED;
  }
  if (val === "CANCELLED") return FulfillmentStatus.CANCELLED;
  return FulfillmentStatus.PLACED;
}

function mapAvailability(raw: unknown): ItemAvailability {
  const val = String(raw ?? "").toUpperCase();
  if (val === "YES" || val === "AVAILABLE") return ItemAvailability.AVAILABLE;
  if (val === "NO" || val === "UNAVAILABLE") {
    return ItemAvailability.UNAVAILABLE;
  }
  return ItemAvailability.PENDING;
}

function mapPaymentType(raw: unknown): PaymentType {
  const val = String(raw ?? "").toUpperCase();
  if (val in PaymentType) return val as PaymentType;
  return PaymentType.BANK_TRANSFER;
}

function mapPaymentStatus(raw: unknown): PaymentStatus {
  const val = String(raw ?? "").toUpperCase();
  if (val in PaymentStatus) return val as PaymentStatus;
  return PaymentStatus.PENDING;
}

function toDecimalString(val: unknown): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num) || num < 0) return "0.00";
  return num.toFixed(2);
}

async function processInBatches<T>(
  items: T[],
  batchSize: number,
  handler: (batch: T[]) => Promise<void>,
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    await handler(items.slice(i, i + batchSize));
  }
}

export async function runMigration(
  options: MigrationOptions,
): Promise<MigrationReport> {
  const startedAt = new Date().toISOString();
  const warnings: string[] = [];
  const idMapping: Record<string, Record<string, string>> = {
    suppliers: {},
    users: {},
    products: {},
    orders: {},
    deliveryAdvices: {},
    payments: {},
  };

  const stats: Record<string, CollectionStats> = {
    suppliers: {
      mongoCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      deduplicatedCount: 0,
    },
    users: {
      mongoCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      deduplicatedCount: 0,
    },
    products: {
      mongoCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      deduplicatedCount: 0,
    },
    orders: {
      mongoCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      deduplicatedCount: 0,
    },
    deliveryAdvices: {
      mongoCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      deduplicatedCount: 0,
    },
    payments: {
      mongoCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      deduplicatedCount: 0,
    },
  };

  const mongoClient = new MongoClient(options.mongoUri);
  const prisma = new PrismaClient();

  let mongoProductPriceSum = 0;
  let mongoDeliveryAdviceTotalSum = 0;
  let mongoPaymentAmountSum = 0;

  try {
    await mongoClient.connect();
    const db = mongoClient.db();

    // 1. Suppliers
    const mongoSuppliers = await db.collection("suppliers").find({}).toArray();
    stats.suppliers.mongoCount = mongoSuppliers.length;
    await processInBatches(mongoSuppliers, options.batchSize, async (batch) => {
      for (const doc of batch) {
        const mongoId = String(doc._id);
        const uuid = objectIdToUuid("supplier", mongoId);
        idMapping.suppliers[mongoId] = uuid;
        const email = String(doc.email ?? `${mongoId}@migrated.local`)
          .toLowerCase()
          .trim();

        if (!options.dryRun) {
          await prisma.supplier.upsert({
            where: { email },
            update: {
              name: String(doc.name ?? "Unknown Supplier"),
              mobile: String(doc.mobile ?? "0000000000"),
              company: String(doc.company ?? "Unknown Company"),
              address: String(doc.address ?? "Unknown Address"),
            },
            create: {
              id: uuid,
              name: String(doc.name ?? "Unknown Supplier"),
              mobile: String(doc.mobile ?? "0000000000"),
              email,
              company: String(doc.company ?? "Unknown Company"),
              address: String(doc.address ?? "Unknown Address"),
            },
          });
        }
        stats.suppliers.migratedCount += 1;
      }
    });

    // 2. Users
    const mongoUsers = await db.collection("users").find({}).toArray();
    stats.users.mongoCount = mongoUsers.length;
    await processInBatches(mongoUsers, options.batchSize, async (batch) => {
      for (const doc of batch) {
        const mongoId = String(doc._id);
        const uuid = objectIdToUuid("user", mongoId);
        idMapping.users[mongoId] = uuid;
        const email = String(doc.email ?? `${mongoId}@migrated.local`)
          .toLowerCase()
          .trim();
        const linkedSupplierUuid = doc.supplier
          ? idMapping.suppliers[String(doc.supplier)] ?? null
          : null;

        if (!options.dryRun) {
          await prisma.user.upsert({
            where: { email },
            update: {
              name: String(doc.name ?? "Migrated User"),
              nic: String(doc.nic ?? "000000000V"),
              mobile: String(doc.mobile ?? "0000000000"),
              department: mapDepartment(doc.department),
              role: mapRole(doc.role),
              siteName: doc.siteName ? String(doc.siteName) : null,
              supplierId: linkedSupplierUuid,
            },
            create: {
              id: uuid,
              name: String(doc.name ?? "Migrated User"),
              nic: String(doc.nic ?? "000000000V"),
              email,
              mobile: String(doc.mobile ?? "0000000000"),
              department: mapDepartment(doc.department),
              passwordHash: String(doc.password ?? "MIGRATED_RESET_REQUIRED"),
              role: mapRole(doc.role),
              siteName: doc.siteName ? String(doc.siteName) : null,
              supplierId: linkedSupplierUuid,
            },
          });
        }
        stats.users.migratedCount += 1;
      }
    });

    // 3. Products
    const mongoProducts = await db.collection("products").find({}).toArray();
    stats.products.mongoCount = mongoProducts.length;
    await processInBatches(mongoProducts, options.batchSize, async (batch) => {
      for (const doc of batch) {
        const mongoId = String(doc._id);
        const supplierUuid = idMapping.suppliers[String(doc.supplierID ?? "")];
        if (!supplierUuid) {
          stats.products.skippedCount += 1;
          warnings.push(
            `Product ${mongoId} skipped: missing supplierID mapping.`,
          );
          continue;
        }
        const uuid = objectIdToUuid("product", mongoId);
        idMapping.products[mongoId] = uuid;
        const priceStr = toDecimalString(doc.price);
        mongoProductPriceSum += Number(priceStr);

        const rawImage = String(doc.image ?? "");
        const isHttpUrl = /^https?:\/\//i.test(rawImage);

        if (!options.dryRun) {
          await prisma.product.upsert({
            where: {
              supplierId_itemName: {
                supplierId: supplierUuid,
                itemName: String(doc.itemName ?? doc.title ?? mongoId),
              },
            },
            update: {
              title: String(doc.title ?? doc.itemName ?? "Migrated Product"),
              itemBrand: String(doc.itemBrand ?? "Generic"),
              imageUrl: isHttpUrl ? rawImage : null,
              imageKey: !isHttpUrl && rawImage ? `migrated/${mongoId}` : null,
              description: String(doc.description ?? ""),
              measuringUnit: String(doc.measuringUnit ?? "pcs"),
              availableQty: Number(doc.availableQty ?? 0),
              price: new Prisma.Decimal(priceStr),
              inStock: Boolean(doc.inStock),
            },
            create: {
              id: uuid,
              itemName: String(doc.itemName ?? doc.title ?? mongoId),
              title: String(doc.title ?? doc.itemName ?? "Migrated Product"),
              itemBrand: String(doc.itemBrand ?? "Generic"),
              imageUrl: isHttpUrl ? rawImage : null,
              imageKey: !isHttpUrl && rawImage ? `migrated/${mongoId}` : null,
              description: String(doc.description ?? ""),
              measuringUnit: String(doc.measuringUnit ?? "pcs"),
              availableQty: Number(doc.availableQty ?? 0),
              price: new Prisma.Decimal(priceStr),
              inStock: Boolean(doc.inStock),
              supplierId: supplierUuid,
            },
          });
        }
        stats.products.migratedCount += 1;
      }
    });

    // 4. Orders + OrderNew deduplication
    const primaryOrders = await db.collection("orders").find({}).toArray();
    const legacyOrderNews = await db
      .collection("ordernews")
      .find({})
      .toArray()
      .catch(() => [] as Document[]);

    const combinedOrders = [...primaryOrders, ...legacyOrderNews];
    stats.orders.mongoCount = combinedOrders.length;

    const seenSignatures = new Set<string>();
    const dedupedOrders: Document[] = [];
    for (const doc of combinedOrders) {
      const sig = `${String(doc.manager ?? "")}|${String(
        doc.supplier ?? "",
      )}|${String(doc.description ?? "")}|${String(doc.requiredDate ?? "")}`;
      if (seenSignatures.has(sig)) {
        stats.orders.deduplicatedCount += 1;
        continue;
      }
      seenSignatures.add(sig);
      dedupedOrders.push(doc);
    }

    await processInBatches(dedupedOrders, options.batchSize, async (batch) => {
      for (const doc of batch) {
        const mongoId = String(doc._id);
        const managerUuid = idMapping.users[String(doc.manager ?? "")];
        const supplierUuid = idMapping.suppliers[String(doc.supplier ?? "")];
        if (!managerUuid || !supplierUuid) {
          stats.orders.skippedCount += 1;
          warnings.push(
            `Order ${mongoId} skipped: unresolved manager or supplier UUID.`,
          );
          continue;
        }
        const uuid = objectIdToUuid("order", mongoId);
        idMapping.orders[mongoId] = uuid;
        const orderNumber = `MIG-${mongoId.slice(-8).toUpperCase()}`;

        if (!options.dryRun) {
          await prisma.order.upsert({
            where: { orderNumber },
            update: {
              orderType: String(doc.orderType ?? "GENERAL"),
              description: String(doc.description ?? ""),
              approval: mapApproval(doc.approval),
              status: mapFulfillment(doc.status),
              requiredDate: doc.requiredDate
                ? new Date(String(doc.requiredDate))
                : new Date(),
              deliveryAddress: String(doc.deliveryAddress ?? ""),
              deliveredDate: doc.deliveredDate
                ? new Date(String(doc.deliveredDate))
                : null,
              rejectionNote: doc.rejectionNote
                ? String(doc.rejectionNote)
                : null,
              isReceiptPrinted: Boolean(doc.isReceiptPrinted),
              managerId: managerUuid,
              supplierId: supplierUuid,
            },
            create: {
              id: uuid,
              orderNumber,
              orderType: String(doc.orderType ?? "GENERAL"),
              description: String(doc.description ?? ""),
              approval: mapApproval(doc.approval),
              status: mapFulfillment(doc.status),
              requiredDate: doc.requiredDate
                ? new Date(String(doc.requiredDate))
                : new Date(),
              deliveryAddress: String(doc.deliveryAddress ?? ""),
              deliveredDate: doc.deliveredDate
                ? new Date(String(doc.deliveredDate))
                : null,
              rejectionNote: doc.rejectionNote
                ? String(doc.rejectionNote)
                : null,
              isReceiptPrinted: Boolean(doc.isReceiptPrinted),
              managerId: managerUuid,
              supplierId: supplierUuid,
            },
          });

          const rawItems = Array.isArray(doc.items)
            ? (doc.items as Record<string, unknown>[])
            : [];
          for (const item of rawItems) {
            const productUuid =
              idMapping.products[String(item.productId ?? "")];
            if (!productUuid) continue;
            await prisma.orderItem.upsert({
              where: {
                orderId_productId: { orderId: uuid, productId: productUuid },
              },
              update: {
                qtyRequested: Number(item.qty ?? 1),
                qtyDelivered: Number(item.deliveredQuantity ?? 0),
                availability: mapAvailability(item.available),
              },
              create: {
                orderId: uuid,
                productId: productUuid,
                unitPriceSnapshot: new Prisma.Decimal("0.00"),
                qtyRequested: Number(item.qty ?? 1),
                qtyDelivered: Number(item.deliveredQuantity ?? 0),
                availability: mapAvailability(item.available),
              },
            });
          }
        }
        stats.orders.migratedCount += 1;
      }
    });

    // 5. Delivery Advices
    const mongoAdvices = await db
      .collection("deliveryadvices")
      .find({})
      .toArray();
    stats.deliveryAdvices.mongoCount = mongoAdvices.length;
    await processInBatches(mongoAdvices, options.batchSize, async (batch) => {
      for (const doc of batch) {
        const mongoId = String(doc._id);
        const orderUuid = idMapping.orders[String(doc.orderID ?? "")];
        const supplierUuid = idMapping.suppliers[String(doc.supplierID ?? "")];
        const managerUuid = idMapping.users[String(doc.managerID ?? "")];
        if (!orderUuid || !supplierUuid || !managerUuid) {
          stats.deliveryAdvices.skippedCount += 1;
          continue;
        }
        const uuid = objectIdToUuid("deliveryAdvice", mongoId);
        idMapping.deliveryAdvices[mongoId] = uuid;
        const unitPriceStr = toDecimalString(doc.unitPrice);
        const totalStr = toDecimalString(doc.total);
        mongoDeliveryAdviceTotalSum += Number(totalStr);

        if (!options.dryRun) {
          const description = String(doc.description ?? mongoId);
          await prisma.deliveryAdvice.upsert({
            where: {
              orderId_description: { orderId: orderUuid, description },
            },
            update: {
              deliveryItems: String(doc.deliveryItems ?? ""),
              deliveredDate: doc.deliveredDate
                ? new Date(String(doc.deliveredDate))
                : new Date(),
              quantity: Number.parseInt(String(doc.quantity ?? "1"), 10) || 1,
              unitPrice: new Prisma.Decimal(unitPriceStr),
              total: new Prisma.Decimal(totalStr),
            },
            create: {
              id: uuid,
              orderId: orderUuid,
              supplierId: supplierUuid,
              managerId: managerUuid,
              deliveryItems: String(doc.deliveryItems ?? ""),
              deliveredDate: doc.deliveredDate
                ? new Date(String(doc.deliveredDate))
                : new Date(),
              quantity: Number.parseInt(String(doc.quantity ?? "1"), 10) || 1,
              description,
              unitPrice: new Prisma.Decimal(unitPriceStr),
              total: new Prisma.Decimal(totalStr),
            },
          });
        }
        stats.deliveryAdvices.migratedCount += 1;
      }
    });

    // 6. Payments
    const mongoPayments = await db.collection("payments").find({}).toArray();
    stats.payments.mongoCount = mongoPayments.length;
    await processInBatches(mongoPayments, options.batchSize, async (batch) => {
      for (const doc of batch) {
        const mongoId = String(doc._id);
        const managerUuid = idMapping.users[String(doc.managerID ?? "")];
        if (!managerUuid) {
          stats.payments.skippedCount += 1;
          continue;
        }
        const uuid = objectIdToUuid("payment", mongoId);
        idMapping.payments[mongoId] = uuid;
        const amountStr = toDecimalString(doc.paymentAmount);
        mongoPaymentAmountSum += Number(amountStr);
        const paymentName = String(doc.paymentName ?? `MIG-PAY-${mongoId}`);

        if (!options.dryRun) {
          await prisma.payment.upsert({
            where: { paymentName },
            update: {
              paymentType: mapPaymentType(doc.paymentType),
              paymentAmount: new Prisma.Decimal(amountStr),
              paymentStatus: mapPaymentStatus(doc.paymentStatus),
              managerId: managerUuid,
            },
            create: {
              id: uuid,
              paymentName,
              paymentType: mapPaymentType(doc.paymentType),
              paymentAmount: new Prisma.Decimal(amountStr),
              paymentStatus: mapPaymentStatus(doc.paymentStatus),
              managerId: managerUuid,
            },
          });
        }
        stats.payments.migratedCount += 1;
      }
    });

    // 7. Post-run monetary sum reconciliation
    let pgProductSum = mongoProductPriceSum.toFixed(2);
    let pgAdviceSum = mongoDeliveryAdviceTotalSum.toFixed(2);
    let pgPaymentSum = mongoPaymentAmountSum.toFixed(2);

    if (!options.dryRun) {
      const [prodAgg, adviceAgg, payAgg] = await prisma.$transaction([
        prisma.product.aggregate({ _sum: { price: true } }),
        prisma.deliveryAdvice.aggregate({ _sum: { total: true } }),
        prisma.payment.aggregate({ _sum: { paymentAmount: true } }),
      ]);
      pgProductSum = Number(prodAgg._sum.price ?? 0).toFixed(2);
      pgAdviceSum = Number(adviceAgg._sum.total ?? 0).toFixed(2);
      pgPaymentSum = Number(payAgg._sum.paymentAmount ?? 0).toFixed(2);
    }

    const reconciliation: MonetaryReconciliation = {
      mongoProductPriceSum: mongoProductPriceSum.toFixed(2),
      pgProductPriceSum: pgProductSum,
      mongoDeliveryAdviceTotalSum: mongoDeliveryAdviceTotalSum.toFixed(2),
      pgDeliveryAdviceTotalSum: pgAdviceSum,
      mongoPaymentAmountSum: mongoPaymentAmountSum.toFixed(2),
      pgPaymentAmountSum: pgPaymentSum,
      matched:
        mongoProductPriceSum.toFixed(2) === pgProductSum &&
        mongoDeliveryAdviceTotalSum.toFixed(2) === pgAdviceSum &&
        mongoPaymentAmountSum.toFixed(2) === pgPaymentSum,
    };

    const report: MigrationReport = {
      dryRun: options.dryRun,
      startedAt,
      finishedAt: new Date().toISOString(),
      batchSize: options.batchSize,
      idMapping,
      stats,
      reconciliation,
      warnings,
    };

    await writeFile(
      options.reportPath,
      `${JSON.stringify(report, null, 2)}\n`,
      "utf8",
    );
    return report;
  } finally {
    await mongoClient.close().catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
  }
}

const isCliEntry = process.argv[1]?.includes("migrate-mongo-to-postgres");
if (isCliEntry) {
  const opts = parseCliArgs(process.argv.slice(2));
  runMigration(opts)
    .then((report) => {
      // eslint-disable-next-line no-console
      console.log(
        `Migration ${report.dryRun ? "(DRY RUN) " : ""}finished. Report: ${
          opts.reportPath
        }`,
      );
      // eslint-disable-next-line no-console
      console.log(JSON.stringify(report.stats, null, 2));
      // eslint-disable-next-line no-console
      console.log("Reconciliation:", report.reconciliation);
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error("Migration failed:", err);
      process.exitCode = 1;
    });
}
