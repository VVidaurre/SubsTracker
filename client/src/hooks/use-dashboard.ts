import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { InsertClient, InsertSubscription } from "@shared/schema";

// --- CLIENTS ---

export function useClients() {
  return useQuery({
    queryKey: [api.clients.list.path],
    queryFn: async () => {
      const res = await fetch(api.clients.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch clients");
      return api.clients.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertClient) => {
      const validated = api.clients.create.input.parse(data);
      const res = await fetch(api.clients.create.path, {
        method: api.clients.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create client");
      return api.clients.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.clients.list.path] }),
  });
}

// --- SUBSCRIPTIONS ---

export function useSubscriptions(filters?: { status?: string, clientId?: string }) {
  const queryKey = [api.subscriptions.list.path, filters];
  return useQuery({
    queryKey,
    queryFn: async () => {
      // Build query string manually or use URLSearchParams
      const url = new URL(window.location.origin + api.subscriptions.list.path);
      if (filters?.status) url.searchParams.append("status", filters.status);
      if (filters?.clientId) url.searchParams.append("clientId", filters.clientId);

      const res = await fetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch subscriptions");
      return api.subscriptions.list.responses[200].parse(await res.json());
    },
  });
}

export function useSubscription(id: number) {
  return useQuery({
    queryKey: [api.subscriptions.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.subscriptions.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch subscription");
      return api.subscriptions.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertSubscription) => {
      // Ensure numeric fields are numbers, date strings are valid, etc.
      // Schema validation happens on backend too, but good to be clean here.
      const res = await fetch(api.subscriptions.create.path, {
        method: api.subscriptions.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create subscription");
      return api.subscriptions.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.subscriptions.list.path] }),
  });
}

export function useUpdateSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertSubscription> }) => {
      const url = buildUrl(api.subscriptions.update.path, { id });
      const res = await fetch(url, {
        method: api.subscriptions.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update subscription");
      return api.subscriptions.update.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.subscriptions.list.path] }),
  });
}

// Actions: Approve, Reject, Cancel, Submit
export function useSubscriptionAction(action: 'approve' | 'reject' | 'cancel' | 'submit') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const routeMap = {
        approve: api.subscriptions.approve,
        reject: api.subscriptions.reject,
        cancel: api.subscriptions.cancel,
        submit: api.subscriptions.submit,
      };
      
      const route = routeMap[action];
      const url = buildUrl(route.path, { id });
      
      const res = await fetch(url, {
        method: route.method,
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Failed to ${action} subscription`);
      return route.responses[200].parse(await res.json());
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: [api.subscriptions.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.subscriptions.get.path, id] });
      queryClient.invalidateQueries({ queryKey: [api.dashboard.metrics.path] });
    },
  });
}

// --- METRICS & AUDIT ---

export function useDashboardMetrics() {
  return useQuery({
    queryKey: [api.dashboard.metrics.path],
    queryFn: async () => {
      const res = await fetch(api.dashboard.metrics.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch metrics");
      return api.dashboard.metrics.responses[200].parse(await res.json());
    },
  });
}

export function useAuditLogs(subscriptionId: number) {
  return useQuery({
    queryKey: [api.subscriptions.audit.path, subscriptionId],
    queryFn: async () => {
      const url = buildUrl(api.subscriptions.audit.path, { id: subscriptionId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch audit logs");
      return api.subscriptions.audit.responses[200].parse(await res.json());
    },
    enabled: !!subscriptionId,
  });
}
