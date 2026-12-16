# 0006: Dashboard Page, Charts, Data Table, and Authenticated Sidebar Shell

- Date: 2026-12-16
- Status: accepted

## Context

With cookie-based authentication and the `_authenticated` SSR guard in place (ADR-0004) and the resource-oriented sales endpoints live (`GET /api/v1/sales/summary` and `GET /api/v1/sales`, ADR-0005), `apps/web` still renders a temporary `DashboardPlaceholder` on `/dashboard` with no shared navigation shell.

To move from the auth placeholder to the working Alexa Medika Dashboard while staying aligned with `docs/PRD.md` and `AGENTS.md`:

- Authenticated pages need a consistent navigation shell linking the three MVP sections: **Dashboard** (`/dashboard`), **Component Library** (`/component-library`), and **User Management** (`/users`).
- Sidebar navigation and dashboard sections must respect the user's RBAC permissions (`canViewCharts`, `canViewTable`, `canViewComponentLibrary`, `canManageUsers`) hydrated from `GET /api/v1/auth/me` in `_authenticated`.
- The `/dashboard` page must present clean, daily-use analytics (KPIs + charts) and an interactive server-backed data table built exclusively from ShadCN primitives in `packages/ui/src/components/`.
- Component Library and User Management are implemented in subsequent milestones, so they only need route stubs with centered `"Coming Soon"` placeholders (and permission gating) for now.

## Decision

Upgrade the `_authenticated` layout into a persistent ShadCN sidebar shell, add `/component-library` and `/users` placeholder routes, and replace `DashboardPlaceholder` on `/dashboard` with permission-gated ShadCN charts and a server-backed ShadCN sales data table.

### 1. Authenticated Sidebar Shell (`_authenticated`)

Replace the bare `<Outlet />` in `apps/web/src/routes/_authenticated.tsx` with a ShadCN `SidebarProvider` + `Sidebar` + `SidebarInset` layout shared across all authenticated routes:

