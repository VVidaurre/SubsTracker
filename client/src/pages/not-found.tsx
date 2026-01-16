import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
      <div className="text-center space-y-6 max-w-md">
        <div className="w-24 h-24 bg-destructive/10 rounded-full flex items-center justify-center mx-auto text-destructive">
          <AlertCircle className="w-12 h-12" />
        </div>
        
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground">404</h1>
          <p className="text-xl font-medium text-muted-foreground mt-2">Page Not Found</p>
          <p className="text-sm text-muted-foreground mt-4">
            The page you are looking for doesn't exist or has been moved.
          </p>
        </div>

        <Link href="/">
          <Button size="lg" className="w-full">
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}
