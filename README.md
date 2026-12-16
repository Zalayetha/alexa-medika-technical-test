# Alexa Medika Dashboard

Full-stack dashboard application for Alexa Medika with custom JWT authentication, server-enforced Role-Based Access Control (RBAC), and PostgreSQL Row-Level Security (RLS) scoped by office (`jakarta` / `surabaya`).

## Tech Stack

- **Web**: TanStack Start, React 19, Vite 8, Tailwind CSS v4, ShadCN UI (`apps/web`, `packages/ui`)
- **API**: Hono on Node.js (`apps/api`, `/api/v1`)
- **Database**: PostgreSQL + Drizzle ORM (`packages/db`)
- **Monorepo & Tooling**: pnpm workspaces, Turborepo, oxlint, oxfmt, Husky, Playwright, Docker Compose

## Monorepo Structure

```text
├── apps/
│   ├── api/        # Hono API server (/api/v1)
│   └── web/        # TanStack Start web app
├── packages/
│   ├── db/         # Drizzle schema, migrations, and seed scripts
│   ├── ui/         # ShadCN UI primitives and shared theme styles
│   └── shared/     # Shared Zod schemas and TypeScript types
├── database/       # Standalone PostgreSQL .sql dump (manual import option)
├── docs/           # Product requirements (PRD) and agent guidelines
└── e2e/            # Playwright end-to-end tests
```

## Getting Started

### Prerequisites

- Node.js >= 22
- pnpm 12 (`corepack enable`)
- Docker (for running PostgreSQL or the full stack via `compose.yml`)

### Local Development

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- Web: `http://localhost:3000`
- API health check: `http://localhost:3001/api/v1/health`

### Docker Compose

```bash
docker compose up --build
```

## Useful Scripts

```bash
pnpm dev             # Run web + api via Turborepo
pnpm build           # Build all workspace packages and apps
pnpm typecheck       # Typecheck all packages and apps
pnpm lint            # Run oxlint
pnpm format:check    # Check formatting with oxfmt
pnpm test:e2e        # Run Playwright E2E tests
```

## Test Accounts & Database Setup

Both setup options produce the exact same schema (`offices`, `users`, `user_offices`, `sales`), restricted `alexa_app` role + grants, PostgreSQL Row-Level Security (RLS) policies on `sales`, 4 `argon2`-hashed test users, and 24 sales records (12 Jakarta, 12 Surabaya).

### Option 1: Via Drizzle (Migrations + Seed)

```bash
docker compose up -d postgres --wait
DATABASE_MIGRATION_URL=postgresql://alexa_owner:alexa_owner_321@localhost:5432/alexa_medika \
  DATABASE_URL=postgresql://alexa_app:alexa_app_123@localhost:5432/alexa_medika \
  pnpm db:migrate
DATABASE_MIGRATION_URL=postgresql://alexa_owner:alexa_owner_321@localhost:5432/alexa_medika \
  pnpm db:seed
```

### Option 2: Via Standalone SQL Dump (`database/alexa_medika.sql`)

**Into the Docker PostgreSQL container (fresh database):**

```bash
docker compose down -v
docker compose up -d postgres --wait
docker compose exec -T postgres psql -U alexa_owner -d alexa_medika -v ON_ERROR_STOP=1 < database/alexa_medika.sql
```

**Or into a local PostgreSQL instance:**

```bash
createdb alexa_medika
psql -d alexa_medika -v ON_ERROR_STOP=1 -f database/alexa_medika.sql
```

### Seeded Test Accounts

Password for all 4 accounts: `Password123!`

| Email                        | Charts | Table | Component Library | User Management | Offices           |
| :--------------------------- | :----: | :---: | :---------------: | :-------------: | :---------------- |
| `superadmin@alexamedika.com` |  Yes   |  Yes  |        Yes        |       Yes       | Jakarta, Surabaya |
| `user2@alexamedika.com`      |  Yes   |  No   |        No         |       No        | Jakarta           |
| `user3@alexamedika.com`      |   No   |  Yes  |        No         |       No        | Surabaya          |
| `user4@alexamedika.com`      |  Yes   |  Yes  |        Yes        |       No        | Jakarta, Surabaya |

See [docs/PRD.md](docs/PRD.md) for the full specification.
