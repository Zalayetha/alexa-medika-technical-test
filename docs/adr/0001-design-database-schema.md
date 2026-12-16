# 0001: Design Database Schema

- Date: 2026-12-16
- Status: accepted

## Context

Alexa Medika Dashboard needs a PostgreSQL schema that supports:
- Email/password authentication (`argon2` hashes) and the fixed 4-flag RBAC matrix (`dashboard_chart`, `dashboard_table`, `component_library`, `user_management`).
- Multi-office data isolation (Jakarta, Surabaya) enforced at the database layer via PostgreSQL Row-Level Security (RLS) using a per-transaction `app.user_id` session variable and a restricted runtime DB role.
- Dashboard charts and a data table backed by realistic medical sales data, while keeping queries and Drizzle + manual `.sql` seeding straightforward.

## Decision

Use a 4-table normalized schema (`offices`, `users`, `user_offices`, `sales`) with consistent `uuid` primary keys (`id`, defaulting to PostgreSQL 18 `uuidv7()`) and RLS enforced directly on `sales`.

### `offices`
- `id` (`uuid`, PK)
- `code` (`text`, UNIQUE, NOT NULL — e.g. `jakarta`, `surabaya`)
- `name` (`text`, NOT NULL — e.g. `Jakarta`, `Surabaya`)
- `created_at` (`timestamptz`, NOT NULL)

### `users`
- `id` (`uuid`, PK)
- `email` (`text`, UNIQUE, NOT NULL)
- `password_hash` (`text`, NOT NULL)
- `allow_dashboard_chart` (`boolean`, NOT NULL, default `false`)
- `allow_dashboard_table` (`boolean`, NOT NULL, default `false`)
- `allow_component_library` (`boolean`, NOT NULL, default `false`)
- `allow_user_management` (`boolean`, NOT NULL, default `false`)
- `created_at` (`timestamptz`, NOT NULL)
- `updated_at` (`timestamptz`, NOT NULL)

### `user_offices`
- `user_id` (`uuid`, FK → `users.id` ON DELETE CASCADE)
- `office_id` (`uuid`, FK → `offices.id` ON DELETE CASCADE)
- Composite PK `(user_id, office_id)`

### `sales`
- `id` (`uuid`, PK)
- `office_id` (`uuid`, FK → `offices.id`, NOT NULL)
- `product_name` (`text`, NOT NULL)
- `category` (`text`, NOT NULL)
- `quantity` (`integer`, NOT NULL, `CHECK (quantity > 0)`)
- `unit_price` (`integer`, NOT NULL, `CHECK (unit_price >= 0)` — IDR)
- `discount` (`integer`, NOT NULL, default `0`, `CHECK (discount >= 0)` — fixed IDR amount)
- `total` (`integer`, `GENERATED ALWAYS AS (quantity * unit_price - discount) STORED`)
- `sold_at` (`timestamptz`, NOT NULL)
- `created_at` (`timestamptz`, NOT NULL)

### Row-Level Security
`sales` has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`. The `SELECT` policy filters directly on `sales.office_id` via `user_offices`:

```sql
EXISTS (
  SELECT 1
  FROM user_offices uo
  WHERE uo.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    AND uo.office_id = sales.office_id
)
```

## Considered Options

- **Postgres `office` enum + `office[]` on `users` vs. `offices` + `user_offices` tables**: Kept normalized `offices` + `user_offices` so offices are first-class entities and adding new offices later doesn't require an `ALTER TYPE` migration.
- **Separate `products` + `sales` tables vs. single `sales` table**: Picked a single `sales` table with `office_id` directly on each row. This keeps dashboard queries simple, avoids duplicating products per office, and lets RLS filter `sales` without an extra join through `products`.
- **Normalized `roles`/`permissions` tables vs. boolean flags on `users`**: Picked boolean columns on `users` because the PRD defines a fixed 4-flag access matrix per user rather than dynamic role templates.

## Consequences

- Adding a new permission flag later requires a migration on `users`.
- Adding a new office is a data insert into `offices` rather than a schema migration, and `user_offices` keeps user-to-office assignments referentially intact.
- `sales.total` is database-generated, so application code cannot create inconsistent totals.
- `packages/shared` office types/schemas will align with `offices.code` (and/or `office_id`) when implementing the DB schema.
