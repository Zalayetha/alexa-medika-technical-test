# Alexa Medika Dashboard - PRD
December 15th, 2026 • @MohammadZaghy

Alexa Medika Dashboard help business owner and manager to take a decision for the company.

**Tech Stack**:
- Tanstack Start (Typescript)
- Hono (Typescript)
- PostgreSQL 
- Drizzle ORM
- Docker
- ShadCN

## 1. Problem + User
Business owner and manager at Alexa Medika  that struggle to take a decision because there is no concrete dashboard that display all the information about the business.

## 2. Minimum Viable Product (MVP) Scope 
**In Scope**:
- Login page. Passwords are stored hashed in the database
- Page 1, Dashboard: charts and a data table
- Page 2, Component library: the components the website uses.
- Page 3, User management: add, edit, and delete users and assign their access.
- Access follows the Roles & Access matrix in Section 4.2 and is enforced on the server, not only by hiding menus.
- Each dashboard record belongs to an office, Jakarta or Surabaya. Use row-level security (RLS) so each user gets only the records from their offices.
- Database seeding supports two options for testers: Drizzle migrations + seed script, or a standalone `.sql` / `.dump` file (schema, RLS policies, 4 users, and dummy data) for manual import.
- `README.md` documenting all 4 test login credentials and step-by-step instructions to run the app (both via Docker/Drizzle and manual SQL import).

**Out of Scope**:
- Register
- Password reset
- Email verification
- Real life data
- OAuth/social login

## 3. High-Level Architecture
**Frontend**:
- TanStack Start in the existing monorepo frontend app `apps/web`
- UI should remain clean, fast-loading, and focused on repeated daily use.

**Backend**:
- Hono Typescript API running on Node.js
- Recommended package location: `apps/api`
- Build authentication from scratch.
- App API routes live under `/api`
- Use versioning for API, e.g. `/api/v1`

**Authentication**
- **Users table**: `id`, `email` (unique), `password_hash`, the four permission flags, and the offices they can see
- **Hash passwords with `argon2`**: use `argon2` for password hashing. Use the same hashed test passwords in both the Drizzle seed script and the standalone `.sql` file so both setup options have identical test logins.
- **Login endpoint**: find the user by email and check the password with the library's verify function. Return the same `invalid email or password` message for both failures, so attackers can't tell which was wrong.
- **Session**: Sign a JWT with only `sub` (user ID), `iat` (issued at), and `exp` (short expiry, e.g. 1 hour). Send it in an `httpOnly`, `SameSite=Lax` cookie (`Secure` enabled in HTTPS/production, configurable via env for local HTTP Docker testing).
- **Secrets**: Keep the JWT secret and DB URL, don't expose it.
- **Auth Middleware**: verify the signature and expiry, and pin the algorithm in your verify call so tokens signed with other algorithms are rejected. Return `401 Unauthorized`
- **Load the user from database on every request**: read permissions and offices fresh instead of trusting them from the token. If you put permissions inside the JWT, a change in User management won't take effect until the token expires, and a deleted user could still get in.
- **Permission Middleware and RLS**: After auth, check the flag (403 if missing), then inside the transaction, run `SELECT set_config('app.user_id', $1, true)`. Plain `SET LOCAL` can't take parameters, and the `true` makes `set_config` behave like it.
- **RLS Setup**: use two PostgreSQL roles/URLs — a privileged owner role (`DATABASE_MIGRATION_URL`) for running Drizzle migrations, and a restricted app role (`DATABASE_URL`) for runtime queries so RLS is never bypassed. Also run `ALTER TABLE ... FORCE ROW LEVEL SECURITY` on the dashboard table.
- **Logout**: just clear the cookie. JWTs can't be revoked on their own, which is why you keep them short-lived and check the user in database each time.

**Database**
- PostgreSQL is the only required database for MVP.
- Drizzle is the ORM, migration, and programmatic seeding tool.
- Testers have two setup options:
  1. **Drizzle (default)**: Run Drizzle migrations and the Drizzle seed script (automated on Docker startup or via CLI).
  2. **Manual SQL import**: Import the provided `.sql` / `.dump` file (generated from the migrated & seeded database) directly into PostgreSQL.

**Docker**
- A root-level `compose.yml` must define at minimum:
  - postgresql
  - api
  - web
- The PostgreSQL service must include a health check
- The API service must wait for PostgreSQL health before running migrations and starting Hono
- The web service must be reachable from the host browser
- No local Node.js, pnpm, or PostgreSQL installation may be required to run the app.

## 4. Functional Requirements
### 4.1 Authentication
- Users can log in with email and password
- No email verification is required for the MVP
- Authenticated users can fetch their active session.
- Users can log out
- Unauthenticated request must return `401`

### 4.2 Authorization
| User | Dashboard charts | Dashboard table | Component library | User management | Data from |
| :--- | :---: | :---: | :---: | :---: | :--- |
| User 1 Superadmin | Yes | Yes | Yes | Yes | All offices |
| User 2 | Yes | No | No | No | Jakarta only |
| User 3 | No | Yes | No | No | Surabaya only |
| User 4 | Yes | Yes | Yes | No | All offices |

### 4.3 Display Chart and Data Table
- Charts and data table are served by separate endpoints (e.g., `/api/v1/dashboard/charts` and `/api/v1/dashboard/table`) with independent permission checks so User 2 (charts only) and User 3 (table only) cannot access each other's endpoints.
- Both endpoints run inside a transaction with `app.user_id` set so PostgreSQL RLS filters records to the user's assigned offices.

### 4.4 Display Component Library that Website Uses
- Users with `component_library` permission can view the components used across the website.
- Access is enforced on the server (via TanStack Start SSR route loader / API permission check returning `403`), not only by hiding navigation links.

### 4.5 User Management
- Users with `user_management` permission can list, create, edit (email, password, 4 permission flags, assigned offices), and delete users.
- New and updated passwords must be hashed with `argon2`.
- Guardrails: prevent a user from deleting their own account or revoking their own `user_management` permission.
