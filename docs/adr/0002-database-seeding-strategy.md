# 0002: Database Seeding Strategy

- Date: 2026-12-16
- Status: accepted

## Context

Evaluators must be able to run Alexa Medika Dashboard using either:
1. **Docker / Drizzle (default)**: automated migrations and programmatic seeding on startup or via CLI.
2. **Manual SQL import**: importing a standalone `.sql` file directly into PostgreSQL.

Both paths must produce the exact same schema, RLS policies, 4 test users (with valid `argon2` password hashes), office assignments, and sample sales data across Jakarta and Surabaya. Additionally, seeding must work alongside `FORCE ROW LEVEL SECURITY` on `sales` and be safe to re-run on container restarts.

## Decision

Treat **Drizzle migrations + `packages/db/src/seed.ts`** as the single source of truth, and generate **`database/alexa_medika.sql`** directly from a freshly migrated and seeded PostgreSQL instance.

### Seeded Data (all 4 tables from ADR-0001)
1. **`offices`**: `jakarta` (Jakarta) and `surabaya` (Surabaya) with deterministic UUIDs.
2. **`users`**: 4 test accounts matching the PRD Roles & Access matrix, using `argon2` password hashes:
   - User 1 (Superadmin): all 4 permissions
   - User 2: `allow_dashboard_chart` only
   - User 3: `allow_dashboard_table` only
   - User 4: `allow_dashboard_chart`, `allow_dashboard_table`, `allow_component_library`
3. **`user_offices`**:
   - User 1 & User 4 → Jakarta + Surabaya
   - User 2 → Jakarta only
   - User 3 → Surabaya only
4. **`sales`**: deterministic medical sales records distributed across Jakarta and Surabaya over multiple dates and categories so both charts and the data table render meaningful data and RLS isolation is immediately verifiable.

### Execution & Sync Rules
- **Privileged role**: `packages/db/src/migrate.ts` and `packages/db/src/seed.ts` connect via `DATABASE_MIGRATION_URL` (`POSTGRES_USER`), never `DATABASE_URL` (`POSTGRES_APP_USER`), because `sales` enforces `FORCE ROW LEVEL SECURITY`.
- **Idempotency**: `seed.ts` uses deterministic UUIDs and `ON CONFLICT DO NOTHING` across `offices`, `users`, `user_offices`, and `sales`, so repeated runs (e.g. `docker compose up`) never fail or duplicate rows.
- **Standalone raw `.sql` (`database/alexa_medika.sql`)**: Testers can skip Drizzle completely and run `database/alexa_medika.sql` directly in PostgreSQL (`psql`, DBeaver, pgAdmin, etc.) to create the full schema, restricted app role (`alexa_app`) + grants, RLS policies, and all seeded data (`INSERT` statements for `offices`, `users`, `user_offices`, and `sales`).
- **Keeping `.sql` in sync**: `database/alexa_medika.sql` is generated from a freshly migrated and seeded database (`pg_dump --inserts --no-owner` combined with the idempotent `alexa_app` role/grant preamble) rather than hand-edited, so both paths always stay identical. Whenever migrations or `seed.ts` change, `database/alexa_medika.sql` is regenerated.

## Considered Options

- **Hand-maintained `.sql` file alongside `seed.ts`**: Rejected because schema changes, RLS policies, or `argon2` hashes will easily drift between the two files.
- **SQL-only seeding (no Drizzle seed script)**: Rejected because the PRD requires Drizzle programmatic seeding as the default path and TypeScript keeps test fixtures type-checked against `packages/db/src/schema.ts`.
- **Randomly generated dummy sales on each seed run**: Rejected because non-deterministic data makes E2E assertions and manual RLS verification flaky and causes `database/alexa_medika.sql` to differ from Drizzle-seeded runs.

## Consequences

- Both setup paths (Drizzle and manual `.sql` import) share identical `argon2` hashes, UUIDs, and row counts.
- `docker compose up` can safely run `migrate` + `seed` on every startup without wiping user-created accounts.
- Any PR that modifies Drizzle migrations or `seed.ts` must also regenerate `database/alexa_medika.sql`.
