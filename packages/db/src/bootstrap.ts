import path from "node:path";
import { createDb } from "./index";
import { provisionAppRole, runMigrations } from "./migrate";
import { runSeed } from "./seed";

async function hasExistingSchema(connectionString: string): Promise<boolean> {
  const { pool } = createDb(connectionString);
  try {
    const result = await pool.query<{ users_table: string | null }>(
      "SELECT to_regclass('public.users') AS users_table",
    );
    const exists = result.rows[0]?.users_table !== null;
    if (exists) {
      await provisionAppRole(pool);
    }
    return exists;
  } finally {
    await pool.end();
  }
}

export async function runBootstrap(connectionString: string): Promise<void> {
  const initialized = await hasExistingSchema(connectionString);
  if (initialized) {
    console.log("Database schema already initialized (skipping Drizzle migrations and seed).");
    return;
  }

  await runMigrations(connectionString);
  await runSeed(connectionString);
  console.log("Database bootstrap completed (migrations and seed applied).");
}

async function main() {
  const connectionString = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_MIGRATION_URL or DATABASE_URL is required to bootstrap the database.",
    );
  }

  await runBootstrap(connectionString);
}

const isDirectExecution =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error("Database bootstrap failed:", error);
    process.exit(1);
  });
}
