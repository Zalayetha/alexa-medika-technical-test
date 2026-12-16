import { createFileRoute, redirect } from "@tanstack/react-router";
import { LoginShell } from "@/components/login-shell";
import { DEFAULT_AUTH_REDIRECT, getSessionServerFn, sanitizeRedirect } from "@/lib/auth";

interface LoginSearch {
  redirect?: string;
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => {
    if (typeof search.redirect !== "string") {
      return {};
    }
    return { redirect: sanitizeRedirect(search.redirect) };
  },
  beforeLoad: async ({ search }) => {
    const user = await getSessionServerFn();
    if (user) {
      throw redirect({ href: search.redirect ?? DEFAULT_AUTH_REDIRECT });
    }
  },
  component: LoginPage,
});

function LoginPage() {
  return <LoginShell />;
}
