import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const offices = pgTable("offices", {
  id: uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  allowDashboardChart: boolean("allow_dashboard_chart").notNull().default(false),
  allowDashboardTable: boolean("allow_dashboard_table").notNull().default(false),
  allowComponentLibrary: boolean("allow_component_library").notNull().default(false),
  allowUserManagement: boolean("allow_user_management").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userOffices = pgTable(
  "user_offices",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    officeId: uuid("office_id")
      .notNull()
      .references(() => offices.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.officeId] }),
    index("user_offices_office_id_idx").on(table.officeId),
  ],
);

export const sales = pgTable(
  "sales",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`uuidv7()`),
    officeId: uuid("office_id")
      .notNull()
      .references(() => offices.id, { onDelete: "restrict" }),
    productName: text("product_name").notNull(),
    category: text("category").notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
    discount: integer("discount").notNull().default(0),
    total: integer("total")
      .notNull()
      .generatedAlwaysAs(sql`quantity * unit_price - discount`),
    soldAt: timestamp("sold_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sales_office_sold_at_idx").on(table.officeId, table.soldAt),
    check("sales_quantity_positive", sql`${table.quantity} > 0`),
    check("sales_unit_price_non_negative", sql`${table.unitPrice} >= 0`),
    check("sales_discount_non_negative", sql`${table.discount} >= 0`),
    check(
      "sales_total_non_negative",
      sql`${table.quantity} * ${table.unitPrice} - ${table.discount} >= 0`,
    ),
  ],
);

export const officesRelations = relations(offices, ({ many }) => ({
  userOffices: many(userOffices),
  sales: many(sales),
}));

export const usersRelations = relations(users, ({ many }) => ({
  userOffices: many(userOffices),
}));

export const userOfficesRelations = relations(userOffices, ({ one }) => ({
  user: one(users, {
    fields: [userOffices.userId],
    references: [users.id],
  }),
  office: one(offices, {
    fields: [userOffices.officeId],
    references: [offices.id],
  }),
}));

export const salesRelations = relations(sales, ({ one }) => ({
  office: one(offices, {
    fields: [sales.officeId],
    references: [offices.id],
  }),
}));

export type OfficeRow = typeof offices.$inferSelect;
export type NewOfficeRow = typeof offices.$inferInsert;
export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type UserOfficeRow = typeof userOffices.$inferSelect;
export type SaleRow = typeof sales.$inferSelect;
export type NewSaleRow = typeof sales.$inferInsert;
