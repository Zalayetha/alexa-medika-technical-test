# 0003: API Authentication and Authorization

- Date: 2026-12-16
- Status: accepted

## Context

Alexa Medika Dashboard requires custom, from-scratch authentication and server-enforced authorization in `apps/api` (Hono on Node.js) that works seamlessly with TanStack Start SSR (`apps/web`) and PostgreSQL Row-Level Security (ADR-0001):

- Users authenticate with email and password verified against `argon2` hashes stored in `users.password_hash`.
- Authorization follows the 4-flag RBAC matrix (`allow_dashboard_chart`, `allow_dashboard_table`, `allow_component_library`, `allow_user_management`) and office-level isolation via `user_offices` + PostgreSQL RLS on `sales`.
- Permission or account changes made in User Management (including user deletion) must take effect immediately rather than waiting for a token to expire.
- Unauthenticated requests must return `401 Unauthorized`; authenticated requests lacking a required permission must return `403 Forbidden`.

## Decision

Implement cookie-based JWT authentication and database-backed authorization middleware under `/api/v1/auth/*` in `apps/api`.

### 1. Session Token & Cookie Transport
- **JWT payload**: minimal claims only — `sub` (user UUID), `iat` (issued at), and `exp` (1 hour expiry). Do **not** embed permissions or office assignments in the JWT.
- **Signing & verification**: sign with `HS256` using `JWT_SECRET` from environment variables (never exposed to clients) and pin `HS256` in every verify call so tokens signed with other algorithms are rejected.
- **Cookie attributes**: store the JWT in an `httpOnly`, `SameSite=Lax`, `Path=/` cookie (e.g. `alexa_session`) with `Max-Age=3600`. Control `Secure` via `COOKIE_SECURE` env (`false` for local HTTP Docker testing, `true` in HTTPS production).

### 2. Auth Endpoints

#### `POST /api/v1/auth/login`
- **Request body** (validated via `loginInputSchema` from `@alexa-medika/shared`):
  ```json
  {
    "email": "superadmin@alexamedika.com",
    "password": "Password123!"
  }
  ```
- **Behavior**:
  1. Normalize/trim `email` (case-insensitive lookup) and fetch the user + assigned `offices` from PostgreSQL via `DATABASE_URL` (`alexa_app`).
  2. Verify `password` against `users.password_hash` using `argon2.verify`.
  3. On success: sign the JWT (`sub`, `iat`, `exp`), set the `httpOnly` session cookie via `Set-Cookie`, and return `200 OK` with the user summary (never `passwordHash`).
  4. On invalid email **or** invalid password: return the exact same `401 Unauthorized` response (`"Invalid email or password"`) so attackers cannot enumerate registered emails.
  5. On malformed body: return `400 Bad Request` with validation details.

#### `GET /api/v1/auth/me`
- Protected by `requireAuth`.
- Returns `200 OK` with the authenticated user summary (`id`, `email`, `offices`, `permissions`, `createdAt`, `updatedAt`) loaded fresh from PostgreSQL.
- Returns `401 Unauthorized` if unauthenticated, token is invalid/expired, or the user no longer exists.

#### `POST /api/v1/auth/logout`
- Clears the session cookie (`Max-Age=0`, same `Path`, `HttpOnly`, `SameSite`, `Secure` attributes) and returns `200 OK` (`{ "ok": true }`).
- Idempotent: succeeds even if no session cookie is present.

### 3. Response Contract
- **Success (`200 OK` on `/login` and `/me`)**:
  ```json
  {
    "user": {
      "id": "01960000-0000-7000-8000-000000000001",
      "email": "superadmin@alexamedika.com",
      "offices": ["jakarta", "surabaya"],
      "permissions": {
        "canViewCharts": true,
        "canViewTable": true,
        "canViewComponentLibrary": true,
        "canManageUsers": true
      },
      "createdAt": "2026-12-16T00:00:00.000Z",
      "updatedAt": "2026-12-16T00:00:00.000Z"
    }
  }
  ```
- **Errors (`400`, `401`, `403`)**:
  ```json
  {
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Invalid email or password"
    }
  }
  ```
  - `400` (`VALIDATION_ERROR`): request body failed Zod validation.
  - `401` (`UNAUTHORIZED`): missing/invalid/expired cookie, deleted user, or failed login credentials.
  - `403` (`FORBIDDEN`): authenticated user lacks the required permission flag.

### 4. Authorization Middleware & RLS Handoff
- **`requireAuth`**:
  1. Read the session cookie, verify signature, `HS256` algorithm, and `exp`.
  2. Query `users` joined with `user_offices` and `offices` on **every request** so permission edits, office changes, and user deletions take effect immediately.
  3. Attach the hydrated `authUser` to Hono's request context (`c.set("user", authUser)`). Return `401` on any failure.
- **`requirePermission(permission)`**:
  - Runs after `requireAuth`. Checks the requested permission flag (`canViewCharts`, `canViewTable`, `canViewComponentLibrary`, `canManageUsers`) and returns `403 Forbidden` if `false`.
- **RLS Integration**:
  - Protected endpoints that query `sales` (e.g. `/api/v1/dashboard/charts`, `/api/v1/dashboard/table`) wrap queries in `withUserRls(db, user.id, ...)` from `@alexa-medika/db`, which runs `SELECT set_config('app.user_id', $1, true)` inside the transaction under the restricted `alexa_app` role.
- **CORS**:
  - Configure Hono CORS with an explicit allowed origin (`CORS_ORIGIN` env, e.g. `http://localhost:3000`) and `credentials: true` so the browser sends cookies across `apps/web` and `apps/api`.

## Considered Options

- **JWT in `Authorization: Bearer` header (stored in `localStorage`)**: Rejected because `localStorage` is readable by JavaScript (higher XSS risk), breaks seamless TanStack Start SSR cookie forwarding, and conflicts with the PRD's `httpOnly` cookie requirement.
- **Embedding permissions and offices inside the JWT**: Rejected because permission revocations or user deletions would not take effect until token expiration.
- **Database-backed opaque session table**: Viable alternative, but the PRD specifies short-lived signed JWTs (`sub`, `iat`, `exp`) with per-request DB user lookup and stateless logout via cookie clearing.

## Consequences

- TanStack Start SSR loaders can forward the incoming `Cookie` header to `GET /api/v1/auth/me` (and protected endpoints) to enforce `401`/`403` server-side before rendering.
- Every authenticated API request incurs one lightweight indexed primary-key lookup on `users` + `user_offices`, guaranteeing immediate permission and deletion enforcement.
- Logout clears the browser cookie immediately; any previously copied token expires naturally within 1 hour (and immediately fails if the user is deleted).
- Local Docker development over HTTP must set `COOKIE_SECURE=false` and explicit `CORS_ORIGIN` for CORS with credentials.
