import { randomBytes, scryptSync } from "node:crypto";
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

const prisma = new PrismaClient();

const ROLES: readonly Role[] = [
  Role.SITE_MANAGER,
  Role.SENIOR,
  Role.PROCUREMENT,
  Role.SUPPLIER,
];
const MANAGER_ROLES: readonly Role[] = [
  Role.SITE_MANAGER,
  Role.SENIOR,
  Role.PROCUREMENT,
];
const USERS_PER_ROLE = 30;
const FEATURE_RECORDS = 30;

function hashPassword(plainText: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plainText, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function roleToDepartment(role: Role): Department {
  switch (role) {
    case Role.PROCUREMENT:
      return Department.PROCUREMENT;
    case Role.SENIOR:
      return Department.MANAGEMENT;
    case Role.SITE_MANAGER:
      return Department.ONSITE;
    case Role.SUPPLIER:
    default:
      return Department.OTHER;
  }
}

function offsetDate(daysFromNow: number): Date {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
}

async function seedSuppliers() {
  const suppliers = [];
  for (let i = 1; i <= FEATURE_RECORDS; i += 1) {
    const email = `uiseed.supplier.${i}@vendor.com`;
    const supplier = await prisma.supplier.upsert({
      where: { email },
      update: {
        name: `UI Supplier ${i}`,
        mobile: `07${String(20000000 + i).slice(-8)}`,
        company: `UI Vendor Group ${((i - 1) % 8) + 1}`,
        address: `No ${i}, Main Street, Colombo`,
        deletedAt: null,
      },
      create: {
        name: `UI Supplier ${i}`,
        mobile: `07${String(20000000 + i).slice(-8)}`,
        email,
        company: `UI Vendor Group ${((i - 1) % 8) + 1}`,
        address: `No ${i}, Main Street, Colombo`,
      },
    });
    suppliers.push(supplier);
  }
  return suppliers;
}

async function seedUsers(suppliers: { id: string }[]) {
  const seedPassword = process.env.UI_SEED_PASSWORD || "Password@123";
  const passwordHash = hashPassword(seedPassword);

  const usersByRole = new Map<Role, { id: string; role: Role }[]>();
  for (const role of ROLES) {
    const list: { id: string; role: Role }[] = [];
    for (let i = 1; i <= USERS_PER_ROLE; i += 1) {
      const email = `uiseed.${role.toLowerCase()}.${i}@example.com`;
      const linkedSupplierId =
        role === Role.SUPPLIER
          ? suppliers[(i - 1) % suppliers.length].id
          : null;

      const user = await prisma.user.upsert({
        where: { email },
        update: {
          name: `UI ${role} ${i}`,
          nic: `${role.substring(0, 2)}${String(i).padStart(7, "0")}`,
          mobile: `07${String(10000000 + i).slice(-8)}`,
          department: roleToDepartment(role),
          role,
          siteName:
            role === Role.SITE_MANAGER ? `Site ${((i - 1) % 6) + 1}` : null,
          supplierId: linkedSupplierId,
          deletedAt: null,
        },
        create: {
          name: `UI ${role} ${i}`,
          nic: `${role.substring(0, 2)}${String(i).padStart(7, "0")}`,
          email,
          mobile: `07${String(10000000 + i).slice(-8)}`,
          department: roleToDepartment(role),
          role,
          siteName:
            role === Role.SITE_MANAGER ? `Site ${((i - 1) % 6) + 1}` : null,
          supplierId: linkedSupplierId,
          passwordHash,
        },
      });
      list.push({ id: user.id, role: user.role });
    }
    usersByRole.set(role, list);
  }
  return usersByRole;
}

async function seedProducts(suppliers: { id: string }[]) {
  const units = ["kg", "pcs", "liters", "boxes"] as const;
  const products = [];

  for (let i = 1; i <= FEATURE_RECORDS; i += 1) {
    const supplier = suppliers[(i - 1) % suppliers.length];
    const availableQty = 20 + (i % 50);
    const price = new Prisma.Decimal((100 + i * 10).toFixed(2));
    const itemName = `UI Item ${i}`;

    const product = await prisma.product.upsert({
      where: {
        supplierId_itemName: {
          supplierId: supplier.id,
          itemName,
        },
      },
      update: {
        title: `UI Product ${i}`,
        itemBrand: `Brand ${(i % 9) + 1}`,
        imageUrl: "https://placehold.co/300x200",
        imageKey: `seed/products/ui-item-${i}.png`,
        availableQty,
        description: `UI seeded product ${i} for testing list and details views.`,
        measuringUnit: units[(i - 1) % units.length],
        price,
        inStock: availableQty > 0,
        deletedAt: null,
      },
      create: {
        itemName,
        title: `UI Product ${i}`,
        itemBrand: `Brand ${(i % 9) + 1}`,
        imageUrl: "https://placehold.co/300x200",
        imageKey: `seed/products/ui-item-${i}.png`,
        availableQty,
        description: `UI seeded product ${i} for testing list and details views.`,
        measuringUnit: units[(i - 1) % units.length],
        price,
        inStock: availableQty > 0,
        supplierId: supplier.id,
      },
    });
    products.push(product);
  }

  return products;
}

async function seedOrdersAndRelations(
  usersByRole: Map<Role, { id: string; role: Role }[]>,
  suppliers: { id: string }[],
  products: { id: string; price: Prisma.Decimal }[],
) {
  const approvals: readonly ApprovalStatus[] = [
    ApprovalStatus.PENDING,
    ApprovalStatus.APPROVED,
    ApprovalStatus.REJECTED,
  ];
  const statuses: readonly FulfillmentStatus[] = [
    FulfillmentStatus.PLACED,
    FulfillmentStatus.PROCESSING,
    FulfillmentStatus.DELIVERED,
  ];
  const paymentTypes: readonly PaymentType[] = [
    PaymentType.BANK_TRANSFER,
    PaymentType.CARD,
    PaymentType.CASH,
  ];
  const paymentStatuses: readonly PaymentStatus[] = [
    PaymentStatus.PENDING,
    PaymentStatus.PAID,
    PaymentStatus.FAILED,
  ];

  let orderCount = 0;
  let adviceCount = 0;
  let paymentCount = 0;

  for (const role of MANAGER_ROLES) {
    const managers = usersByRole.get(role) ?? [];
    for (let i = 0; i < FEATURE_RECORDS; i += 1) {
      const manager = managers[i % managers.length];
      const supplier = suppliers[i % suppliers.length];
      const product = products[i % products.length];

      const orderNumber = `UI-ORD-${role.substring(0, 3)}-${String(
        i + 1,
      ).padStart(3, "0")}`;
      const qtyRequested = 3 + (i % 10);
      const qtyDelivered =
        i % 4 === 0 ? qtyRequested : Math.max(0, qtyRequested - 1);
      const availability =
        i % 3 === 0 ? ItemAvailability.PENDING : ItemAvailability.AVAILABLE;
      const approval = approvals[i % approvals.length];
      const status = statuses[i % statuses.length];

      const order = await prisma.order.upsert({
        where: { orderNumber },
        update: {
          orderType: i % 2 === 0 ? "MATERIALS" : "TOOLS",
          description: `UI Order ${role} ${i + 1}`,
          approval,
          status,
          requiredDate: offsetDate(2 + (i % 18)),
          deliveryAddress: `Warehouse ${(i % 5) + 1}`,
          deliveredDate: offsetDate(-8 + (i % 13)),
          rejectionNote:
            approval === ApprovalStatus.REJECTED
              ? "Rejected in UI seed sample"
              : null,
          isReceiptPrinted: i % 2 === 0,
          managerId: manager.id,
          supplierId: supplier.id,
        },
        create: {
          orderNumber,
          orderType: i % 2 === 0 ? "MATERIALS" : "TOOLS",
          description: `UI Order ${role} ${i + 1}`,
          approval,
          status,
          requiredDate: offsetDate(2 + (i % 18)),
          deliveryAddress: `Warehouse ${(i % 5) + 1}`,
          deliveredDate: offsetDate(-8 + (i % 13)),
          rejectionNote:
            approval === ApprovalStatus.REJECTED
              ? "Rejected in UI seed sample"
              : null,
          isReceiptPrinted: i % 2 === 0,
          managerId: manager.id,
          supplierId: supplier.id,
        },
      });
      orderCount += 1;

      await prisma.orderItem.upsert({
        where: {
          orderId_productId: {
            orderId: order.id,
            productId: product.id,
          },
        },
        update: {
          unitPriceSnapshot: product.price,
          qtyRequested,
          qtyAvailable:
            availability === ItemAvailability.AVAILABLE ? qtyRequested : 0,
          qtyDelivered,
          availability,
        },
        create: {
          orderId: order.id,
          productId: product.id,
          unitPriceSnapshot: product.price,
          qtyRequested,
          qtyAvailable:
            availability === ItemAvailability.AVAILABLE ? qtyRequested : 0,
          qtyDelivered,
          availability,
        },
      });

      const unitPriceNum = 100 + i * 11;
      const adviceQty = 2 + (i % 9);
      const unitPrice = new Prisma.Decimal(unitPriceNum.toFixed(2));
      const total = new Prisma.Decimal((unitPriceNum * adviceQty).toFixed(2));
      const adviceDescription = `UI Delivery Advice ${role} ${i + 1}`;

      await prisma.deliveryAdvice.upsert({
        where: {
          orderId_description: {
            orderId: order.id,
            description: adviceDescription,
          },
        },
        update: {
          supplierId: supplier.id,
          managerId: manager.id,
          deliveryItems: `UI Delivery Item ${i + 1}`,
          deliveredDate: new Date(),
          quantity: adviceQty,
          unitPrice,
          total,
        },
        create: {
          orderId: order.id,
          supplierId: supplier.id,
          managerId: manager.id,
          deliveryItems: `UI Delivery Item ${i + 1}`,
          deliveredDate: new Date(),
          quantity: adviceQty,
          description: adviceDescription,
          unitPrice,
          total,
        },
      });
      adviceCount += 1;

      const paymentName = `UI Payment ${role} ${i + 1}`;
      const paymentAmount = new Prisma.Decimal((7500 + i * 215).toFixed(2));

      await prisma.payment.upsert({
        where: { paymentName },
        update: {
          paymentType: paymentTypes[i % paymentTypes.length],
          paymentAmount,
          paymentStatus: paymentStatuses[i % paymentStatuses.length],
          managerId: manager.id,
          orderId: order.id,
        },
        create: {
          paymentName,
          paymentType: paymentTypes[i % paymentTypes.length],
          paymentAmount,
          paymentStatus: paymentStatuses[i % paymentStatuses.length],
          managerId: manager.id,
          orderId: order.id,
        },
      });
      paymentCount += 1;
    }
  }

  return { orderCount, adviceCount, paymentCount };
}

async function main(): Promise<void> {
  const suppliers = await seedSuppliers();
  const usersByRole = await seedUsers(suppliers);
  const products = await seedProducts(suppliers);
  const { orderCount, adviceCount, paymentCount } =
    await seedOrdersAndRelations(usersByRole, suppliers, products);

  const totalUsers = Array.from(usersByRole.values()).reduce(
    (sum, list) => sum + list.length,
    0,
  );

  // eslint-disable-next-line no-console
  console.log("Prisma UI seed completed idempotently:", {
    users: totalUsers,
    suppliers: suppliers.length,
    products: products.length,
    orders: orderCount,
    deliveryAdvices: adviceCount,
    payments: paymentCount,
  });
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error("Prisma seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
