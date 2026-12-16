import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@alexa-medika/ui";
import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

interface ForbiddenViewProps {
  section: string;
}

export function ForbiddenView({ section }: ForbiddenViewProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="justify-items-center space-y-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </div>
          <Badge variant="destructive">403 Forbidden</Badge>
          <CardTitle className="text-xl">
            <h1>Access Denied</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            You do not have permission to access {section}. Contact your administrator if you need
            access.
          </p>
          <Button asChild variant="outline">
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
