# 0005: Resource-Oriented Sales API Endpoints

- Date: 2026-12-16
- Status: accepted

## Context

The Alexa Medika Dashboard displays two distinct views of sales data on `/dashboard`, each controlled by an independent RBAC permission flag (PRD Section 4.2) and scoped by office via PostgreSQL Row-Level Security (ADR-0001, ADR-0003):

- **Aggregated sales metrics** (used by dashboard charts and KPIs) — requires `canViewCharts` (`allow_dashboard_chart`).
- **Itemized sales records** (used by the paginated sales table) — requires `canViewTable` (`allow_dashboard_table`).

PRD Section 4.3 and ADR-0003 originally used `/api/v1/dashboard/charts` and `/api/v1/dashboard/table` as example endpoint paths. However, naming API routes after UI widgets couples the HTTP contract to frontend presentation rather than the underlying domain resources and data shapes.

At the same time, merging both use cases into a single `GET /api/v1/sales` endpoint would break server-side authorization: a user with `canViewCharts = true` and `canViewTable = false` (User 2) would receive itemized transaction rows in the HTTP response and aggregate them client-side, exposing data they are forbidden to view.

## Decision

Model the dashboard's backend endpoints around **sales data shapes** under `/api/v1/sales`, keeping two separate endpoints with independent permission middleware and shared PostgreSQL RLS enforcement.

> _Refines the example paths in `docs/PRD.md` (Section 4.3) and `docs/adr/0003-api-authentication-authorization.md` (Section 4): replaces `/api/v1/dashboard/charts` and `/api/v1/dashboard/table` with `/api/v1/sales/summary` and `/api/v1/sales`._

### 1. `GET /api/v1/sales/summary` (Aggregated Sales Resource)

- **Middleware**: `requireAuth`, `requirePermission("canViewCharts")`
- **Database execution**: Runs inside `withUserRls(db, user.id, ...)` under the restricted `alexa_app` role so PostgreSQL RLS automatically restricts all aggregations to the user's assigned offices.
- **Query parameters** (optional, validated with Zod):
  - `office`: `"jakarta" | "surabaya"` (further narrows within RLS-allowed offices; requesting an unassigned office yields empty/zero aggregates)
  - `category`: string (exact category filter)
  - `from` / `to`: ISO-8601 date or timestamp strings filtering `sold_at`
- **Response (`200 OK`)**:
  ```json
  {
    "totals": {
      "revenue": 42500000,
      "transactions": 12,
      "unitsSold": 640,
      "totalDiscount": 1850000
    },
    "byMonth": [
      {
        "month": "2026-07",
        "revenue": 9400000,
        "transactions": 2,
        "unitsSold": 135
      }
    ],
    "byCategory": [
      {
        "category": "Diagnostics",
        "revenue": 18200000,
        "transactions": 4,
        "unitsSold": 75
      }
    ],
    "byOffice": [
      {
        "officeCode": "jakarta",
        "officeName": "Jakarta",
        "revenue": 42500000,
        "transactions": 12,
        "unitsSold": 640
      }
    ]
  }
  ```
- **Ordering**:
  - `byMonth`: chronological ascending (`YYYY-MM`).
  - `byCategory`: `revenue` descending, then `category` ascending.
  - `byOffice`: `officeCode` ascending.

### 2. `GET /api/v1/sales` (Itemized Sales Records Resource)

- **Middleware**: `requireAuth`, `requirePermission("canViewTable")`
- **Database execution**: Runs inside `withUserRls(db, user.id, ...)` under `alexa_app` so PostgreSQL RLS filters both the paginated rows and the total count to the user's assigned offices.
- **Query parameters** (optional, validated with Zod):
  - `page`: positive integer, default `1`
  - `pageSize`: integer `1..100`, default `10`
  - `search`: trimmed string matching `product_name` or `category` (case-insensitive)
  - `office`: `"jakarta" | "surabaya"`
  - `category`: string (exact category filter)
  - `sortBy`: `"soldAt" | "productName" | "category" | "quantity" | "unitPrice" | "discount" | "total"`, default `"soldAt"`
  - `sortOrder`: `"asc" | "desc"`, default `"desc"`
- **Response (`200 OK`)**:
  ```json
  {
    "data": [
      {
        "id": "01940000-0000-7000-8002-000000000001",
        "officeCode": "jakarta",
        "officeName": "Jakarta",
        "productName": "Paracetamol 500mg Box",
        "category": "Pharmaceuticals",
        "quantity": 120,
        "unitPrice": 25000,
        "discount": 100000,
        "total": 2900000,
        "soldAt": "2026-07-08T03:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 10,
      "totalItems": 12,
      "totalPages": 2
    }
  }
  ```

### 3. Shared Schemas & Error Contract

- Define query and response Zod schemas in `packages/shared` (`salesSummaryQuerySchema`, `salesSummaryResponseSchema`, `salesListQuerySchema`, `salesListResponseSchema`) so `apps/api` and `apps/web` share a single validated contract.
- Error responses follow ADR-0003:
  - `400` (`VALIDATION_ERROR`): invalid query parameters (e.g. `page=0`, unknown `sortBy`, invalid `office`).
  - `401` (`UNAUTHORIZED`): missing, invalid, or expired session.
  - `403` (`FORBIDDEN`): authenticated user lacks `canViewCharts` (on `/summary`) or `canViewTable` (on `/`).

## Considered Options

- **Widget-named endpoints (`/api/v1/dashboard/charts`, `/api/v1/dashboard/table`)**: Rejected because API paths should describe domain resources and data shapes rather than UI widgets. A summary endpoint can back charts, KPI cards, or reports without changing the API surface.
- **Single `GET /api/v1/sales` endpoint returning raw rows for both views**: Rejected because it violates server-side RBAC (a `canViewCharts`-only user would receive itemized rows) and conflicts with pagination when computing full-dataset aggregations.
- **Single endpoint with mode switch (`GET /api/v1/sales?view=summary|items`)**: Rejected because one route would return two unrelated response schemas and require branching permission logic inside the handler instead of declarative `requirePermission(...)` middleware.

## Consequences

- API paths reflect the domain (`sales`) and data shape (aggregated summary vs. paginated itemized records), staying decoupled from frontend widget choices.
- Server-side authorization remains strict and declarative: User 2 (`canViewCharts` only) receives `200` on `/api/v1/sales/summary` and `403` on `/api/v1/sales`; User 3 (`canViewTable` only) receives `403` on `/api/v1/sales/summary` and `200` on `/api/v1/sales`.
- PostgreSQL RLS guarantees office isolation across both endpoints, including when a user passes an `?office=` filter for an office they are not assigned to.
- Future consumers (e.g., KPI cards, CSV export, or alternative chart libraries) can reuse `/api/v1/sales/summary` and `/api/v1/sales` without inventing new widget-specific routes.
