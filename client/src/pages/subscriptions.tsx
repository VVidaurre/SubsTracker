import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useSubscriptions, useCreateSubscription, useClients } from "@/hooks/use-dashboard";
import { 
  Loader2, 
  Plus, 
  Search, 
  Filter, 
  Eye,
  Calendar as CalendarIcon
} from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSubscriptionSchema } from "@shared/schema";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// --- Form Component ---
function CreateSubscriptionForm({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { data: clients } = useClients();
  const { mutate: createSubscription, isPending } = useCreateSubscription();
  const { toast } = useToast();

  const isAdmin = user?.role === "Admin";
  
  // Custom schema to coerce strings/dates
  const formSchema = insertSubscriptionSchema.extend({
    amount: z.coerce.number().min(0.01, "Amount must be positive"),
    clientId: z.coerce.number(),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      productName: "",
      term: "monthly",
      amount: 0,
      currency: "USD",
      status: "Draft",
      notes: "",
      clientId: user?.clientId || undefined,
    }
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    // Manually ensure purchaseDate and renewalDate are strings if they aren't already
    // The form handles them as Dates via Calendar, we need to format them for API
    const payload = {
      ...data,
      purchaseDate: data.purchaseDate ? format(new Date(data.purchaseDate), 'yyyy-MM-dd') : "",
      renewalDate: data.renewalDate ? format(new Date(data.renewalDate), 'yyyy-MM-dd') : "",
    };

    createSubscription(payload, {
      onSuccess: () => {
        toast({ title: "Success", description: "Subscription created successfully" });
        onClose();
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
      {isAdmin && (
        <div className="space-y-2">
          <Label>Client</Label>
          <Select 
            onValueChange={(val) => form.setValue("clientId", parseInt(val))}
            defaultValue={form.getValues("clientId")?.toString()}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select a client" />
            </SelectTrigger>
            <SelectContent>
              {clients?.map(client => (
                <SelectItem key={client.id} value={client.id.toString()}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {form.formState.errors.clientId && (
            <p className="text-xs text-destructive">{form.formState.errors.clientId.message}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Product Name</Label>
          <Input {...form.register("productName")} placeholder="e.g. Enterprise License" />
          {form.formState.errors.productName && (
            <p className="text-xs text-destructive">{form.formState.errors.productName.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label>Term</Label>
          <Select 
            onValueChange={(val: any) => form.setValue("term", val)}
            defaultValue="monthly"
          >
            <SelectTrigger>
              <SelectValue placeholder="Select term" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="quarterly">Quarterly</SelectItem>
              <SelectItem value="yearly">Yearly</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Purchase Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full pl-3 text-left font-normal",
                  !form.watch("purchaseDate") && "text-muted-foreground"
                )}
              >
                {form.watch("purchaseDate") ? (
                  format(new Date(form.watch("purchaseDate")), "PPP")
                ) : (
                  <span>Pick a date</span>
                )}
                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={form.watch("purchaseDate") ? new Date(form.watch("purchaseDate")) : undefined}
                onSelect={(date) => {
                  if (date) form.setValue("purchaseDate", format(date, "yyyy-MM-dd"));
                }}
                disabled={(date) =>
                  date > new Date("2100-01-01") || date < new Date("1900-01-01")
                }
                initialFocus
              />
            </PopoverContent>
          </Popover>
          {form.formState.errors.purchaseDate && (
            <p className="text-xs text-destructive">{form.formState.errors.purchaseDate.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Renewal Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full pl-3 text-left font-normal",
                  !form.watch("renewalDate") && "text-muted-foreground"
                )}
              >
                {form.watch("renewalDate") ? (
                  format(new Date(form.watch("renewalDate")), "PPP")
                ) : (
                  <span>Pick a date</span>
                )}
                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={form.watch("renewalDate") ? new Date(form.watch("renewalDate")) : undefined}
                onSelect={(date) => {
                  if (date) form.setValue("renewalDate", format(date, "yyyy-MM-dd"));
                }}
                disabled={(date) =>
                  date > new Date("2100-01-01") || date < new Date("1900-01-01")
                }
                initialFocus
              />
            </PopoverContent>
          </Popover>
          {form.formState.errors.renewalDate && (
            <p className="text-xs text-destructive">{form.formState.errors.renewalDate.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Amount</Label>
          <Input type="number" step="0.01" {...form.register("amount")} />
          {form.formState.errors.amount && (
            <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label>Currency</Label>
          <Input {...form.register("currency")} placeholder="USD" />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Notes</Label>
        <Input {...form.register("notes")} placeholder="Optional notes" />
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating..." : "Create Subscription"}
        </Button>
      </div>
    </form>
  );
}

// --- Main Page Component ---
export default function SubscriptionsPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data: subscriptions, isLoading } = useSubscriptions();

  const filteredSubscriptions = subscriptions?.filter(sub => 
    sub.productName.toLowerCase().includes(search.toLowerCase()) || 
    sub.clientName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold">Subscriptions</h2>
          <p className="text-muted-foreground mt-1">Manage and track all subscription records.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25">
              <Plus className="w-4 h-4 mr-2" />
              New Subscription
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Create Subscription</DialogTitle>
              <DialogDescription>
                Add a new subscription record. It will start in 'Draft' status.
              </DialogDescription>
            </DialogHeader>
            <CreateSubscriptionForm onClose={() => setIsCreateOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search subscriptions..." 
            className="pl-9 bg-card" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" className="gap-2">
          <Filter className="w-4 h-4" />
          Filter
        </Button>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border border-border/50 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                <tr>
                  <th className="px-6 py-4 font-medium">Product</th>
                  <th className="px-6 py-4 font-medium">Client</th>
                  <th className="px-6 py-4 font-medium">Term</th>
                  <th className="px-6 py-4 font-medium">Renewal Date</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium text-right">Amount</th>
                  <th className="px-6 py-4 font-medium text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredSubscriptions?.map((sub) => (
                  <tr key={sub.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4 font-medium text-foreground">
                      {sub.productName}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {sub.clientName || "Unknown"}
                    </td>
                    <td className="px-6 py-4 capitalize text-muted-foreground">
                      {sub.term}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {format(new Date(sub.renewalDate), 'MMM d, yyyy')}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-foreground">
                      {new Intl.NumberFormat('en-US', { style: 'currency', currency: sub.currency }).format(Number(sub.amount))}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Link href={`/subscriptions/${sub.id}`}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/10 hover:text-primary">
                          <Eye className="w-4 h-4" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredSubscriptions?.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      No subscriptions found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
