import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  role: varchar("role", { length: 32 }).notNull().default("SITE_MANAGER"),
  department: varchar("department", { length: 32 }).notNull().default("ONSITE"),
  passwordHash: text("password_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const suppliers = pgTable("suppliers", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  company: varchar("company", { length: 150 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  mobile: varchar("mobile", { length: 32 }).notNull(),
  address: text("address").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderType: varchar("order_type", { length: 64 }).notNull(),
  description: text("description").notNull(),
  approval: varchar("approval", { length: 32 }).notNull().default("PENDING"),
  status: varchar("status", { length: 32 }).notNull().default("PLACED"),
  totalQty: integer("total_qty").notNull().default(0),
  managerId: uuid("manager_id").references(() => users.id),
  supplierId: uuid("supplier_id").references(() => suppliers.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const schema = { users, suppliers, orders };
