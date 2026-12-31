/* eslint-disable no-console */
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcrypt";

import { User } from "../models/user.model.js";
import { Supplier } from "../models/supplier.model.js";
import { Product } from "../models/Product.model.js";
import { Order } from "../models/order.model.js";
import { DeliveryAdvice } from "../models/deliveryAdvice.model.js";
import { Payment } from "../models/payment.model.js";
import { Bill } from "../models/bill.model.js";
import { Term } from "../models/terms.model.js";

const ROLES = ["SITE_MANAGER", "SENIOR", "PROCUREMENT", "SUPPLIER"];
const MANAGER_ROLES = ROLES.slice(0, 3);
const DEPARTMENTS = {
  SITE_MANAGER: "MANAGEMENT",
  SENIOR: "MANAGEMENT",
  PROCUREMENT: "PROCUREMENT",
  SUPPLIER: "OTHER",
};
const FEATURE_RECORDS = 30;
const MIN_RECORDS = 25;
const ORDER_TYPES = ["MATERIALS", "TOOLS"];
const APPROVALS = ["PENDING", "APPROVED", "REJECTED"];
const ORDER_STATUSES = ["PLACED", "PROCEED", "INPROGRESS", "DELEVERED"];
const AVAILABILITY = ["PENDING", "No", "YES"];
const PAYMENT_TYPES = ["BANK_TRANSFER", "CARD", "CASH"];
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED"];
const UNITS = ["kg", "pcs", "liters", "boxes"];
const GROUPS = {
  supplier: 1,
  product: 2,
  order: 3,
  advice: 4,
  payment: 5,
  bill: 6,
  term: 7,
  user: 8,
};

const sequence = (length = FEATURE_RECORDS) =>
  Array.from({ length }, (_, index) => index);

const seedId = (group, index) =>
  new mongoose.Types.ObjectId(
    `${String(GROUPS[group]).padStart(2, "0")}${index
      .toString(16)
      .padStart(22, "0")}`,
  );

const idString = (id) => String(id);

const dateFrom = (days) => {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
};

const buildSuppliers = () =>
  sequence().map((index) => {
    const i = index + 1;
    return {
      _id: seedId("supplier", i),
      name: `UI Supplier ${i}`,
      mobile: `07${String(20000000 + i).slice(-8)}`,
      email: `uiseed.supplier.${i}@vendor.com`,
      company: `UI Vendor Group ${(index % 8) + 1}`,
      address: `No ${i}, Main Street, Colombo`,
    };
  });

const buildUsers = (suppliers, password) =>
  ROLES.flatMap((role, roleIndex) =>
    sequence().map((index) => {
      const i = index + 1;
      return {
        _id: seedId("user", roleIndex * FEATURE_RECORDS + i),
        name: `UI ${role} ${i}`,
        nic: `${role.substring(0, 2)}${String(i).padStart(8, "0")}`,
        email: `uiseed.${role.toLowerCase()}.${i}@example.com`,
        mobile: `07${String(10000000 + roleIndex * FEATURE_RECORDS + i).slice(
          -8,
        )}`,
        department: DEPARTMENTS[role],
        role,
        siteName: role === "SITE_MANAGER" ? `Site ${(index % 6) + 1}` : "",
        supplier: role === "SUPPLIER" ? idString(suppliers[index]._id) : "",
        password,
        refreshToken: "",
      };
    }),
  );

const buildProducts = (suppliers) =>
  suppliers.flatMap((supplier, supplierIndex) =>
    sequence().map((index) => {
      const i = supplierIndex * FEATURE_RECORDS + index + 1;
      const qty = index % 5 === 0 ? 0 : 20 + (i % 50);
      return {
        _id: seedId("product", i),
        itemName: `UI Item ${i}`,
        title: `UI Product ${i}`,
        itemBrand: `Brand ${(index % 9) + 1}`,
        image: "https://placehold.co/300x200",
        availableQty: qty,
        description: `UI seeded product ${i} for testing list and details views.`,
        measuringUnit: UNITS[index % UNITS.length],
        price: 100 + i * 10,
        inStock: qty > 0,
        supplierID: idString(supplier._id),
      };
    }),
  );

