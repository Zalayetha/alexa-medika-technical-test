import type { Database } from "@alexa-medika/db";
import { salesSummaryQuerySchema } from "@alexa-medika/shared";
import { Hono } from "hono";
import { jsonError } from "../auth/errors";
import { type AuthEnv, createRequireAuth, requirePermission } from "../auth/middleware";
import { getSalesSummary } from "./summary";

export function createSalesRoutes(db: Database, jwtSecret: string) {
  const salesRoutes = new Hono<AuthEnv>();
  const requireAuth = createRequireAuth(db, jwtSecret);

  salesRoutes.get("/summary", requireAuth, requirePermission("canViewCharts"), async (c) => {
    const parsed = salesSummaryQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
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

    const summary = await getSalesSummary(db, c.get("user").id, parsed.data);
    return c.json(summary, 200);
  });

  return salesRoutes;
}
