import { userSummarySchema, type UserSummary } from "@alexa-medika/shared";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

export const DEFAULT_AUTH_REDIRECT = "/dashboard";

export function sanitizeRedirect(value: unknown): string {
  if (typeof value !== "string") {
    return DEFAULT_AUTH_REDIRECT;
  }

  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed === "/login" ||
    trimmed.startsWith("/login/") ||
    trimmed.startsWith("/login?")
  ) {
    return DEFAULT_AUTH_REDIRECT;
  }

  return trimmed;
}

export const getSessionServerFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<UserSummary | null> => {
    const cookie = getRequestHeader("cookie");
    if (!cookie) {
      return null;
    }

    const apiBaseUrl = (process.env.API_INTERNAL_URL ?? "http://localhost:3001").replace(
      /\/+$/,
      "",
    );

    try {
      const response = await fetch(`${apiBaseUrl}/api/v1/auth/me`, {
        method: "GET",
        headers: { cookie },
      });

      if (!response.ok) {
        return null;
      }

      const body: unknown = await response.json();
      if (typeof body !== "object" || body === null || !("user" in body)) {
        return null;
      }

      const parsed = userSummarySchema.safeParse(body.user);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  },
);