const buildOrders = (users, suppliers, products) => {
  const bySupplier = new Map(
    suppliers.map((supplier) => [
      idString(supplier._id),
      products.filter(
        (product) => product.supplierID === idString(supplier._id),
      ),
    ]),
  );

  return MANAGER_ROLES.flatMap((role, roleIndex) => {
    const managers = users.filter((user) => user.role === role);
    return managers.flatMap((manager, managerIndex) => {
      const supplier = suppliers[managerIndex];
      const supplierProducts = bySupplier.get(idString(supplier._id));

      return sequence().map((index) => {
        const i =
          roleIndex * FEATURE_RECORDS * FEATURE_RECORDS +
          managerIndex * FEATURE_RECORDS +
          index +
          1;
        const product = supplierProducts[index];
        const qty = 3 + (index % 10);
        let status =
          ORDER_STATUSES[Math.floor(index / 6) % ORDER_STATUSES.length];
        if (!product.inStock && status === "DELEVERED") status = "PLACED";
        const approval = APPROVALS[Math.floor(index / 2) % APPROVALS.length];
        let available = AVAILABILITY[index % AVAILABILITY.length];
        if (!product.inStock) available = "No";
        else if (status === "DELEVERED") available = "YES";
        let deliveredQuantity = 0;
        if (status === "DELEVERED") deliveredQuantity = qty;
        else if (status === "INPROGRESS" && available === "YES") {
          deliveredQuantity = qty - 1;
        }

        return {
          _id: seedId("order", i),
          orderType: ORDER_TYPES[index % ORDER_TYPES.length],
          description: `UI Order ${role} ${managerIndex + 1} ${index + 1}`,
          items: [
            {
              productId: product._id,
              qty,
              available,
              deliveredQuantity,
            },
          ],
          approval,
          status,
          requiredDate:
            status === "DELEVERED"
              ? dateFrom(-10 + (index % 8))
              : dateFrom(2 + (index % 20)),
          manager: manager._id,
          supplier: supplier._id,
          deliveryAddress: `Warehouse ${(index % 5) + 1}`,
          deliveredDate:
            status === "DELEVERED" ? dateFrom(-8 + (index % 8)) : null,
          rejectionNote:
            approval === "REJECTED"
              ? "Rejected for seeded testing."
              : "Order was not rejected",
          isReceiptPrinted: index % 2 === 0,
        };
      });
    });
  });
};

const buildDeliveryAdvice = (orders, products) => {
  const productsById = new Map(
    products.map((product) => [idString(product._id), product]),
  );

  return orders.map((order, index) => {
    const product = productsById.get(idString(order.items[0].productId));
    const { qty } = order.items[0];
    return {
      _id: seedId("advice", index + 1),
      orderID: idString(order._id),
      deliveryItems: product.itemName,
      deliveredDate:
        order.deliveredDate?.toISOString() || order.requiredDate.toISOString(),
      quantity: String(qty),
      description: `UI Delivery Advice ${order.description.slice(
        "UI Order ".length,
      )}`,
      supplierID: idString(order.supplier),
      unitPrice: product.price,
      total: product.price * qty,
      managerID: idString(order.manager),
    };
  });
};

const buildPayments = (users) =>
  MANAGER_ROLES.flatMap((role, roleIndex) => {
    const managers = users.filter((user) => user.role === role);
    return managers.flatMap((manager, managerIndex) =>
      sequence().map((index) => {
        const i =
          roleIndex * FEATURE_RECORDS * FEATURE_RECORDS +
          managerIndex * FEATURE_RECORDS +
          index +
          1;
        return {
          _id: seedId("payment", i),
          paymentName: `UI Payment ${role} ${managerIndex + 1} ${index + 1}`,
          paymentType: PAYMENT_TYPES[index % PAYMENT_TYPES.length],
          paymentAmount: (7500 + index * 215).toFixed(2),
          paymentStatus: PAYMENT_STATUSES[index % PAYMENT_STATUSES.length],
          managerID: idString(manager._id),
          invoice: `UI-INVOICE-${String(i).padStart(5, "0")}`,
        };
      }),
    );
  });

