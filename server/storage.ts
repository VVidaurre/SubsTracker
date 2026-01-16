import { db } from "./db";
import { 
  users, clients, subscriptions, auditLogs,
  type User, type InsertUser,
  type Client, type InsertClient,
  type Subscription, type InsertSubscription,
  type AuditLog, type InsertAuditLog,
  subscriptionStatusEnum
} from "@shared/schema";
import { eq, and, lte, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Clients
  getClients(): Promise<Client[]>;
  getClient(id: number): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, client: Partial<InsertClient>): Promise<Client>;

  // Subscriptions
  getSubscriptions(filters?: { 
    clientId?: number, 
    status?: string, 
    productName?: string,
    dateFrom?: Date,
    dateTo?: Date
  }): Promise<(Subscription & { clientName?: string })[]>;
  getSubscription(id: number): Promise<Subscription | undefined>;
  createSubscription(subscription: InsertSubscription): Promise<Subscription>;
  updateSubscription(id: number, subscription: Partial<InsertSubscription>): Promise<Subscription>;
  
  // Audit Logs
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(entityId: number, entityType?: string): Promise<(AuditLog & { performedByUsername: string })[]>;

  // Dashboard
  getDashboardMetrics(): Promise<{
    active: number;
    upcomingRenewals: number;
    expired: number;
    pendingApproval: number;
  }>;

  // Cron/Maintenance
  checkExpiredSubscriptions(): Promise<void>;
  getUpcomingRenewals(days: number): Promise<Subscription[]>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  // Clients
  async getClients(): Promise<Client[]> {
    return await db.select().from(clients);
  }

  async getClient(id: number): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client;
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const [client] = await db.insert(clients).values(insertClient).returning();
    return client;
  }

  async updateClient(id: number, updates: Partial<InsertClient>): Promise<Client> {
    const [client] = await db.update(clients)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(clients.id, id))
      .returning();
    return client;
  }

  // Subscriptions
  async getSubscriptions(filters?: { 
    clientId?: number, 
    status?: string,
    productName?: string,
    dateFrom?: Date,
    dateTo?: Date
  }): Promise<(Subscription & { clientName?: string })[]> {
    let query = db.select({
      ...subscriptions,
      clientName: clients.name,
    })
    .from(subscriptions)
    .leftJoin(clients, eq(subscriptions.clientId, clients.id))
    .$dynamic();

    if (filters) {
      if (filters.clientId) {
        query = query.where(eq(subscriptions.clientId, filters.clientId));
      }
      if (filters.status) {
        query = query.where(eq(subscriptions.status, filters.status as any));
      }
      if (filters.productName) {
        // Simple case-insensitive match
        query = query.where(sql`lower(${subscriptions.productName}) LIKE lower(${'%' + filters.productName + '%'})`);
      }
      if (filters.dateFrom) {
         query = query.where(sql`${subscriptions.createdAt} >= ${filters.dateFrom.toISOString()}`);
      }
      if (filters.dateTo) {
         query = query.where(sql`${subscriptions.createdAt} <= ${filters.dateTo.toISOString()}`);
      }
    }
    
    return await query;
  }

  async getSubscription(id: number): Promise<Subscription | undefined> {
    const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.id, id));
    return sub;
  }

  async createSubscription(insertSub: InsertSubscription): Promise<Subscription> {
    const [sub] = await db.insert(subscriptions).values(insertSub).returning();
    return sub;
  }

  async updateSubscription(id: number, updates: Partial<InsertSubscription>): Promise<Subscription> {
    const [sub] = await db.update(subscriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(subscriptions.id, id))
      .returning();
    return sub;
  }

  // Audit Logs
  async createAuditLog(insertLog: InsertAuditLog): Promise<AuditLog> {
    const [log] = await db.insert(auditLogs).values(insertLog).returning();
    return log;
  }

  async getAuditLogs(entityId: number, entityType: string = "subscription"): Promise<(AuditLog & { performedByUsername: string })[]> {
    return await db.select({
      ...auditLogs,
      performedByUsername: users.username,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.performedBy, users.id))
    .where(and(eq(auditLogs.entityId, entityId), eq(auditLogs.entityType, entityType)))
    .orderBy(sql`${auditLogs.timestamp} DESC`);
  }

  // Dashboard
  async getDashboardMetrics(): Promise<{
    active: number;
    upcomingRenewals: number;
    expired: number;
    pendingApproval: number;
  }> {
    const [active] = await db.select({ count: sql<number>`count(*)` }).from(subscriptions).where(eq(subscriptions.status, "Active"));
    const [expired] = await db.select({ count: sql<number>`count(*)` }).from(subscriptions).where(eq(subscriptions.status, "Expired"));
    const [pendingApproval] = await db.select({ count: sql<number>`count(*)` }).from(subscriptions).where(eq(subscriptions.status, "PendingApproval"));
    
    // Upcoming renewals: Active status AND renewalDate <= now + 30 days
    // Note: Drizzle date comparisons can be tricky with strings vs dates. 
    // Using raw SQL for date logic to be safe with Postgres interval
    const [upcoming] = await db.select({ count: sql<number>`count(*)` })
      .from(subscriptions)
      .where(
        sql`${subscriptions.status} = 'Active' AND ${subscriptions.renewalDate} <= CURRENT_DATE + INTERVAL '30 days'`
      );

    return {
      active: Number(active.count),
      upcomingRenewals: Number(upcoming.count),
      expired: Number(expired.count),
      pendingApproval: Number(pendingApproval.count),
    };
  }

  // Cron / Maintenance
  async checkExpiredSubscriptions(): Promise<void> {
    // Find Active subscriptions where renewalDate < CURRENT_DATE
    // Update them to Expired
    await db.update(subscriptions)
      .set({ status: "Expired", updatedAt: new Date() })
      .where(
        sql`${subscriptions.status} = 'Active' AND ${subscriptions.renewalDate} < CURRENT_DATE`
      );
  }

  async getUpcomingRenewals(days: number): Promise<Subscription[]> {
     return await db.select()
      .from(subscriptions)
      .where(
        sql`${subscriptions.status} = 'Active' AND ${subscriptions.renewalDate} = CURRENT_DATE + make_interval(days => ${days})`
      );
  }
}

export const storage = new DatabaseStorage();
