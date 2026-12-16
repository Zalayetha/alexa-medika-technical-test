import type { LoginInput } from "@alexa-medika/shared";

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export type LoginResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: LoginFieldErrors };

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ path?: string; message?: string }>;
  };
}

const NETWORK_ERROR_MESSAGE = "Unable to reach the authentication server. Please try again.";

export function getPublicApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL;
  const baseUrl =
    typeof configured === "string" && configured.trim().length > 0
      ? configured.trim()
      : "http://localhost:3001";
  return baseUrl.replace(/\/+$/, "");
}

export async function loginWithPassword(input: LoginInput): Promise<LoginResult> {
  try {
    const response = await fetch(`${getPublicApiBaseUrl()}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (response.ok) {
      return { ok: true };
    }

    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    const fallbackMessage =
      response.status === 401 ? "Invalid email or password" : "Sign in failed. Please try again.";
    const message = payload?.error?.message ?? fallbackMessage;
    const fieldErrors: LoginFieldErrors = {};

    for (const detail of payload?.error?.details ?? []) {
      if (detail.path === "email" && detail.message) {
        fieldErrors.email = detail.message;
      } else if (detail.path === "password" && detail.message) {
        fieldErrors.password = detail.message;
      }
    }

    return {
      ok: false,
      message,
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
    };
  } catch {
    return {
      ok: false,
      message: NETWORK_ERROR_MESSAGE,
    };
  }
}

export type LogoutResult = { ok: true } | { ok: false; message: string };

export async function logoutSession(): Promise<LogoutResult> {
  try {
    const response = await fetch(`${getPublicApiBaseUrl()}/api/v1/auth/logout`, {
      method: "POST",
      credentials: "include",
    });

    if (response.ok) {
      return { ok: true };
    }

    return {
      ok: false,
      message: "Sign out failed. Please try again.",
    };
  } catch {
    return {
      ok: false,
      message: NETWORK_ERROR_MESSAGE,
    };
  }
}
