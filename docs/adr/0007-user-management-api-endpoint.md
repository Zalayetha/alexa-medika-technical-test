# 0007: Resource-Oriented User Management API Endpoints

- Date: 2026-12-16
- Status: accepted

## Context

The Alexa Medika Dashboard allows authorized users (`canManageUsers = true`) to list, create, edit (email, password, 4 permission flags, assigned offices), and delete users (PRD Section 4.5).

Following ADR-0003 (DB-backed RBAC on every request) and ADR-0005 (resource-oriented API design), the User Management API must:

- Enforce `requireAuth` and `requirePermission("canManageUsers")` on every endpoint.
- Keep user profile, permission flags (`users` table), and office assignments (`user_offices` join table) consistent via atomic database transactions.
- Hash new and updated passwords with `argon2id` and never expose `passwordHash` in responses.
- Enforce self-protection guardrails so an administrator cannot delete their own account or revoke their own `canManageUsers` permission.

## Decision

Model User Management as a standard resource-oriented CRUD API under `/api/v1/users`, reusing `UserSummary`, `permissionsSchema`, and `officeSchema` from `@alexa-medika/shared`.

All routes under `/api/v1/users` apply `requireAuth` and `requirePermission("canManageUsers")`. Because PostgreSQL RLS is enabled only on `sales` (ADR-0001), these routes query `users`, `user_offices`, and `offices` directly under `alexa_app` without `withUserRls`.

### 1. `GET /api/v1/users` (List Users)

- **Query parameters** (optional, validated with Zod):
  - `page`: positive integer, default `1`
  - `pageSize`: integer `1..100`, default `10`
  - `search`: trimmed string matching `email` (case-insensitive)
  - `office`: `"jakarta" | "surabaya"` (filters users assigned to that office)
- **Ordering**: `createdAt` ascending (tie-broken by `id` ascending) so seeded and newly created users appear in a stable order.
- **Response (`200 OK`)**:
  ```json
  {
    "data": [
      {
        "id": "01940000-0000-7000-8001-000000000001",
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
    ],
    "pagination": {
      "page": 1,
      "pageSize": 10,
      "totalItems": 4,
      "totalPages": 1
    }
  }
  ```

### 2. `GET /api/v1/users/:id` (Get Single User)

- **Path parameter**: `id` (UUID).
- **Response (`200 OK`)**: `{ "user": UserSummary }`.
- **Not found (`404`)**: `USER_NOT_FOUND` when no user exists for `id`.

### 3. `POST /api/v1/users` (Create User)

- **Request body** (validated with Zod):
  ```json
  {
    "email": "analyst@alexamedika.com",
    "password": "Password123!",
    "permissions": {
      "canViewCharts": true,
      "canViewTable": true,
      "canViewComponentLibrary": false,
      "canManageUsers": false
    },
    "offices": ["jakarta", "surabaya"]
  }
  ```
  - `email`: trimmed, lowercased, valid email format.
  - `password`: minimum 8 characters, hashed with `argon2id` before persistence.
  - `permissions`: all 4 boolean flags (or optional with `false` defaults).
  - `offices`: deduplicated array of `"jakarta" | "surabaya"` (may be empty `[]`).
- **Execution**: Runs in a single DB transaction inserting into `users` and bulk-inserting resolved office IDs into `user_offices`.
- **Response (`201 Created`)**: `{ "user": UserSummary }`.
- **Duplicate email (`409 Conflict`)**: `EMAIL_ALREADY_EXISTS`.

### 4. `PATCH /api/v1/users/:id` (Update User, Permissions, and Offices)

