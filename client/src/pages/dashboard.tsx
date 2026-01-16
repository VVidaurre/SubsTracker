import { useAuth } from "@/hooks/use-auth";
import { useDashboardMetrics, useSubscriptions } from "@/hooks/use-dashboard.ts";
import { 
  Loader2, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  ArrowRight,
  Plus
} from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { format } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function Dashboard() {
  const { user } = useAuth();
  const { data: metrics, isLoading: isMetricsLoading } = useDashboardMetrics();
  const { data: recentSubs, isLoading: isSubsLoading } = useSubscriptions(); // Fetch all for now, slice later

  // Only Admin sees full metrics
  const isAdmin = user?.role === "Admin";

  if (isMetricsLoading || isSubsLoading) {
    return (
      <div className="h-[50vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const statCards = [
    {
      title: "Active Subscriptions",
      value: metrics?.active || 0,
      icon: CheckCircle2,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      border: "border-emerald-200 dark:border-emerald-500/20"
    },
    {
      title: "Pending Approval",
      value: metrics?.pendingApproval || 0,
      icon: Clock,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      border: "border-amber-200 dark:border-amber-500/20"
    },
    {
      title: "Expiring Soon",
      value: metrics?.upcomingRenewals || 0,
      icon: AlertCircle,
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      border: "border-orange-200 dark:border-orange-500/20"
    },
    {
      title: "Expired",
      value: metrics?.expired || 0,
      icon: TrendingUp, // Using trending up ironically or just as a placeholder
      color: "text-red-500",
      bg: "bg-red-500/10",
      border: "border-red-200 dark:border-red-500/20"
    },
  ];

  const chartData = [
    { name: 'Active', value: metrics?.active || 0, color: '#10b981' },
    { name: 'Pending', value: metrics?.pendingApproval || 0, color: '#f59e0b' },
    { name: 'Expiring', value: metrics?.upcomingRenewals || 0, color: '#f97316' },
    { name: 'Expired', value: metrics?.expired || 0, color: '#ef4444' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-foreground">Dashboard</h2>
          <p className="text-muted-foreground mt-1">
            Overview of subscription performance and status.
          </p>
        </div>
        {!isAdmin && (
          <Link href="/subscriptions">
            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25">
              <Plus className="w-4 h-4 mr-2" />
              New Subscription
            </Button>
          </Link>
        )}
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <Card key={i} className={`dashboard-card border-l-4 ${stat.border}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                  <p className="text-3xl font-bold font-display mt-2">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.bg}`}>
                  <stat.icon className={`w-6 h-6 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Activity Table */}
        <Card className="lg:col-span-2 dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-medium">Recent Subscriptions</CardTitle>
            <Link href="/subscriptions">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-primary">
                View All <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50 rounded-lg">
                  <tr>
                    <th className="px-4 py-3 rounded-l-lg">Product</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 rounded-r-lg text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentSubs?.slice(0, 5).map((sub) => (
                    <tr key={sub.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium">{sub.productName}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {sub.clientName || "Unknown Client"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {new Intl.NumberFormat('en-US', { style: 'currency', currency: sub.currency }).format(Number(sub.amount))}
                      </td>
                    </tr>
                  ))}
                  {(!recentSubs || recentSubs.length === 0) && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                        No recent subscriptions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Analytics Chart */}
        <Card className="dashboard-card">
          <CardHeader>
            <CardTitle className="text-lg font-medium">Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis 
                    dataKey="name" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    stroke="#888888"
                  />
                  <YAxis 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    stroke="#888888"
                  />
                  <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
