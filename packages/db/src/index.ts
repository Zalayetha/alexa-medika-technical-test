import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export function createDbPool(connectionString: string) {
  return new Pool({ connectionString });
}

export function createDb(connectionString: string) {
  const pool = createDbPool(connectionString);
  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type Database = ReturnType<typeof createDb>["db"];
export * from "./schema";