- **Path parameter**: `id` (UUID).
- **Request body** (partial update; at least one field required, validated with Zod):
  ```json
  {
    "email": "updated@alexamedika.com",
    "password": "NewPassword123!",
    "permissions": {
      "canViewCharts": true,
      "canViewTable": false
    },
    "offices": ["jakarta"]
  }
  ```
  - `email` (optional): trimmed, lowercased, valid email; returns `409 EMAIL_ALREADY_EXISTS` if taken by another user.
  - `password` (optional): if provided, minimum 8 characters and re-hashed with `argon2id`; omitted leaves the existing hash untouched.
  - `permissions` (optional): partial or full `Permissions` object merged onto the target user's columns.
  - `offices` (optional): full replacement set of assigned office codes (`("jakarta" | "surabaya")[]`); deduplicated and synced in `user_offices`.
- **Self-protection guardrail**: If `id === currentUser.id` and `permissions?.canManageUsers === false`, reject with `400` (`SELF_PERMISSION_REVOKE_FORBIDDEN`).
- **Execution**: Runs in a single DB transaction updating `users` (including `updatedAt = now()`) and, when `offices` is present, replacing `user_offices` rows for `id`.
- **Response (`200 OK`)**: `{ "user": UserSummary }`.

### 5. `DELETE /api/v1/users/:id` (Delete User)

- **Path parameter**: `id` (UUID).
- **Self-protection guardrail**: If `id === currentUser.id`, reject with `400` (`SELF_DELETE_FORBIDDEN`).
- **Execution**: Deletes the user row from `users` (`user_offices` rows are removed automatically via `ON DELETE CASCADE`).
- **Response (`204 No Content`)** (or `404 USER_NOT_FOUND` if `id` does not exist).

### 6. Shared Schemas & Error Contract

- Define Zod schemas in `packages/shared` (`usersListQuerySchema`, `usersListResponseSchema`, `createUserInputSchema`, `updateUserInputSchema`, `userResponseSchema`) so `apps/api` and `apps/web` share one contract.
- Error responses follow ADR-0003:
  - `400` (`VALIDATION_ERROR`, `SELF_DELETE_FORBIDDEN`, `SELF_PERMISSION_REVOKE_FORBIDDEN`)
  - `401` (`UNAUTHORIZED`)
  - `403` (`FORBIDDEN`)
  - `404` (`USER_NOT_FOUND`)
  - `409` (`EMAIL_ALREADY_EXISTS`)

## Considered Options

- **Granular action endpoints per permission (`POST /api/v1/users/:id/permissions/allow-dashboard-chart`, `disallow-*`, `POST .../offices`)**:
  - *Rejected*: Splitting 4 boolean flags and offices into 9 separate endpoints forces the Edit User UI to issue multiple non-atomic requests (risking partial updates on failure), multiplies route/test boilerplate, and breaks consistency with ADR-0005's resource-oriented style. A partial `PATCH /api/v1/users/:id` already supports both full form edits and single-flag toggles in one atomic transaction.
- **Dedicated sub-resource endpoints (`PUT /api/v1/users/:id/permissions`, `PUT /api/v1/users/:id/offices`)**:
  - *Rejected*: Cleaner than 9 action endpoints, but still splits a single Edit User save into 2–3 requests across profile, permissions, and offices. Keeping them together in `PATCH /api/v1/users/:id` gives single-transaction atomicity.
- **Accepting `"all" | "jakarta" | "surabaya"` for office assignment**:
  - *Rejected*: The database (`user_offices`) and `UserSummary.offices` already represent office access as an array of office codes (`Office[]`). Using `offices: Office[]` avoids translating a synthetic `"all"` sentinel and scales cleanly if additional offices are added later.

## Consequences

- Creating or editing a user (profile, permissions, and offices) is atomic in a single HTTP request and a single PostgreSQL transaction.
- Because ADR-0003 reloads the user from PostgreSQL on every request, permission changes, office updates, and user deletions take effect immediately without waiting for JWT expiry.
- Administrators cannot lock themselves out by deleting their own account or revoking their own `canManageUsers` flag.
- `GET /api/v1/users` mirrors `GET /api/v1/sales` pagination conventions, allowing `/users` in `apps/web` to directly reuse `@alexa-medika/ui`'s `<DataTable>`.
