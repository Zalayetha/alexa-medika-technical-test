import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export type ApiErrorCode = "VALIDATION_ERROR" | "UNAUTHORIZED" | "FORBIDDEN";

export interface ValidationIssue {
  path: string;
  message: string;
}

export function jsonError(
  c: Context,
  status: ContentfulStatusCode,
  code: ApiErrorCode,
  message: string,
  details?: ValidationIssue[],
) {
  return c.json(
    {
      error: details ? { code, message, details } : { code, message },
    },
    status,
  );
}
