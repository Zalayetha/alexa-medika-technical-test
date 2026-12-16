import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@alexa-medika/ui";

export function LoginShell() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center p-6">
      <Card className="w-full">
        <CardHeader className="text-center">
          <CardTitle>
            <h1 className="text-2xl font-bold tracking-tight">Alexa Medika Dashboard</h1>
          </CardTitle>
          <CardDescription>Sign in with your account to access the dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-center text-sm text-muted-foreground">
            Authentication required to continue.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