const buildBills = () =>
  sequence(FEATURE_RECORDS * 2).map((index) => {
    const i = index + 1;
    const unitPrice = 100 + i * 15;
    const quantity = 1 + (index % 5);
    return {
      _id: seedId("bill", i),
      billName: `UI Bill ${i}`,
      childId: `UI-CHILD-${String(i).padStart(3, "0")}`,
      item: [{ name: `UI Bill Item ${i}`, quantity, unitPrice }],
      totalBill: unitPrice * quantity,
      status: index % 2 === 0,
    };
  });

const buildTerms = (users) =>
  sequence(FEATURE_RECORDS * 2).map((index) => {
    const i = index + 1;
    const accept = index % 2 === 0;
    return {
      _id: seedId("term", i),
      title: `UI Term ${i}`,
      description: `UI seeded terms and conditions ${i}.`,
      accept,
      userID: accept
        ? idString(users[index % users.length]._id)
        : "user still didn't accept the term",
    };
  });

const buildSeedData = (users, suppliers) => {
  const products = buildProducts(suppliers);
  const orders = buildOrders(users, suppliers, products);
  return {
    users,
    suppliers,
    products,
    orders,
    deliveryAdvices: buildDeliveryAdvice(orders, products),
    payments: buildPayments(users),
    bills: buildBills(),
    terms: buildTerms(users),
  };
};

const assertSeed = (condition, message) => {
  if (!condition) throw new Error(`Seed validation failed: ${message}`);
};

