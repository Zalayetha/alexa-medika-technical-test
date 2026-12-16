import {
  salesListResponseSchema,
  salesSummaryResponseSchema,
  type SalesListQuery,
  type SalesListResponse,
  type SalesSummaryQuery,
  type SalesSummaryResponse,
} from "@alexa-medika/shared";
import { getPublicApiBaseUrl } from "@/lib/auth-client";

interface SafeParseSchema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

export type SalesApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; aborted?: boolean; message: string };

export type SalesSummaryResult = SalesApiResult<SalesSummaryResponse>;
export type SalesListResult = SalesApiResult<SalesListResponse>;

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

interface EndpointErrorMessages {
  forbidden: string;
  generic: string;
  invalidPayload: string;
  network: string;
}

async function fetchSalesEndpoint<T>(
  path: string,
  params: URLSearchParams,
  schema: SafeParseSchema<T>,
  messages: EndpointErrorMessages,
  signal?: AbortSignal,
): Promise<SalesApiResult<T>> {
  const search = params.toString();
  const url = `${getPublicApiBaseUrl()}${path}${search ? `?${search}` : ""}`;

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
            ? messages.forbidden
            : messages.generic;
      return {
        ok: false,
        message: payload?.error?.message ?? fallbackMessage,
      };
    }

    const json: unknown = await response.json().catch(() => null);
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      return {
        ok: false,
        message: messages.invalidPayload,
      };
    }

    return { ok: true, data: parsed.data };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    return {
      ok: false,
      message: messages.network,
    };
  }
}

export async function fetchSalesSummary(
  query: SalesSummaryQuery = {},
  signal?: AbortSignal,
): Promise<SalesSummaryResult> {
  const params = new URLSearchParams();
  if (query.office) {
    params.set("office", query.office);
  }
  if (query.category) {
    params.set("category", query.category);
  }
  if (query.from) {
    params.set("from", query.from);
  }
  if (query.to) {
    params.set("to", query.to);
  }

  return fetchSalesEndpoint(
    "/api/v1/sales/summary",
    params,
    salesSummaryResponseSchema,
    {
      forbidden: "You do not have permission to view sales analytics.",
      generic: "Failed to load sales analytics. Please try again.",
      invalidPayload: "Received an unexpected analytics response. Please try again.",
      network: "Unable to reach the analytics server. Please try again.",
    },
    signal,
  );
}

export async function fetchSalesList(
  query: Partial<SalesListQuery> = {},
  signal?: AbortSignal,
): Promise<SalesListResult> {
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
  if (query.category) {
    params.set("category", query.category);
  }
  if (query.sortBy) {
    params.set("sortBy", query.sortBy);
  }
  if (query.sortOrder) {
    params.set("sortOrder", query.sortOrder);
  }

  return fetchSalesEndpoint(
    "/api/v1/sales",
    params,
    salesListResponseSchema,
    {
      forbidden: "You do not have permission to view sales records.",
      generic: "Failed to load sales records. Please try again.",
      invalidPayload: "Received an unexpected sales list response. Please try again.",
      network: "Unable to reach the sales server. Please try again.",
    },
    signal,
  );
}
