import { useState } from "react";
import { useClients, useCreateClient } from "@/hooks/use-dashboard";
import { Loader2, Plus, Users, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertClientSchema } from "@shared/schema";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";

function CreateClientForm({ onClose }: { onClose: () => void }) {
  const { mutate: createClient, isPending } = useCreateClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof insertClientSchema>>({
    resolver: zodResolver(insertClientSchema),
    defaultValues: {
      name: "",
      email: "",
      segment: "SMB",
    }
  });

  const onSubmit = (data: z.infer<typeof insertClientSchema>) => {
    createClient(data, {
      onSuccess: () => {
        toast({ title: "Success", description: "Client created successfully" });
        onClose();
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
      <div className="space-y-2">
        <Label>Company Name</Label>
        <Input {...form.register("name")} placeholder="Acme Inc." />
        {form.formState.errors.name && (
          <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label>Email Contact</Label>
        <Input type="email" {...form.register("email")} placeholder="contact@acme.com" />
        {form.formState.errors.email && (
          <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label>Segment</Label>
        <Select 
          onValueChange={(val: any) => form.setValue("segment", val)}
          defaultValue="SMB"
        >
          <SelectTrigger>
            <SelectValue placeholder="Select segment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Enterprise">Enterprise</SelectItem>
            <SelectItem value="SMB">SMB</SelectItem>
            <SelectItem value="Individual">Individual</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating..." : "Create Client"}
        </Button>
      </div>
    </form>
  );
}

export default function ClientsPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const { data: clients, isLoading } = useClients();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold">Clients</h2>
          <p className="text-muted-foreground mt-1">Manage client organizations and segments.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25">
              <Plus className="w-4 h-4 mr-2" />
              Add Client
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Client</DialogTitle>
              <DialogDescription>Create a new client organization profile.</DialogDescription>
            </DialogHeader>
            <CreateClientForm onClose={() => setIsCreateOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="h-[40vh] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clients?.map((client) => (
            <Card key={client.id} className="dashboard-card hover:border-primary/50 cursor-pointer group">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="p-3 bg-primary/10 rounded-xl text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-300">
                    <Building className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-medium px-2 py-1 bg-muted rounded-full text-muted-foreground border border-border">
                    {client.segment}
                  </span>
                </div>
                <h3 className="text-lg font-bold font-display mt-4 group-hover:text-primary transition-colors">
                  {client.name}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{client.email}</p>
                <div className="mt-4 pt-4 border-t border-border flex items-center text-xs text-muted-foreground">
                  <Users className="w-3 h-3 mr-1" />
                  <span>ID: #{client.id}</span>
                </div>
              </CardContent>
            </Card>
          ))}
          {clients?.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              No clients found. Add your first client to get started.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
