import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { LoginForm } from "@/components/login-form";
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
  const router = useRouter();
  const { redirect: redirectTarget } = Route.useSearch();

  async function handleLoginSuccess() {
    const destination = redirectTarget ?? DEFAULT_AUTH_REDIRECT;
    await router.invalidate();
    await router.navigate({ href: destination });
  }

  return <LoginForm onSuccess={handleLoginSuccess} />;
}
