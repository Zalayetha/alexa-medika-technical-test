# 0009: Component Library Page

- Date: 2026-12-16
- Status: accepted

## Context

The Alexa Medika Dashboard needs a `/component-library` page (currently a `"Coming Soon"` placeholder in `apps/web/src/routes/_authenticated/component-library.tsx`) so authorized users (`canViewComponentLibrary = true` — User 1 Superadmin and User 4) can inspect the shared UI components used across the application (PRD Section 4.4).

Per `AGENTS.md`, all UI primitives are ShadCN-based, live in `packages/ui/src/components/`, and are re-exported from `@alexa-medika/ui` (`packages/ui/src/index.ts`). Across ADR-0004, ADR-0006, and ADR-0008, the workspace has accumulated 21 ShadCN primitives covering actions, form controls, feedback/status indicators, overlays/menus, and data display/charts.

## Decision

### 1. Route & Access Control
- Implement the Component Library at `/_authenticated/component-library` (`apps/web/src/routes/_authenticated/component-library.tsx`).
- Keep the existing server-enforced `beforeLoad` check (`context.user.permissions.canViewComponentLibrary`): unauthorized users (User 2, User 3) see `<ForbiddenView section="Component Library" />`, and the sidebar link remains hidden when unauthorized.
- Serve all showcase examples from static client-side sample data; no new backend API endpoint is required.

### 2. Page Layout & Category Navigation
- Render a single scrollable page of section `Card`s grouped into five categories:
  1. **Actions**
  2. **Form Controls**
  3. **Feedback & Status**
  4. **Overlays & Menus**
  5. **Data Display & Charts**
- Provide a compact category filter bar at the top (`All` + each category) built with `@alexa-medika/ui` `Button`s so users can scan all components at once or focus on a single category.

### 3. Components Showcased & Interactivity
Showcase all `@alexa-medika/ui` primitives used across the app as **fully interactive local specimens** (with `Sidebar` already live as the authenticated app shell):
- **Actions**: `Button` — all variants (`default`, `secondary`, `outline`, `ghost`, `link`, `destructive`/Delete), sizes (`xs`, `sm`, `default`, `lg`, `icon`), icon + label, disabled state, and an interactive loading demo using the app's composed `disabled` + `Loader2` spinner pattern. Keep `Button` as standard ShadCN without adding a custom `loading` prop.
- **Form Controls**: `Input` + `Label` (default, invalid/error, disabled), `Select` (stateful), `Checkbox` (stateful and disabled).
- **Feedback & Status**: `Badge` (variants), `Alert` (default and destructive), `Skeleton` (loading placeholders), `Avatar` (initials/fallback), `Separator` (horizontal and vertical).
- **Overlays & Menus**: Interactive `Dialog`, `AlertDialog` (destructive delete confirmation), `Sheet` (side drawer used by mobile `Sidebar`), `DropdownMenu`, and `Tooltip`.
- **Data Display & Charts**: `Card` (header/content/footer), `DataTable` (`@tanstack/react-table` with live sorting and pagination over static Alexa Medika sample rows), and `Chart` (`ChartContainer` + Recharts `AreaChart` and `BarChart` with interactive `ChartTooltip`).

### 4. Documentation Depth
- Present clean live visual specimens with clear variant/state labels and a concise one-line description per component.
- Omit JSX code snippets and props tables to keep the page uncluttered and focused on visual/interactive inspection.

## Considered Options

- **ShadCN `Tabs` (one category visible per tab) instead of a scrollable page with an `All` filter**:
  - *Rejected*: Hides other categories behind tab clicks and requires installing an additional ShadCN primitive. A scrollable page with an `All` + category filter bar supports both full-page scanning and targeted filtering using existing `Button` primitives.
- **Add a custom `loading` prop directly to `Button` in `packages/ui`**:
  - *Rejected*: Deviates from standard ShadCN CLI primitives and duplicates the straightforward composition (`disabled` + `Loader2` spinner) already used in login and user-management dialogs.
- **Include copyable JSX snippets and props reference tables**:
  - *Rejected*: Adds maintenance burden and visual clutter beyond what the MVP showcase requires.
- **Showcase unused exported primitives (e.g., `Popover`)**:
  - *Rejected*: PRD Section 4.4 asks to display the components the website uses. Limiting the showcase to primitives actively used across `apps/web` (directly or via `Sidebar`) keeps the page truthful to the application.

## Consequences

- Every `@alexa-medika/ui` primitive used in the application is interactively verifiable in one place with zero backend coupling or database side effects.
- No new ShadCN primitives or custom modifications to `packages/ui` are required.
- Authorization remains strictly server-enforced via the existing TanStack Start `beforeLoad` guard and `GET /api/v1/auth/me` session lookup.
- Existing E2E tests that assert `"Coming Soon"` on `/component-library` (e.g., `e2e/sidebar-navigation.spec.ts`) will be updated alongside new Component Library E2E coverage.
