# 0008: User Management Page

- Date: 2026-12-16
- Status: accepted

## Context

The Alexa Medika Dashboard needs a `/users` page (currently a `"Coming Soon"` placeholder in `apps/web/src/routes/_authenticated/users.tsx`) so administrators with `canManageUsers = true` can list, search, filter, create, edit, and delete user accounts, permissions, and office assignments (PRD Section 4.5).

ADR-0006 established the authenticated sidebar shell, route-level `ForbiddenView` gating, client-side data fetching with `credentials: "include"` + `AbortController`, and the shared ShadCN `<DataTable>` primitive in `@alexa-medika/ui`. ADR-0007 finalized the resource-oriented `/api/v1/users` CRUD API and shared Zod schemas (`usersListResponseSchema`, `userResponseSchema`, `createUserInputSchema`, `updateUserInputSchema`).

## Decision

### 1. Route & Access Control
- Implement User Management at `/_authenticated/users` (`apps/web/src/routes/_authenticated/users.tsx`).
- Keep the existing `beforeLoad` check (`context.user.permissions.canManageUsers`): unauthorized users see `<ForbiddenView section="User Management" />` without issuing any `/api/v1/users` requests.

### 2. Users Table & Toolbar
- Reuse `@alexa-medika/ui`'s `<DataTable>` (`@tanstack/react-table`) in server-side pagination mode backed by `GET /api/v1/users` (`page`, `pageSize`, `search`, `office`).
- **Toolbar**:
  - Debounced email search input (`search`).
  - Office filter (`Select`: All Offices / Jakarta / Surabaya).
  - Primary **"Add User"** button opening the Create User dialog.
- **Columns**:
  - **Email**: user's email address, with a `"You"` `Badge` on the signed-in admin's row.
  - **Offices**: `Badge` chips for each assigned office (`Jakarta`, `Surabaya`, or muted `"None"` when empty).
  - **Permissions**: compact `Badge` indicators for active permissions (`Charts`, `Table`, `Components`, `Users`, or muted `"None"`).
  - **Actions**: `Edit` and `Delete` action buttons.
- **Loading & Error States**: Show `<DataTable>` skeleton rows while fetching, inline `<Alert>` with retry on fetch failure, and redirect to `/login` on `401 UNAUTHORIZED`.

### 3. Create & Edit User Dialog
- Use a **ShadCN `Dialog`** containing a shared User Form supporting both Create (`POST /api/v1/users`) and Edit (`PATCH /api/v1/users/:id`) modes.
- **Fields**:
  - **Email** (`Input`, required).
  - **Password** (`Input type="password"`): required (min 8 chars) on Create; optional on Edit with placeholder `"Leave blank to keep current password"` (omitted from `PATCH` payload when empty).
  - **Permissions** (4 `Checkbox` controls): `canViewCharts`, `canViewTable`, `canViewComponentLibrary`, `canManageUsers`.
  - **Offices** (2 `Checkbox` controls): `Jakarta`, `Surabaya` (both unchecked sends `offices: []`).
- **Validation & Errors**: Validate client-side with `createUserInputSchema` / `updateUserInputSchema` from `@alexa-medika/shared`, and surface API errors inline (e.g., `409 EMAIL_ALREADY_EXISTS`, `400 VALIDATION_ERROR`, `400 SELF_PERMISSION_REVOKE_FORBIDDEN`).
- **Self-Protection UX**: When editing the signed-in admin's own account, disable the `canManageUsers` checkbox with helper text explaining that admins cannot revoke their own user management access.
- **Post-Mutation Refresh**: On success, close the dialog, refetch the users table, and if the mutated user is the signed-in admin, call `router.invalidate()` so the sidebar/session context reflects the updated email, offices, or permissions immediately.

### 4. Delete User Confirmation
- Clicking **Delete** opens a **ShadCN `AlertDialog`** displaying the target user's email and warning that the action is permanent.
- Confirming calls `DELETE /api/v1/users/:id`, closes the dialog, and refreshes the table (adjusting `page` back by 1 if the last item on a non-first page was deleted).
- **Self-Protection UX**: Disable the **Delete** button on the signed-in admin's own row (with tooltip) so they cannot trigger `400 SELF_DELETE_FORBIDDEN`.

### 5. UI Primitives & Client Module
- Install missing ShadCN primitives (`dialog`, `alert-dialog`, `checkbox`) into `packages/ui/src/components/` via `pnpm dlx shadcn@latest add <component> -c apps/web` and re-export them from `packages/ui/src/index.ts`.
- Create `apps/web/src/lib/users-client.ts` encapsulating `fetchUsers`, `createUser`, `updateUser`, and `deleteUser` with `credentials: "include"`, `AbortSignal` support, Zod response parsing, and typed API error handling.

## Considered Options

- **Dedicated `/users/new` and `/users/$id/edit` sub-routes instead of dialogs**:
  - *Rejected*: User management has only 4 small field groups (email, password, 4 booleans, 2 offices). Modals keep table search/filter/pagination state intact and match the compact CRUD workflow expected in admin dashboards.
- **Inline permission toggles directly inside table rows (one `PATCH` per click)**:
  - *Rejected*: Adds race-condition complexity across rapid clicks and splits editing email/password/offices from permissions. A single Dialog form submits one atomic `PATCH /api/v1/users/:id` matching ADR-0007.
- **Client-side filtering/pagination after loading all users**:
  - *Rejected*: ADR-0007 already provides server-side `page`, `pageSize`, `search`, and `office` filtering, and `<DataTable>` already supports manual server-side pagination from ADR-0006.

## Consequences

- Full CRUD User Management is delivered using 100% ShadCN primitives from `@alexa-medika/ui` and shared Zod contracts from `@alexa-medika/shared`.
- Table state (search, office filter, page) is preserved across Create/Edit/Delete operations.
- Self-protection guardrails are enforced both proactively in the UI and authoritatively in the API.
- Installing `dialog`, `alert-dialog`, and `checkbox` into `@alexa-medika/ui` also expands the primitive set showcased on `/component-library`.
