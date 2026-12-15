import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./index";

async function main() {
  const connectionString = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required to run migrations.");
  }

  const { db, pool } = createDb(connectionString);
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("Database migrations completed.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
