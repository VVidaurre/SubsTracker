import { pgTable, text, serial, integer, boolean, timestamp, date, decimal, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const roleEnum = ["Admin", "Client"] as const;
export const segmentEnum = ["Enterprise", "SMB", "Individual"] as const;
export const subscriptionStatusEnum = ["Draft", "PendingApproval", "Active", "Rejected", "Expired", "Canceled"] as const;
export const termEnum = ["monthly", "quarterly", "yearly", "custom"] as const;
export const actionEnum = ["created", "updated", "approved", "rejected", "status_changed", "canceled"] as const;

// Clients
export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  segment: text("segment", { enum: segmentEnum }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Users
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  password: text("password").notNull(),
  role: text("role", { enum: roleEnum }).default("Client").notNull(),
  clientId: integer("client_id").references(() => clients.id), // Link user to a client organization
  createdAt: timestamp("created_at").defaultNow(),
});

// Subscriptions
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").references(() => clients.id).notNull(),
  productName: text("product_name").notNull(),
  purchaseDate: date("purchase_date").notNull(),
  renewalDate: date("renewal_date").notNull(),
  term: text("term", { enum: termEnum }).notNull(),
  amount: decimal("amount").notNull(),
  currency: text("currency").default("USD").notNull(),
  status: text("status", { enum: subscriptionStatusEnum }).default("Draft").notNull(),
  notes: text("notes"),
  createdBy: integer("created_by").references(() => users.id).notNull(),
  approvedBy: integer("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Audit Logs
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  entityType: text("entity_type").default("subscription").notNull(),
  entityId: integer("entity_id").notNull(),
  action: text("action", { enum: actionEnum }).notNull(),
  performedBy: integer("performed_by").references(() => users.id).notNull(),
  metadata: jsonb("metadata"),
  timestamp: timestamp("timestamp").defaultNow(),
});

// Relations
export const clientsRelations = relations(clients, ({ many }) => ({
  users: many(users),
  subscriptions: many(subscriptions),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  client: one(clients, {
    fields: [users.clientId],
    references: [clients.id],
  }),
  createdSubscriptions: many(subscriptions, { relationName: "creator" }),
  approvedSubscriptions: many(subscriptions, { relationName: "approver" }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  client: one(clients, {
    fields: [subscriptions.clientId],
    references: [clients.id],
  }),
  creator: one(users, {
    fields: [subscriptions.createdBy],
    references: [users.id],
    relationName: "creator",
  }),
  approver: one(users, {
    fields: [subscriptions.approvedBy],
    references: [users.id],
    relationName: "approver",
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, {
    fields: [auditLogs.performedBy],
    references: [users.id],
  }),
}));

// Schemas
export const insertClientSchema = createInsertSchema(clients).omit({ id: true, createdAt: true, updatedAt: true });
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true,
  approvedBy: true,
  approvedAt: true,
  createdBy: true // handled by backend
});
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ id: true, timestamp: true });

// Types
export type Client = typeof clients.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
