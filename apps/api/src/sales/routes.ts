import type { Database } from "@alexa-medika/db";
import { salesListQuerySchema, salesSummaryQuerySchema } from "@alexa-medika/shared";
import { type Context, Hono } from "hono";
import { jsonError } from "../auth/errors";
import { type AuthEnv, createRequireAuth, requirePermission } from "../auth/middleware";
import { getSalesList } from "./list";
import { getSalesSummary } from "./summary";

function respondQueryValidationError(
  c: Context,
  issues: ReadonlyArray<{ path: (string | number)[]; message: string }>,
) {
  const details = issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
  return jsonError(
    c,
    400,
    "VALIDATION_ERROR",
    details[0]?.message ?? "Invalid query parameters",
    details,
  );
}

export function createSalesRoutes(db: Database, jwtSecret: string) {
  const salesRoutes = new Hono<AuthEnv>();
  const requireAuth = createRequireAuth(db, jwtSecret);

  salesRoutes.get("/", requireAuth, requirePermission("canViewTable"), async (c) => {
    const parsed = salesListQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      return respondQueryValidationError(c, parsed.error.issues);
    }

    const result = await getSalesList(db, c.get("user").id, parsed.data);
    return c.json(result, 200);
  });

  salesRoutes.get("/summary", requireAuth, requirePermission("canViewCharts"), async (c) => {
    const parsed = salesSummaryQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      return respondQueryValidationError(c, parsed.error.issues);
    }

    const summary = await getSalesSummary(db, c.get("user").id, parsed.data);
    return c.json(summary, 200);
  });

  return salesRoutes;
}
