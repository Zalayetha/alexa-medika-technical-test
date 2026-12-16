import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Pool } from "pg";
import { createDb } from "./index";

const VALID_PG_IDENT = /^[a-z_][a-z0-9_]*$/;

function resolveAppRoleCredentials(): { username: string; password: string } {
  const envUser = process.env.POSTGRES_APP_USER;
  const envPassword = process.env.POSTGRES_APP_PASSWORD;

  if (envUser && envPassword) {
    return { username: envUser, password: envPassword };
  }

  if (process.env.DATABASE_URL) {
    const parsed = new URL(process.env.DATABASE_URL);
    if (parsed.username && parsed.password) {
      return {
        username: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
      };
    }
  }

  return {
    username: envUser ?? "alexa_app",
    password: envPassword ?? "alexa_app_password",
  };
}

function escapeSqlLiteral(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

export async function provisionAppRole(pool: Pool): Promise<void> {
  const { username, password } = resolveAppRoleCredentials();

  if (!VALID_PG_IDENT.test(username)) {
    throw new Error(`Invalid PostgreSQL role name: "${username}".`);
  }

  const quotedRole = `"${username}"`;
  const passwordLiteral = escapeSqlLiteral(password);
  const roleLiteral = escapeSqlLiteral(username);

  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${roleLiteral}) THEN
        EXECUTE 'CREATE ROLE ${quotedRole} LOGIN PASSWORD ' || ${escapeSqlLiteral(passwordLiteral)} ||
          ' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS';
      ELSE
        EXECUTE 'ALTER ROLE ${quotedRole} LOGIN PASSWORD ' || ${escapeSqlLiteral(passwordLiteral)} ||
          ' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS';
      END IF;
    END
    $$;
  `);

  await pool.query(`GRANT USAGE ON SCHEMA public TO ${quotedRole};`);
  await pool.query(`GRANT SELECT ON TABLE "offices", "sales" TO ${quotedRole};`);
  await pool.query(
    `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "users", "user_offices" TO ${quotedRole};`,
  );
}

export async function runMigrations(connectionString: string): Promise<void> {
  const { db, pool } = createDb(connectionString);
  const migrationsFolder = path.resolve(import.meta.dirname, "../drizzle");

  try {
    await migrate(db, { migrationsFolder });
    await provisionAppRole(pool);
  } finally {
    await pool.end();
  }
}

async function main() {
  const connectionString = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required to run migrations.");
  }

  await runMigrations(connectionString);
  console.log("Database migrations and app role provisioning completed.");
}

const isDirectExecution =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error("Migration failed:", error);
    process.exit(1);
  });
}
