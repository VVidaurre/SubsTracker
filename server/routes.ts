import passport from "passport";
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth } from "./auth";
import cron from "node-cron";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const { hashPassword } = setupAuth(app);

  // === AUTH Routes ===
  app.post(api.auth.login.path, (req, res, next) => {
    // Just validation first
    const result = api.auth.login.input.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: "Invalid input" });
    }
    next();
  }, (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) { return next(err); }
      if (!user) { return res.status(401).json({ message: info.message || "Authentication failed" }); }
      req.logIn(user, (err) => {
        if (err) { return next(err); }
        return res.status(200).json(user);
      });
    })(req, res, next);
  });

  app.post(api.auth.logout.path, (req, res, next) => {
    req.logout((err) => {
      if (err) { return next(err); }
      res.status(200).send();
    });
  });

  app.get(api.auth.me.path, (req, res) => {
    if (req.isAuthenticated()) {
      res.json(req.user);
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  // Middleware for checking auth
  const requireAuth = (req: any, res: any, next: any) => {
    if (req.isAuthenticated()) return next();
    res.status(401).json({ message: "Unauthorized" });
  };

  const requireAdmin = (req: any, res: any, next: any) => {
    if (req.isAuthenticated() && req.user.role === "Admin") return next();
    res.status(403).json({ message: "Forbidden: Admin access required" });
  };

  // === CLIENTS Routes (Admin only) ===
  app.get(api.clients.list.path, requireAdmin, async (req, res) => {
    const clients = await storage.getClients();
    res.json(clients);
  });

  app.post(api.clients.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.clients.create.input.parse(req.body);
      const client = await storage.createClient(input);
      res.status(201).json(client);
    } catch (e) {
      res.status(400).json(e);
    }
  });

  app.get(api.clients.get.path, requireAdmin, async (req, res) => {
    const client = await storage.getClient(Number(req.params.id));
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json(client);
  });

  app.put(api.clients.update.path, requireAdmin, async (req, res) => {
    try {
      const input = api.clients.update.input.parse(req.body);
      const client = await storage.updateClient(Number(req.params.id), input);
      res.json(client);
    } catch (e) {
      res.status(400).json(e);
    }
  });

  // === SUBSCRIPTIONS Routes ===
  app.get(api.subscriptions.list.path, requireAuth, async (req, res) => {
    const user = req.user!;
    let filters: any = {};
    
    // Parse query params
    if (req.query.status) filters.status = req.query.status as string;
    if (req.query.productName) filters.productName = req.query.productName as string;
    if (req.query.dateFrom) filters.dateFrom = new Date(req.query.dateFrom as string);
    if (req.query.dateTo) filters.dateTo = new Date(req.query.dateTo as string);
    
    // Role-based filtering
    if (user.role === "Client") {
      // Clients only see their own company's subscriptions
      if (!user.clientId) {
         return res.json([]); // Should not happen for properly set up clients
      }
      filters.clientId = user.clientId;
    } else {
      // Admins can filter by clientId if provided
      if (req.query.clientId) filters.clientId = Number(req.query.clientId);
    }

    const subs = await storage.getSubscriptions(filters);
    res.json(subs);
  });

  app.post(api.subscriptions.create.path, requireAuth, async (req, res) => {
    try {
      const user = req.user!;
      
      // Force clientId if user is Client
      let inputData = req.body;
      if (user.role === "Client") {
        if (!user.clientId) return res.status(403).json({ message: "User not linked to a Client" });
        inputData = { ...inputData, clientId: user.clientId };
      }

      const input = api.subscriptions.create.input.parse(inputData);
      
      // Default status for Clients is Draft (or PendingApproval if they want direct submit, but requirement says "Register... in Draft")
      // Schema defaults to Draft.
      
      const sub = await storage.createSubscription({
        ...input,
        createdBy: user.id,
      });

      // Audit Log
      await storage.createAuditLog({
        entityType: "subscription",
        entityId: sub.id,
        action: "created",
        performedBy: user.id,
        metadata: { initialStatus: sub.status },
      });

      res.status(201).json(sub);
    } catch (e) {
      if (e instanceof z.ZodError) {
        res.status(400).json({ message: "Validation error", details: e.errors });
      } else {
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  app.get(api.subscriptions.get.path, requireAuth, async (req, res) => {
    const sub = await storage.getSubscription(Number(req.params.id));
    if (!sub) return res.status(404).json({ message: "Subscription not found" });
    
    const user = req.user!;
    if (user.role === "Client" && sub.clientId !== user.clientId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    
    res.json(sub);
  });

  app.put(api.subscriptions.update.path, requireAuth, async (req, res) => {
    try {
      const subId = Number(req.params.id);
      const sub = await storage.getSubscription(subId);
      if (!sub) return res.status(404).json({ message: "Subscription not found" });

      const user = req.user!;
      
      // Permissions check
      if (user.role === "Client") {
        if (sub.clientId !== user.clientId) return res.status(403).json({ message: "Forbidden" });
        // Clients can only edit Draft or PendingApproval
        if (!["Draft", "PendingApproval"].includes(sub.status)) {
           return res.status(403).json({ message: "Cannot edit subscription in current status" });
        }
      }

      const input = api.subscriptions.update.input.parse(req.body);
      const updatedSub = await storage.updateSubscription(subId, input);

      await storage.createAuditLog({
        entityType: "subscription",
        entityId: subId,
        action: "updated",
        performedBy: user.id,
        metadata: { changes: input },
      });

      res.json(updatedSub);
    } catch (e) {
      res.status(400).json(e);
    }
  });

  // State Transitions
  app.post(api.subscriptions.submit.path, requireAuth, async (req, res) => {
    const subId = Number(req.params.id);
    const sub = await storage.getSubscription(subId);
    if (!sub) return res.status(404).json({ message: "Subscription not found" });

    // Client/Admin can submit from Draft -> PendingApproval
    if (sub.status !== "Draft") return res.status(400).json({ message: "Subscription is not in Draft state" });

    const user = req.user!;
    if (user.role === "Client" && sub.clientId !== user.clientId) return res.status(403).json({ message: "Forbidden" });

    const updated = await storage.updateSubscription(subId, { status: "PendingApproval" });
    await storage.createAuditLog({
      entityType: "subscription",
      entityId: subId,
      action: "status_changed",
      performedBy: user.id,
      metadata: { from: "Draft", to: "PendingApproval" },
    });
    res.json(updated);
  });

  app.post(api.subscriptions.approve.path, requireAdmin, async (req, res) => {
    const subId = Number(req.params.id);
    const sub = await storage.getSubscription(subId);
    if (!sub) return res.status(404).json({ message: "Subscription not found" });

    if (sub.status !== "PendingApproval") return res.status(400).json({ message: "Subscription is not pending approval" });

    const user = req.user!;
    const updated = await storage.updateSubscription(subId, { 
      status: "Active",
      approvedBy: user.id,
      approvedAt: new Date(),
    });

    await storage.createAuditLog({
      entityType: "subscription",
      entityId: subId,
      action: "approved",
      performedBy: user.id,
      metadata: { from: "PendingApproval", to: "Active" },
    });
    res.json(updated);
  });

  app.post(api.subscriptions.reject.path, requireAdmin, async (req, res) => {
    const subId = Number(req.params.id);
    const sub = await storage.getSubscription(subId);
    if (!sub) return res.status(404).json({ message: "Subscription not found" });

    const user = req.user!;
    const updated = await storage.updateSubscription(subId, { status: "Rejected" });
    
    await storage.createAuditLog({
      entityType: "subscription",
      entityId: subId,
      action: "rejected",
      performedBy: user.id,
      metadata: { from: sub.status, to: "Rejected" },
    });
    res.json(updated);
  });

  app.post(api.subscriptions.cancel.path, requireAdmin, async (req, res) => {
    const subId = Number(req.params.id);
    const sub = await storage.getSubscription(subId);
    if (!sub) return res.status(404).json({ message: "Subscription not found" });

    const user = req.user!;
    const updated = await storage.updateSubscription(subId, { status: "Canceled" });
    
    await storage.createAuditLog({
      entityType: "subscription",
      entityId: subId,
      action: "canceled",
      performedBy: user.id,
      metadata: { from: sub.status, to: "Canceled" },
    });
    res.json(updated);
  });

  app.get(api.subscriptions.audit.path, requireAuth, async (req, res) => {
    const subId = Number(req.params.id);
    const sub = await storage.getSubscription(subId);
    if (!sub) return res.status(404).json({ message: "Subscription not found" });
    
    // Check permission to view logs?
    // Clients can view their own sub's history.
    const user = req.user!;
    if (user.role === "Client" && sub.clientId !== user.clientId) return res.status(403).json({ message: "Forbidden" });

    const logs = await storage.getAuditLogs(subId);
    res.json(logs);
  });

  // === DASHBOARD Routes ===
  app.get(api.dashboard.metrics.path, requireAdmin, async (req, res) => {
    const metrics = await storage.getDashboardMetrics();
    res.json(metrics);
  });


  // === SEED DATA FUNCTION ===
  // We'll call this if no users exist
  const seedDatabase = async () => {
    if (!process.env.DATABASE_URL) return; // Skip if no DB

    try {
      const existingUser = await storage.getUserByUsername("admin");
      if (!existingUser) {
        console.log("Seeding database...");
        
        // 1. Create Admin
        const adminPassword = await hashPassword("admin123");
        const admin = await storage.createUser({
          username: "admin",
          password: adminPassword,
          role: "Admin",
          clientId: undefined // Explicitly undefined for admin
        });

        // 2. Create 2 Clients
        const clientA = await storage.createClient({
          name: "Acme Corp",
          email: "contact@acme.com",
          segment: "Enterprise"
        });

        const clientB = await storage.createClient({
          name: "StartUp Inc",
          email: "hello@startup.inc",
          segment: "SMB"
        });

        // 3. Create Users for Clients
        const clientAPassword = await hashPassword("client123");
        const clientUserA = await storage.createUser({
          username: "client_acme",
          password: clientAPassword,
          role: "Client",
          clientId: clientA.id
        });

        const clientBPassword = await hashPassword("client123");
        await storage.createUser({
          username: "client_startup",
          password: clientBPassword,
          role: "Client",
          clientId: clientB.id
        });

        // 4. Create 5 Subscriptions
        const today = new Date();
        const nextMonth = new Date(today); nextMonth.setDate(today.getDate() + 30);
        const twoWeeks = new Date(today); twoWeeks.setDate(today.getDate() + 14);
        const lastWeek = new Date(today); lastWeek.setDate(today.getDate() - 7);
        const expiredDate = new Date(today); expiredDate.setDate(today.getDate() - 1);

        // Sub 1: Active, renews in 14 days (Upcoming)
        await storage.createSubscription({
          clientId: clientA.id,
          productName: "Premium Cloud Pack",
          purchaseDate: "2024-01-01",
          renewalDate: twoWeeks.toISOString().split('T')[0],
          term: "monthly",
          amount: "100.00",
          currency: "USD",
          status: "Active",
          createdBy: admin.id,
          notes: "Key account"
        });

        // Sub 2: Active, renews in 2 months (Not Upcoming)
        const twoMonths = new Date(today); twoMonths.setDate(today.getDate() + 60);
        await storage.createSubscription({
          clientId: clientA.id,
          productName: "Basic Support",
          purchaseDate: "2024-01-01",
          renewalDate: twoMonths.toISOString().split('T')[0],
          term: "yearly",
          amount: "500.00",
          currency: "USD",
          status: "Active",
          createdBy: admin.id
        });

        // Sub 3: Pending Approval
        await storage.createSubscription({
          clientId: clientB.id,
          productName: "New Feature Add-on",
          purchaseDate: today.toISOString().split('T')[0],
          renewalDate: nextMonth.toISOString().split('T')[0],
          term: "monthly",
          amount: "50.00",
          currency: "USD",
          status: "PendingApproval",
          createdBy: clientUserA.id // Actually created by Acme user just for testing variety
        });

        // Sub 4: Expired
        await storage.createSubscription({
          clientId: clientB.id,
          productName: "Legacy Plan",
          purchaseDate: "2023-01-01",
          renewalDate: expiredDate.toISOString().split('T')[0],
          term: "yearly",
          amount: "100.00",
          currency: "USD",
          status: "Expired",
          createdBy: admin.id
        });

         // Sub 5: Draft
        await storage.createSubscription({
          clientId: clientA.id,
          productName: "Draft Plan",
          purchaseDate: today.toISOString().split('T')[0],
          renewalDate: nextMonth.toISOString().split('T')[0],
          term: "monthly",
          amount: "10.00",
          currency: "USD",
          status: "Draft",
          createdBy: clientUserA.id
        });

        console.log("Database seeded successfully.");
      }
    } catch (e) {
      console.error("Error seeding database:", e);
    }
  };

  // Seed on startup
  seedDatabase();

  // === CRON JOBS ===
  // Run daily at midnight
  cron.schedule("0 0 * * *", async () => {
    console.log("Running daily subscription maintenance job...");
    try {
      // 1. Mark expired subscriptions
      await storage.checkExpiredSubscriptions();
      console.log("Checked for expired subscriptions.");

      // 2. Send reminders (Simulated)
      const reminders30 = await storage.getUpcomingRenewals(30);
      const reminders15 = await storage.getUpcomingRenewals(15);
      const reminders7 = await storage.getUpcomingRenewals(7);

      [...reminders30, ...reminders15, ...reminders7].forEach(sub => {
        console.log(`[SIMULATED EMAIL] Reminder: Subscription #${sub.id} (${sub.productName}) for Client #${sub.clientId} renews on ${sub.renewalDate}.`);
        // In real app: await sendEmail(...)
      });

    } catch (err) {
      console.error("Error in daily cron job:", err);
    }
  });

  return httpServer;
}
