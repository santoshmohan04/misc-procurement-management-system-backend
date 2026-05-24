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

const ROLES = ["SITE_MANAGER", "SENIOR", "PROCUREMENT", "SUPPLIER"];
const USERS_PER_ROLE = 30;
const FEATURE_RECORDS = 30;

const randomFrom = (values) =>
  values[Math.floor(Math.random() * values.length)];

const randomDate = (minDays, maxDays) => {
  const now = Date.now();
  const days = Math.floor(Math.random() * (maxDays - minDays + 1)) + minDays;
  return new Date(now + days * 24 * 60 * 60 * 1000);
};

const chunk = (list, count) => list.slice(0, Math.max(count, 1));

const createUsers = async () => {
  const seedPassword = process.env.UI_SEED_PASSWORD || "Password@123";
  const hashed = await bcrypt.hash(seedPassword, await bcrypt.genSalt());

  const userUpserts = ROLES.flatMap((role) =>
    Array.from({ length: USERS_PER_ROLE }, (_, idx) => {
      const i = idx + 1;
      const email = `uiseed.${role.toLowerCase()}.${i}@example.com`;
      return User.findOneAndUpdate(
        { email },
        {
          name: `UI ${role} ${i}`,
          nic: `${role.substring(0, 2)}${String(i).padStart(7, "0")}`,
          email,
          mobile: `07${String(10000000 + i).slice(-8)}`,
          department: role,
          role,
          siteName: `Site ${((i - 1) % 6) + 1}`,
          supplier: role === "SUPPLIER" ? `Supplier ${((i - 1) % 10) + 1}` : "",
          password: hashed,
          refreshToken: "",
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }),
  );

  await Promise.all(userUpserts);

  return User.find({ email: /uiseed\./i }).lean();
};

const createSuppliers = async () => {
  await Supplier.deleteMany({ name: /^UI Supplier /i });

  const suppliers = [];
  for (let i = 1; i <= FEATURE_RECORDS; i += 1) {
    suppliers.push({
      name: `UI Supplier ${i}`,
      mobile: `07${String(20000000 + i).slice(-8)}`,
      email: `uiseed.supplier.${i}@vendor.com`,
      company: `UI Vendor Group ${((i - 1) % 8) + 1}`,
      address: `No ${i}, Main Street, Colombo`,
    });
  }
  return Supplier.insertMany(suppliers);
};

const createProducts = async (suppliers) => {
  await Product.deleteMany({ title: /^UI Product /i });

  const units = ["kg", "pcs", "liters", "boxes"];
  const products = [];
  for (let i = 1; i <= FEATURE_RECORDS; i += 1) {
    const supplier = suppliers[(i - 1) % suppliers.length];
    const qty = 20 + (i % 50);
    const price = 100 + i * 10;

    products.push({
      itemName: `UI Item ${i}`,
      title: `UI Product ${i}`,
      itemBrand: `Brand ${(i % 9) + 1}`,
      image: "https://placehold.co/300x200",
      availableQty: qty,
      description: `UI seeded product ${i} for testing list and details views.`,
      measuringUnit: randomFrom(units),
      price,
      inStock: qty > 0,
      supplierID: String(supplier._id),
    });
  }

  return Product.insertMany(products);
};

const createOrders = async (users, suppliers, products) => {
  await Order.deleteMany({ description: /^UI Order /i });

  const managerRoles = ["SITE_MANAGER", "SENIOR", "PROCUREMENT"];
  const orders = [];

  managerRoles.forEach((role) => {
    const managers = users.filter((u) => u.role === role);
    const selectedManagers = chunk(managers, FEATURE_RECORDS);

    for (let i = 0; i < FEATURE_RECORDS; i += 1) {
      const manager = selectedManagers[i % selectedManagers.length];
      const supplier = suppliers[i % suppliers.length];
      const product = products[i % products.length];
      const qty = 3 + (i % 10);
      const deliveredQuantity = i % 4 === 0 ? qty : Math.max(0, qty - 1);

      orders.push({
        orderType: i % 2 === 0 ? "MATERIALS" : "TOOLS",
        description: `UI Order ${role} ${i + 1}`,
        items: [
          {
            productId: product._id,
            qty,
            available: i % 3 === 0 ? "PENDING" : "AVAILABLE",
            deliveredQuantity,
          },
        ],
        approval: randomFrom(["PENDING", "APPROVED", "REJECTED"]),
        status: randomFrom(["PLACED", "PROCESSING", "DELIVERED"]),
        requiredDate: randomDate(2, 20),
        manager: manager._id,
        supplier: supplier._id,
        deliveryAddress: `Warehouse ${(i % 5) + 1}`,
        deliveredDate: randomDate(-8, 5),
        rejectionNote: "Order was not rejected",
        isReceiptPrinted: i % 2 === 0,
      });
    }
  });

  return Order.insertMany(orders);
};

const createDeliveryAdvice = async (users, suppliers) => {
  await DeliveryAdvice.deleteMany({ description: /^UI Delivery Advice /i });

  const managerRoles = ["SITE_MANAGER", "SENIOR", "PROCUREMENT"];
  const adviceDocs = [];

  managerRoles.forEach((role) => {
    const managers = users.filter((u) => u.role === role);
    const selectedManagers = chunk(managers, FEATURE_RECORDS);

    for (let i = 0; i < FEATURE_RECORDS; i += 1) {
      const manager = selectedManagers[i % selectedManagers.length];
      const supplier = suppliers[i % suppliers.length];
      const unitPrice = 100 + i * 11;
      const quantity = 2 + (i % 9);

      adviceDocs.push({
        orderID: `UI-ORD-${role.substring(0, 3)}-${String(i + 1).padStart(
          3,
          "0",
        )}`,
        deliveryItems: `UI Delivery Item ${i + 1}`,
        deliveredDate: new Date().toISOString(),
        quantity: String(quantity),
        description: `UI Delivery Advice ${role} ${i + 1}`,
        supplierID: String(supplier._id),
        unitPrice,
        total: unitPrice * quantity,
        managerID: String(manager._id),
      });
    }
  });

  return DeliveryAdvice.insertMany(adviceDocs);
};

const createPayments = async (users) => {
  await Payment.deleteMany({ paymentName: /^UI Payment /i });

  const managerRoles = ["SITE_MANAGER", "SENIOR", "PROCUREMENT"];
  const payments = [];

  managerRoles.forEach((role) => {
    const managers = users.filter((u) => u.role === role);
    const selectedManagers = chunk(managers, FEATURE_RECORDS);

    for (let i = 0; i < FEATURE_RECORDS; i += 1) {
      const manager = selectedManagers[i % selectedManagers.length];
      const amount = (7500 + i * 215).toFixed(2);

      payments.push({
        paymentName: `UI Payment ${role} ${i + 1}`,
        paymentType: randomFrom(["BANK_TRANSFER", "CARD", "CASH"]),
        paymentAmount: amount,
        paymentStatus: randomFrom(["PENDING", "PAID", "FAILED"]),
        managerID: String(manager._id),
      });
    }
  });

  return Payment.insertMany(payments);
};

const run = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing in environment.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to database.");

  const users = await createUsers();
  const suppliers = await createSuppliers();
  const products = await createProducts(suppliers);
  const orders = await createOrders(users, suppliers, products);
  const deliveryAdvices = await createDeliveryAdvice(users, suppliers);
  const payments = await createPayments(users);

  console.log("UI seed completed successfully.");
  console.log(`Users (all roles): ${users.length}`);
  console.log(`Suppliers: ${suppliers.length}`);
  console.log(`Products: ${products.length}`);
  console.log(`Orders: ${orders.length}`);
  console.log(`Delivery Advice: ${deliveryAdvices.length}`);
  console.log(`Payments: ${payments.length}`);
  console.log(
    `Default seeded user password: ${
      process.env.UI_SEED_PASSWORD || "Password@123"
    }`,
  );

  await mongoose.disconnect();
  process.exit(0);
};

run().catch(async (err) => {
  console.error("UI seed failed:", err.message);
  try {
    await mongoose.disconnect();
  } catch {
    // noop
  }
  process.exit(1);
});
