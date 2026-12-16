import {
  userResponseSchema,
  usersListResponseSchema,
  type CreateUserInput,
  type UpdateUserInput,
  type UserSummary,
  type UsersListQuery,
  type UsersListResponse,
} from "@alexa-medika/shared";
import { getPublicApiBaseUrl } from "@/lib/auth-client";

export type UsersApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; aborted?: boolean; status?: number; code?: string; message: string };

export type UsersListResult = UsersApiResult<UsersListResponse>;
export type UserMutationResult = UsersApiResult<UserSummary>;
export type UserDeleteResult = UsersApiResult<null>;

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

async function extractErrorResult(
  response: Response,
  fallbackMessage: string,
): Promise<UsersApiResult<never>> {
  const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
  const statusFallback =
    response.status === 401
      ? "Your session has expired. Please sign in again."
      : response.status === 403
        ? "You do not have permission to manage users."
        : fallbackMessage;

  return {
    ok: false,
    status: response.status,
    code: payload?.error?.code,
    message: payload?.error?.message ?? statusFallback,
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
      return extractErrorResult(response, "Failed to load users. Please try again.");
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

async function mutateUser(
  path: string,
  method: "POST" | "PATCH",
  input: CreateUserInput | UpdateUserInput,
  fallbackMessage: string,
): Promise<UserMutationResult> {
  try {
    const response = await fetch(`${getPublicApiBaseUrl()}${path}`, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return extractErrorResult(response, fallbackMessage);
    }

    const json: unknown = await response.json().catch(() => null);
    const parsed = userResponseSchema.safeParse(json);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Received an unexpected user response. Please try again.",
      };
    }

    return { ok: true, data: parsed.data.user };
  } catch {
    return {
      ok: false,
      message: "Unable to reach the user management server. Please try again.",
    };
  }
}

export function createUser(input: CreateUserInput): Promise<UserMutationResult> {
  return mutateUser("/api/v1/users", "POST", input, "Failed to create user. Please try again.");
}

export function updateUser(userId: string, input: UpdateUserInput): Promise<UserMutationResult> {
  return mutateUser(
    `/api/v1/users/${userId}`,
    "PATCH",
    input,
    "Failed to update user. Please try again.",
  );
}

export async function deleteUser(userId: string): Promise<UserDeleteResult> {
  try {
    const response = await fetch(`${getPublicApiBaseUrl()}/api/v1/users/${userId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return extractErrorResult(response, "Failed to delete user. Please try again.");
    }

    return { ok: true, data: null };
  } catch {
    return {
      ok: false,
      message: "Unable to reach the user management server. Please try again.",
    };
  }
}
