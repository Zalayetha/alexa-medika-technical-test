# Alexa Medika Dashboard

Full-stack dashboard application for Alexa Medika with custom JWT authentication, server-enforced Role-Based Access Control (RBAC), and PostgreSQL Row-Level Security (RLS) scoped by office (`jakarta` / `surabaya`).

## Tech Stack

- **Web**: TanStack Start, React 19, Vite 8, Tailwind CSS v4, ShadCN UI (`apps/web`, `packages/ui`)
- **API**: Hono on Node.js (`apps/api`, `/api/v1`)
- **Database**: PostgreSQL 18 + Drizzle ORM (`packages/db`)
- **Monorepo & Tooling**: pnpm workspaces, Turborepo, oxlint, oxfmt, Husky, Vitest, Playwright, Docker Compose

## Quick Start (Docker Compose — Recommended)

No local Node.js, pnpm, or PostgreSQL installation is required.

```bash
cp .env.example .env
docker compose up --build
```

On startup, the `api` container waits for PostgreSQL health and automatically runs Drizzle migrations and idempotent seeding if the database is empty.

- **Web App**: `http://localhost:3000`
- **API Health**: `http://localhost:3001/api/v1/health`

### Seeded Test Accounts

Password for all 4 accounts: `Password123!`

| Email                        | Charts | Table | Component Library | User Management | Offices           |
| :--------------------------- | :----: | :---: | :---------------: | :-------------: | :---------------- |
| `superadmin@alexamedika.com` |  Yes   |  Yes  |        Yes        |       Yes       | Jakarta, Surabaya |
| `user2@alexamedika.com`      |  Yes   |  No   |        No         |       No        | Jakarta           |
| `user3@alexamedika.com`      |   No   |  Yes  |        No         |       No        | Surabaya          |
| `user4@alexamedika.com`      |  Yes   |  Yes  |        Yes        |       No        | Jakarta, Surabaya |

## Database Setup Options

Both setup options produce the exact same schema (`offices`, `users`, `user_offices`, `sales`), restricted `alexa_app` role + grants, PostgreSQL Row-Level Security (RLS) policies on `sales`, 4 `argon2`-hashed test users, and 24 sales records (12 Jakarta, 12 Surabaya).

### Option 1: Drizzle Migrations & Seed (Default)

Automated on `docker compose up --build`, or run manually against PostgreSQL:

```bash
cp .env.example .env
docker compose up -d postgres --wait
DATABASE_MIGRATION_URL=postgresql://alexa_owner:alexa_owner_password@localhost:5432/alexa_medika \
  DATABASE_URL=postgresql://alexa_app:alexa_app_password@localhost:5432/alexa_medika \
  pnpm db:migrate
DATABASE_MIGRATION_URL=postgresql://alexa_owner:alexa_owner_password@localhost:5432/alexa_medika \
  pnpm db:seed
```

### Option 2: Standalone SQL Dump (`database/alexa_medika.sql`)

**Into a fresh Docker PostgreSQL container (works with both Docker Compose and local dev):**

```bash
cp .env.example .env
docker compose down -v
docker compose up -d postgres --wait
docker compose exec -T postgres psql -U alexa_owner -d alexa_medika -v ON_ERROR_STOP=1 < database/alexa_medika.sql
docker compose up --build
```

When the schema already exists from the SQL dump, the `api` container detects it and skips Drizzle migrations and seeding automatically.

**Or into a local PostgreSQL instance:**

```bash
createdb alexa_medika
psql -d alexa_medika -v ON_ERROR_STOP=1 -f database/alexa_medika.sql
```

## Local Development (Without Dockerized Web/API)

### Prerequisites

- Node.js >= 22
- pnpm 12 (`corepack enable`)
- Docker (for PostgreSQL) or local PostgreSQL 18

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres --wait
DATABASE_MIGRATION_URL=postgresql://alexa_owner:alexa_owner_password@localhost:5432/alexa_medika \
  DATABASE_URL=postgresql://alexa_app:alexa_app_password@localhost:5432/alexa_medika \
  pnpm db:migrate
DATABASE_MIGRATION_URL=postgresql://alexa_owner:alexa_owner_password@localhost:5432/alexa_medika \
  pnpm db:seed
pnpm dev
```

- Web: `http://localhost:3000`
- API health check: `http://localhost:3001/api/v1/health`

## Useful Scripts

```bash
pnpm dev                                # Run web + api via Turborepo
pnpm build                              # Build all workspace packages and apps
pnpm typecheck                          # Typecheck all packages and apps
pnpm lint                               # Run oxlint
pnpm format:check                       # Check formatting with oxfmt
pnpm --filter @alexa-medika/api test    # Run Vitest API integration tests
pnpm test:e2e                           # Run Playwright E2E tests
```

## Monorepo Structure

```text
├── apps/
│   ├── api/        # Hono API server (/api/v1)
│   └── web/        # TanStack Start web app
├── packages/
│   ├── db/         # Drizzle schema, migrations, bootstrap, and seed scripts
│   ├── ui/         # ShadCN UI primitives and shared theme styles
│   └── shared/     # Shared Zod schemas and TypeScript types
├── database/       # Standalone PostgreSQL .sql dump (manual import option)
├── docs/           # Product requirements (PRD), ADRs, and PR evidence
└── e2e/            # Playwright end-to-end tests
```

See [docs/PRD.md](docs/PRD.md) for the full specification.
