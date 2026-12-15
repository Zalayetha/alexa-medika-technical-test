import { Button } from "@alexa-medika/ui";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Alexa Medika Dashboard</h1>
        <p className="text-muted-foreground">
          Project scaffold is ready. Login, Dashboard, Component Library, and User Management will
          be built next.
        </p>
      </div>
      <div className="flex gap-3">
        <Button type="button">Get Started</Button>
        <Button type="button" variant="outline">
          Component Library
        </Button>
      </div>
    </main>
  );
}
