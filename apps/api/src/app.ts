import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

export function createApp() {
  const app = new Hono();

  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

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

  app.route("/api/v1", v1);

  return app;
}
