import {
  usersListResponseSchema,
  type UsersListQuery,
  type UsersListResponse,
} from "@alexa-medika/shared";
import { getPublicApiBaseUrl } from "@/lib/auth-client";

export type UsersApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; aborted?: boolean; status?: number; code?: string; message: string };

export type UsersListResult = UsersApiResult<UsersListResponse>;

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export async function fetchUsers(
  query: Partial<UsersListQuery> = {},
  signal?: AbortSignal,
): Promise<UsersListResult> {
  const params = new URLSearchParams();
  if (query.page !== undefined) {
    params.set("page", String(query.page));
  }
  if (query.pageSize !== undefined) {
    params.set("pageSize", String(query.pageSize));
  }
  if (query.search) {
    params.set("search", query.search);
  }
  if (query.office) {
    params.set("office", query.office);
  }

  const search = params.toString();
  const url = `${getPublicApiBaseUrl()}/api/v1/users${search ? `?${search}` : ""}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      credentials: "include",
      signal,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
      const fallbackMessage =
        response.status === 401
          ? "Your session has expired. Please sign in again."
          : response.status === 403
            ? "You do not have permission to view users."
            : "Failed to load users. Please try again.";
      return {
        ok: false,
        status: response.status,
        code: payload?.error?.code,
        message: payload?.error?.message ?? fallbackMessage,
      };
    }

    const json: unknown = await response.json().catch(() => null);
    const parsed = usersListResponseSchema.safeParse(json);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Received an unexpected users response. Please try again.",
      };
    }

    return { ok: true, data: parsed.data };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    return {
      ok: false,
      message: "Unable to reach the user management server. Please try again.",
    };
  }
}
