# 0004: Login Page and SSR Auth Guard

- Date: 2026-12-16
- Status: accepted

## Context

Alexa Medika Dashboard requires a login page and authenticated route protection in `apps/web` (TanStack Start) backed by the cookie-based JWT auth API defined in ADR-0003 (`apps/api`):

- Unauthenticated users must not be able to access `/dashboard` (or any future protected route such as `/component-library` or `/users`).
- Users authenticate with email and password against `POST /api/v1/auth/login`, which sets the `httpOnly` `alexa_session` cookie.
- Session state is hydrated from PostgreSQL via `GET /api/v1/auth/me` so user identity, assigned `offices`, and `permissions` are always fresh.
- All UI components must be built from ShadCN primitives in `packages/ui/src/components/` per `AGENTS.md`.

## Decision

Implement the `/login` page, a reusable SSR-enforced authenticated layout route, and a `/dashboard` placeholder with logout support in `apps/web`.

### 1. Route Structure & Auth Guards
- **Public route**: `/login`
  - Runs a `beforeLoad` check against `GET /api/v1/auth/me`. If the user is already authenticated, redirect immediately to `/dashboard` (or a validated safe internal `redirect` search param).
- **Root route**: `/`
  - Redirects to `/dashboard` (the authenticated guard then routes unauthenticated visitors to `/login`).
- **Authenticated layout route**: `_authenticated` (pathless layout wrapping `/dashboard`, and later `/component-library` and `/users`)
  - Runs a TanStack Start `beforeLoad` hook calling a `createServerFn` that forwards the incoming request's `Cookie` header to `GET /api/v1/auth/me`.
  - On `200 OK`, returns the hydrated `UserSummary` into route context so child routes (including `/dashboard`) can read it without re-fetching.
  - On `401 Unauthorized` (or missing session), redirects server-side to `/login` (preserving a safe relative `redirect` query param when applicable) before rendering any protected HTML.

### 2. API Communication & Environment Variables
- **Browser-side requests** (`POST /api/v1/auth/login`, `POST /api/v1/auth/logout`):
  - Use `VITE_API_URL` (default `http://localhost:3001`) with `credentials: "include"` so the browser stores and sends the `httpOnly` `alexa_session` cookie cross-origin (`apps/web` → `apps/api`).
- **Server-side requests** (TanStack Start SSR `createServerFn` calling `GET /api/v1/auth/me`):
  - Use `API_INTERNAL_URL` (e.g. `http://api:3001` inside Docker Compose, fallback `http://localhost:3001`) and forward the incoming `Cookie` header explicitly.

### 3. Login Page (`/login`)
- **Validation**: Validate `email` and `password` client-side with `loginInputSchema` from `@alexa-medika/shared` before calling `POST /api/v1/auth/login`.
- **Submission flow**:
  1. Disable submit controls and display a loading state while the request is in flight.
  2. Call `POST /api/v1/auth/login` with `credentials: "include"`.
  3. On `200 OK`, invalidate router state and navigate to the safe `redirect` target or `/dashboard` (where the `_authenticated` guard loads fresh user data via `GET /api/v1/auth/me`).
  4. On `401 Unauthorized`, display the API's uniform `"Invalid email or password"` message inline (`role="alert"`).
  5. On `400 Bad Request` or network failure, display clear validation or connection error feedback.
- **Accessibility**: Standard `<form>` supporting Enter submission, `<label htmlFor>` bindings, `type="email"` (`autoComplete="email"`), and `type="password"` (`autoComplete="current-password"`).

### 4. Dashboard Placeholder (`/dashboard`) & Logout
- Render a placeholder dashboard inside `_authenticated` displaying the authenticated `UserSummary` from `GET /api/v1/auth/me` (`email`, assigned `offices`, and `permissions`) so session hydration and RBAC flags can be verified immediately.
- Include a **Logout** button that:
  1. Calls `POST /api/v1/auth/logout` with `credentials: "include"`.
  2. Invalidates router state and navigates to `/login`.
  3. Subsequent navigation to `/dashboard` or browser refresh triggers the SSR guard (`GET /api/v1/auth/me` → `401`) and redirects back to `/login`.

### 5. UI Components (ShadCN)
- Install required ShadCN primitives into `packages/ui/src/components/` via `pnpm dlx shadcn@latest add <component> -c apps/web` (e.g. `card`, `input`, `label`, `button`, `badge`, `alert`), re-export them from `packages/ui/src/index.ts`, and compose feature components in `apps/web/src/components/`.

## Considered Options

- **Client-side-only auth guard (`useEffect` redirect)**: Rejected because protected markup briefly flashes before redirecting and it does not enforce authentication during TanStack Start SSR.
- **Proxying `POST /login` and `POST /logout` through TanStack Start server functions**: Viable, but requires manually forwarding `Set-Cookie` headers from `apps/api` through the SSR server to the browser. Direct browser `fetch` with `credentials: "include"` is simpler and already supported by the explicit CORS config in ADR-0003.
- **Serving dashboard at `/` instead of `/dashboard`**: Rejected to keep `/` as a clean entry redirect and give the dashboard an explicit, bookmarkable `/dashboard` path.

## Consequences

- Protected routes fail closed on the server: unauthenticated requests to `/dashboard` redirect to `/login` during SSR with no flash of protected content.
- Future protected routes (`/component-library`, `/users`) only need to be placed under `_authenticated` to inherit SSR session hydration and auth gating.
- Local and Docker setups must configure `VITE_API_URL` (browser-reachable) and `API_INTERNAL_URL` (server-reachable) for `apps/web`.
- Playwright E2E tests and PR visual evidence can verify the full auth loop (redirect on unauthenticated visit, invalid login error, valid login to `/dashboard`, reload persistence, and logout).