const validateSeedData = (data) => {
  const {
    users,
    suppliers,
    products,
    orders,
    deliveryAdvices,
    payments,
    bills,
    terms,
  } = data;
  const managers = users.filter((user) => MANAGER_ROLES.includes(user.role));
  const supplierUsers = users.filter((user) => user.role === "SUPPLIER");
  const byId = (records) =>
    new Map(records.map((record) => [idString(record._id), record]));
  const supplierById = byId(suppliers);
  const userById = byId(users);
  const productById = byId(products);
  const orderById = byId(orders);
  const minimum = (records, label) =>
    assertSeed(
      records.length >= MIN_RECORDS,
      `${label} must have at least ${MIN_RECORDS} records`,
    );

  minimum(suppliers, "Suppliers");
  minimum(bills, "Bills");
  minimum(terms, "Terms");
  ROLES.forEach((role) => {
    minimum(
      users.filter((user) => user.role === role),
      role,
    );
  });
  assertSeed(userById.size === users.length, "User IDs must be unique");
  assertSeed(
    new Set(users.map((user) => user.email)).size === users.length,
    "User emails must be unique",
  );
  assertSeed(
    supplierById.size === suppliers.length,
    "Supplier IDs must be unique",
  );
  assertSeed(
    productById.size === products.length,
    "Product IDs must be unique",
  );
  assertSeed(orderById.size === orders.length, "Order IDs must be unique");
  assertSeed(
    new Set(supplierUsers.map((user) => user.supplier)).size ===
      suppliers.length,
    "Supplier accounts must link to distinct suppliers",
  );
  supplierUsers.forEach((user) =>
    assertSeed(
      supplierById.has(user.supplier),
      `Supplier user ${user.email} must link to a supplier`,
    ),
  );

  suppliers.forEach((supplier) => {
    const id = idString(supplier._id);
    minimum(
      products.filter((product) => product.supplierID === id),
      `Products for ${supplier.name}`,
    );
    minimum(
      orders.filter((order) => idString(order.supplier) === id),
      `Orders for ${supplier.name}`,
    );
    minimum(
      deliveryAdvices.filter((advice) => advice.supplierID === id),
      `Delivery advice for ${supplier.name}`,
    );
  });
  managers.forEach((manager) => {
    const id = idString(manager._id);
    minimum(
      orders.filter((order) => idString(order.manager) === id),
      `Orders for ${manager.email}`,
    );
    minimum(
      deliveryAdvices.filter((advice) => advice.managerID === id),
      `Delivery advice for ${manager.email}`,
    );
    minimum(
      payments.filter((payment) => payment.managerID === id),
      `Payments for ${manager.email}`,
    );
  });
  assertSeed(
    orders.length === deliveryAdvices.length,
    "Every order must have delivery advice",
  );
  orders.forEach((order) => {
    assertSeed(
      userById.has(idString(order.manager)),
      "Order manager must exist",
    );
    assertSeed(
      supplierById.has(idString(order.supplier)),
      "Order supplier must exist",
    );
    order.items.forEach((item) => {
      const product = productById.get(idString(item.productId));
      assertSeed(
        product && product.supplierID === idString(order.supplier),
        "Order products must belong to the supplier",
      );
    });
  });
  deliveryAdvices.forEach((advice) => {
    const order = orderById.get(advice.orderID);
    assertSeed(
      order &&
        advice.supplierID === idString(order.supplier) &&
        advice.managerID === idString(order.manager),
      "Delivery advice must link to the matching order, supplier and manager",
    );
    assertSeed(
      order && advice.quantity === String(order.items[0].qty),
      "Delivery advice quantity must match the order",
    );
    const product = productById.get(idString(order.items[0].productId));
    assertSeed(
      advice.total === product.price * Number(advice.quantity),
      "Delivery advice total must match the product price",
    );
  });
  payments.forEach((payment) =>
    assertSeed(userById.has(payment.managerID), "Payment manager must exist"),
  );
  assertSeed(
    new Set(payments.map((payment) => payment.invoice)).size ===
      payments.length,
    "Payment invoices must be unique",
  );
  const values = (records, field) =>
    new Set(records.map((record) => record[field]));
  const covers = (records, field, expected) =>
    assertSeed(
      expected.every((value) => values(records, field).has(value)),
      `All ${field} values must be seeded`,
    );
  covers(orders, "orderType", ORDER_TYPES);
  covers(orders, "approval", APPROVALS);
  covers(orders, "status", ORDER_STATUSES);
  covers(
    orders.flatMap((order) => order.items),
    "available",
    AVAILABILITY,
  );
  covers(products, "inStock", [true, false]);
  covers(payments, "paymentType", PAYMENT_TYPES);
  covers(payments, "paymentStatus", PAYMENT_STATUSES);
  covers(bills, "status", [true, false]);
  covers(terms, "accept", [true, false]);
};

const upsertRecords = async (model, records, scope, insertOnly = []) => {
  const ids = records.map((record) => record._id);
  const operations = records.map(({ _id, ...record }) => {
    const fields = { ...record };
    const onInsert = {};
    insertOnly.forEach((field) => {
      onInsert[field] = fields[field];
      delete fields[field];
    });
    const update = { $set: fields };
    if (Object.keys(onInsert).length) update.$setOnInsert = onInsert;
    return {
      updateOne: {
        filter: { _id },
        update,
        upsert: true,
      },
    };
  });
  // Some databases retain a unique invoice index absent from the current schema.
  const options = { ordered: false, strict: model !== Payment };
  await model.bulkWrite(operations, options);
  await model.deleteMany({ ...scope, _id: { $nin: ids } });
};

const saveUsers = async (users) => {
  const operations = users.map(({ _id, email, refreshToken, ...user }) => ({
    updateOne: {
      filter: { email },
      update: {
        $set: user,
        $setOnInsert: { _id, refreshToken },
      },
      upsert: true,
    },
  }));
  await User.bulkWrite(operations, { ordered: false });
  const saved = await User.find({
    email: { $in: users.map((user) => user.email) },
  }).lean();
  const byEmail = new Map(saved.map((user) => [user.email, user]));
  return users.map((user) => byEmail.get(user.email));
};

