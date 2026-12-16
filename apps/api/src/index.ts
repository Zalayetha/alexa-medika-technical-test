import { createDb } from "@alexa-medika/db";
import { serve } from "@hono/node-server";
import { createApp } from "./app";

const port = Number(process.env.API_PORT ?? 3001);
const databaseUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;

if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is required");
}

if (!jwtSecret) {
  throw new Error("JWT_SECRET environment variable is required");
}

const { db } = createDb(databaseUrl);
const app = createApp({
  db,
  jwtSecret,
  cookieSecure: process.env.COOKIE_SECURE !== "false",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
});

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`API server listening on http://localhost:${info.port}`);
  },
);
