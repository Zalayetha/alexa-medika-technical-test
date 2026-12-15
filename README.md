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

Database schema, RLS policies, Drizzle seed script, standalone `.sql` dump, and the 4 test login credentials will be documented here as the database and authentication features are implemented. See [docs/PRD.md](docs/PRD.md) for the full specification.