const models = {
  users: [User, null],
  suppliers: [Supplier, { name: /^UI Supplier \d+$/i }],
  products: [Product, { title: /^UI Product \d+$/i }],
  orders: [
    Order,
    {
      description: /^UI Order (SITE_MANAGER|SENIOR|PROCUREMENT) \d+(?: \d+)?$/i,
    },
  ],
  deliveryAdvices: [
    DeliveryAdvice,
    {
      description:
        /^UI Delivery Advice (SITE_MANAGER|SENIOR|PROCUREMENT) \d+(?: \d+)?$/i,
    },
  ],
  payments: [
    Payment,
    {
      paymentName:
        /^UI Payment (SITE_MANAGER|SENIOR|PROCUREMENT) \d+(?: \d+)?$/i,
    },
  ],
  bills: [Bill, { billName: /^UI Bill \d+$/i }],
  terms: [Term, { title: /^UI Term \d+$/i }],
};

const verifyStoredData = async (data) => {
  await Promise.all(
    Object.entries(models).map(async ([key, [model]]) => {
      const records = data[key];
      const count = await model.countDocuments({
        _id: { $in: records.map((record) => record._id) },
      });
      assertSeed(
        count === records.length,
        `Database count for ${key}: expected ${records.length}, found ${count}`,
      );
    }),
  );
};

const printSummary = (data) => {
  console.log(`Users (all roles): ${data.users.length}`);
  ROLES.forEach((role) =>
    console.log(
      `  ${role}: ${data.users.filter((user) => user.role === role).length}`,
    ),
  );
  console.log(`Suppliers: ${data.suppliers.length}`);
  console.log(`Products: ${data.products.length}`);
  console.log(`Orders: ${data.orders.length}`);
  console.log(`Delivery Advice: ${data.deliveryAdvices.length}`);
  console.log(`Payments: ${data.payments.length}`);
  console.log(`Bills: ${data.bills.length}`);
  console.log(`Terms: ${data.terms.length}`);
};

const run = async () => {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--dry-run")) {
    throw new Error("Usage: node utils/seedUiData.js [--dry-run]");
  }
  const dryRun = args[0] === "--dry-run";
  if (!dryRun && !process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing in environment.");
  }

  const password = process.env.UI_SEED_PASSWORD || "Password@123";
  const hashed = await bcrypt.hash(password, await bcrypt.genSalt());
  const suppliers = buildSuppliers();
  const initialUsers = buildUsers(suppliers, hashed);

  if (dryRun) {
    const data = buildSeedData(initialUsers, suppliers);
    validateSeedData(data);
    console.log(
      "UI seed dry run completed successfully (database not modified).",
    );
    printSummary(data);
    return;
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log("Connected to database.");
  try {
    await upsertRecords(Supplier, suppliers, models.suppliers[1]);
    const users = await saveUsers(initialUsers);
    const data = buildSeedData(users, suppliers);
    validateSeedData(data);
    await upsertRecords(Product, data.products, models.products[1]);
    await upsertRecords(Order, data.orders, models.orders[1], [
      "requiredDate",
      "deliveredDate",
    ]);
    await upsertRecords(
      DeliveryAdvice,
      data.deliveryAdvices,
      models.deliveryAdvices[1],
      ["deliveredDate"],
    );
    await upsertRecords(Payment, data.payments, models.payments[1]);
    await upsertRecords(Bill, data.bills, models.bills[1]);
    await upsertRecords(Term, data.terms, models.terms[1]);
    await verifyStoredData(data);

    console.log("UI seed completed successfully.");
    printSummary(data);
    console.log(`Default seeded user password: ${password}`);
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error("UI seed failed:", err.message);
  process.exitCode = 1;
});
