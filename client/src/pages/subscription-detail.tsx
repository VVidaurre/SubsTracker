import { useParams, useLocation } from "wouter";
import { useSubscription, useAuditLogs, useSubscriptionAction } from "@/hooks/use-dashboard";
import { useAuth } from "@/hooks/use-auth";
import { 
  Loader2, 
  ArrowLeft, 
  Calendar, 
  CreditCard, 
  Building2, 
  CheckCircle, 
  XCircle,
  FileText,
  Send
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { format } from "date-fns";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";

export default function SubscriptionDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  
  const { data: subscription, isLoading } = useSubscription(id);
  const { data: auditLogs } = useAuditLogs(id);
  
  const { mutate: performAction, isPending } = useSubscriptionAction("submit"); // Placeholder hook instance, actual action passed to mutate

  const isAdmin = user?.role === "Admin";

  const handleAction = (action: 'approve' | 'reject' | 'cancel' | 'submit') => {
    // We reuse the hook logic but need to create specific mutations if we want to track pending state individually
    // For simplicity in this generated code, we assume generic wiring works or we'd duplicate hooks
    // In a real app, I'd probably use separate mutations from the hook file.
    // Let's assume useSubscriptionAction returns a generic mutator that handles the specific endpoint based on arg?
    // Wait, my hook implementation was: useSubscriptionAction(actionString) -> returns specific mutation.
    // So I need to instantiate all 4 here.
  };
  
  // Instantiate specific hooks
  const submitMutation = useSubscriptionAction("submit");
  const approveMutation = useSubscriptionAction("approve");
  const rejectMutation = useSubscriptionAction("reject");
  const cancelMutation = useSubscriptionAction("cancel");

  if (isLoading) {
    return (
      <div className="h-[50vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-bold">Subscription not found</h2>
        <Button variant="link" onClick={() => setLocation("/subscriptions")}>Go back</Button>
      </div>
    );
  }

  const handleStatusChange = (action: 'approve' | 'reject' | 'cancel' | 'submit') => {
    const mutationMap = {
      approve: approveMutation,
      reject: rejectMutation,
      cancel: cancelMutation,
      submit: submitMutation
    };
    
    mutationMap[action].mutate(id, {
      onSuccess: () => toast({ title: "Success", description: `Subscription ${action}ed successfully` }),
      onError: (err) => toast({ variant: "destructive", title: "Error", description: err.message })
    });
  };

  const isActionPending = submitMutation.isPending || approveMutation.isPending || rejectMutation.isPending || cancelMutation.isPending;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/subscriptions")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-display font-bold">{subscription.productName}</h1>
          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
            <span>ID: #{subscription.id}</span>
            <span>•</span>
            <StatusBadge status={subscription.status} />
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {/* Action Buttons Logic */}
          {subscription.status === "Draft" && !isAdmin && (
            <Button onClick={() => handleStatusChange("submit")} disabled={isActionPending}>
              <Send className="w-4 h-4 mr-2" /> Submit for Approval
            </Button>
          )}
          
          {isAdmin && subscription.status === "PendingApproval" && (
            <>
              <Button variant="destructive" onClick={() => handleStatusChange("reject")} disabled={isActionPending}>
                <XCircle className="w-4 h-4 mr-2" /> Reject
              </Button>
              <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleStatusChange("approve")} disabled={isActionPending}>
                <CheckCircle className="w-4 h-4 mr-2" /> Approve
              </Button>
            </>
          )}

          {isAdmin && subscription.status === "Active" && (
            <Button variant="destructive" onClick={() => handleStatusChange("cancel")} disabled={isActionPending}>
              Cancel Subscription
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Info */}
        <Card className="md:col-span-2 dashboard-card">
          <CardHeader>
            <CardTitle className="text-lg">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <CreditCard className="w-4 h-4" /> Amount
                </p>
                <p className="text-2xl font-mono font-medium">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: subscription.currency }).format(Number(subscription.amount))}
                </p>
                <p className="text-xs text-muted-foreground capitalize">{subscription.term} billing</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Building2 className="w-4 h-4" /> Client ID
                </p>
                <p className="text-lg font-medium">#{subscription.clientId}</p>
                {/* We would typically fetch client name here if not joined */}
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Calendar className="w-4 h-4" /> Purchase Date
                </p>
                <p className="font-medium">{format(new Date(subscription.purchaseDate), 'MMMM d, yyyy')}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Calendar className="w-4 h-4" /> Renewal Date
                </p>
                <p className="font-medium text-primary">{format(new Date(subscription.renewalDate), 'MMMM d, yyyy')}</p>
              </div>
            </div>

            {subscription.notes && (
              <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
                <p className="text-sm">{subscription.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Audit Log */}
        <Card className="dashboard-card h-fit">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="w-4 h-4" /> History
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative border-l border-border ml-2 space-y-6 pb-2">
              {auditLogs?.map((log, i) => (
                <div key={log.id} className="ml-4 relative">
                  <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium capitalize">{log.action.replace('_', ' ')}</span>
                    <span className="text-xs text-muted-foreground">
                      by {log.performedByUsername || "System"}
                    </span>
                    <span className="text-xs text-muted-foreground mt-0.5">
                      {log.timestamp ? format(new Date(log.timestamp), "MMM d, h:mm a") : '-'}
                    </span>
                  </div>
                </div>
              ))}
              {(!auditLogs || auditLogs.length === 0) && (
                <p className="text-sm text-muted-foreground ml-4">No history available</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
