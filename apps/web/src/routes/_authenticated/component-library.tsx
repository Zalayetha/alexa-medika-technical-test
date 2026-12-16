import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonView } from "@/components/coming-soon-view";
import { ForbiddenView } from "@/components/forbidden-view";

export const Route = createFileRoute("/_authenticated/component-library")({
  beforeLoad: ({ context }) => ({
    authorized: context.user.permissions.canViewComponentLibrary,
  }),
  component: ComponentLibraryPage,
});

function ComponentLibraryPage() {
  const { authorized } = Route.useRouteContext();
  if (!authorized) {
    return <ForbiddenView section="Component Library" />;
  }

  return (
    <ComingSoonView
      title="Component Library"
      description="Shared ShadCN UI components used across Alexa Medika Dashboard."
    />
  );
}
