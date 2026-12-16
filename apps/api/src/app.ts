import type { Database } from "@alexa-medika/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { createAuthRoutes } from "./auth/routes";

export interface CreateAppOptions {
  db: Database;
  jwtSecret: string;
  cookieSecure?: boolean;
  corsOrigin?: string;
}

export function createApp(options: CreateAppOptions) {
  const app = new Hono();

  const corsOrigin = options.corsOrigin ?? "http://localhost:3000";
  const cookieSecure = options.cookieSecure ?? true;

  app.use("*", logger());
  app.use(
    "/api/*",
    cors({
      origin: corsOrigin,
      credentials: true,
    }),
  );

  const v1 = new Hono();

  v1.get("/health", (c) => {
    return c.json({
      status: "ok",
      service: "alexa-medika-api",
      timestamp: new Date().toISOString(),
    });
  });

  v1.route(
    "/auth",
    createAuthRoutes(options.db, {
      jwtSecret: options.jwtSecret,
      cookieSecure,
    }),
  );

  app.route("/api/v1", v1);

  return app;
}
