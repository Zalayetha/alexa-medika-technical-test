import { createFileRoute } from "@tanstack/react-router";
import { ComponentLibraryView } from "@/components/component-library-view";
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

  return <ComponentLibraryView />;
}