- **Sidebar Header**: Displays the **Alexa Medika** application name and brand mark.
- **Sidebar Navigation** (three menu items, filtered by the user's hydrated `permissions`):
  - **Dashboard** (`/dashboard`) — visible to all authenticated users.
  - **Component Library** (`/component-library`) — visible when `user.permissions.canViewComponentLibrary` is `true`.
  - **User Management** (`/users`) — visible when `user.permissions.canManageUsers` is `true`.
  - Active route state is highlighted; mobile viewports collapse the sidebar into a ShadCN `Sheet` toggled from the top header (`SidebarTrigger`).
- **Sidebar Footer (User Profile & Logout Popover)**:
  - Renders the signed-in user's avatar (initials derived from `user.email`), email address, and a three-dots icon button (`EllipsisVertical`).
  - Clicking the three-dots button opens a compact ShadCN `Popover` containing a destructive/red **Logout** button (`variant="destructive"`).
  - Clicking **Logout** calls `POST /api/v1/auth/logout` with `credentials: "include"`, navigates to `/login`, and invalidates router state (matching ADR-0004).

### 2. Route Structure & Placeholder Pages

All three pages live under `_authenticated` so they inherit SSR authentication and the sidebar shell:

- `/dashboard`: Full Dashboard implementation (Section 3 below).
- `/component-library`: Protected by `user.permissions.canViewComponentLibrary`. Authorized users see a centered `"Coming Soon"` placeholder; unauthorized users receive a `403 Forbidden` state (enforced in route `beforeLoad`/rendering, not only by hiding the sidebar link).
- `/users`: Protected by `user.permissions.canManageUsers`. Authorized users see a centered `"Coming Soon"` placeholder; unauthorized users receive a `403 Forbidden` state.

### 3. Dashboard Page (`/dashboard`)

`/dashboard` reads `user` from `_authenticated` route context and conditionally renders and fetches each section based on permissions:

- **Header**: Displays page title, a concise office-scope indicator (e.g. badges for `user.offices` such as `Jakarta`, `Surabaya`), and—when the user has access to more than one office—an optional office filter.
- **Charts & KPI Section (`user.permissions.canViewCharts === true`)**:
  - Fetches `GET /api/v1/sales/summary` (`credentials: "include"` against `VITE_API_URL`) and parses the payload with `salesSummaryResponseSchema` from `@alexa-medika/shared`.
  - Renders 4 KPI cards (`Total Revenue`, `Transactions`, `Units Sold`, `Total Discount`) formatted for IDR currency and counts.
  - Renders ShadCN `ChartContainer` visualizations (backed by Recharts):
    1. **Monthly Revenue Trend** (`byMonth` — area or bar chart with `ChartTooltip` / `ChartTooltipContent`).
    2. **Revenue by Category** (`byCategory` — horizontal/vertical bar chart with `ChartTooltip` / `ChartTooltipContent`).
- **Sales Data Table Section (`user.permissions.canViewTable === true`)**:
  - Fetches `GET /api/v1/sales` (`credentials: "include"` against `VITE_API_URL`) with query params (`page`, `pageSize`, `search`, `office`, `category`, `sortBy`, `sortOrder`) and parses the payload with `salesListResponseSchema` from `@alexa-medika/shared`.
  - Renders a ShadCN `Table` toolbar and table with:
    - Debounced search input (`search` across product name and category).
    - Category filter (`Select`) and office filter (`Select`, shown only when `user.offices.length > 1`).
    - Sortable column headers (`Product`, `Category`, `Office`, `Qty`, `Unit Price`, `Discount`, `Total`, `Sold At`) toggling `sortBy` and `sortOrder`.
    - Server-backed pagination controls (`Previous` / `Next`, page indicator, total item count).
- **Strict Permission Gating & States**:
  - Users without `canViewCharts` (e.g., User 3) never render the charts section and never issue a request to `GET /api/v1/sales/summary`.
  - Users without `canViewTable` (e.g., User 2) never render the table section and never issue a request to `GET /api/v1/sales`.
  - If a user has neither `canViewCharts` nor `canViewTable`, render a clean empty-state card informing them that no dashboard widgets are assigned to their account.
  - Each section handles its own loading (`Skeleton`), empty, and error (`Alert`) states independently so a failure in one widget does not block the other.

### 4. UI Components (ShadCN)

Per `AGENTS.md`, install required ShadCN primitives into `packages/ui/src/components/` via `pnpm dlx shadcn@latest add <component> -c apps/web`, re-export them from `packages/ui/src/index.ts`, and compose feature components in `apps/web/src/components/`:

- **Navigation & Shell**: `sidebar`, `separator`, `sheet`, `tooltip`, `popover`, `avatar`, `skeleton`
- **Dashboard Visualizations & Table**: `chart`, `table`, `select`
- Reuse existing primitives (`card`, `button`, `input`, `badge`, `alert`).

## Considered Options

- **Client-side permission-gated fetching vs. TanStack Start SSR loaders for dashboard data**:
  - *Chosen*: Client-side `fetch` with `credentials: "include"` inside each permission-gated dashboard section (while keeping `_authenticated` auth checks SSR-enforced). Interactive table search, sorting, filtering, and pagination already happen in the browser; keeping summary and table fetching client-side avoids duplicating cookie-forwarding server functions for every filter/sort state change and lets each section show independent `Skeleton` states without blocking navigation.
  - *Rejected*: SSR route loaders for `/sales/summary` and `/sales`, which would couple filter/pagination interactions to full route reloads or require maintaining both SSR and client fetch paths.
- **Showing all 3 sidebar menu items to every user (with disabled/locked states) vs. hiding unauthorized links**:
  - *Chosen*: Hide unauthorized sidebar items (`Component Library`, `User Management`) so users only see pages they can use, while still enforcing `403` access checks on the routes themselves if visited directly via URL (per PRD Section 2).
  - *Rejected*: Showing locked menu items, which adds visual clutter for single-purpose roles like User 2 and User 3.
- **ShadCN `Popover` vs. `DropdownMenu` for the sidebar user footer**:
  - *Chosen*: ShadCN `Popover` anchored to the three-dots icon button in the sidebar footer, matching the requested mini popover interaction with a red/destructive Logout button.

## Consequences

- `DashboardPlaceholder` is retired and replaced by the real authenticated shell and `/dashboard` experience.
- All four seeded roles can be visually and end-to-end verified on `/dashboard`:
  - **Superadmin**: All 3 sidebar items, charts + table, Jakarta + Surabaya data.
  - **User 2**: Dashboard-only sidebar, charts only (no `/api/v1/sales` call), Jakarta-only data.
  - **User 3**: Dashboard-only sidebar, table only (no `/api/v1/sales/summary` call), Surabaya-only data.
  - **User 4**: Dashboard + Component Library sidebar items, charts + table, Jakarta + Surabaya data.
- `/component-library` and `/users` already sit inside the authenticated sidebar shell with permission gating, so later milestones only need to replace their `"Coming Soon"` bodies without restructuring routing or navigation.
- Installing ShadCN `chart` adds `recharts` to `packages/ui` dependencies; all chart and table primitives remain centralized in `@alexa-medika/ui` and reusable on the upcoming Component Library page.
