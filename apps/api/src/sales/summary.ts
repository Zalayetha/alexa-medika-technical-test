import { type Database, offices, sales, withUserRls } from "@alexa-medika/db";
import {
  type Office,
  type SalesMetrics,
  type SalesSummaryQuery,
  type SalesSummaryResponse,
  isIsoDateOnly,
  parseIsoDateBound,
} from "@alexa-medika/shared";
import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";

interface RawMetricRow {
  revenue: string;
  transactions: string;
  unitsSold: string;
}

function toSalesMetrics(row: RawMetricRow): SalesMetrics {
  return {
    revenue: Number(row.revenue),
    transactions: Number(row.transactions),
    unitsSold: Number(row.unitsSold),
  };
}

function buildSummaryWhereClause(filters: SalesSummaryQuery) {
  const conditions = [];

  if (filters.office) {
    conditions.push(eq(offices.code, filters.office));
  }
  if (filters.category) {
    conditions.push(eq(sales.category, filters.category));
  }
  if (filters.from) {
    conditions.push(gte(sales.soldAt, parseIsoDateBound(filters.from, "start")));
  }
  if (filters.to) {
    const upperBound = parseIsoDateBound(filters.to, "end");
    conditions.push(
      isIsoDateOnly(filters.to) ? lt(sales.soldAt, upperBound) : lte(sales.soldAt, upperBound),
    );
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

export async function getSalesSummary(
  db: Database,
  userId: string,
  filters: SalesSummaryQuery,
): Promise<SalesSummaryResponse> {
  const whereClause = buildSummaryWhereClause(filters);

  return withUserRls(db, userId, async (tx) => {
    const revenueExpr = sql<string>`coalesce(sum(${sales.total}), 0)`;
    const metricSelect = {
      revenue: revenueExpr,
      transactions: sql<string>`count(*)`,
      unitsSold: sql<string>`coalesce(sum(${sales.quantity}), 0)`,
    };
    const totalDiscountExpr = sql<string>`coalesce(sum(${sales.discount}), 0)`;
    const monthExpr = sql<string>`to_char(${sales.soldAt} at time zone 'UTC', 'YYYY-MM')`;

    const [totalsRow] = await tx
      .select({
        ...metricSelect,
        totalDiscount: totalDiscountExpr,
      })
      .from(sales)
      .innerJoin(offices, eq(sales.officeId, offices.id))
      .where(whereClause);

    const byMonthRows = await tx
      .select({
        month: monthExpr,
        ...metricSelect,
      })
      .from(sales)
      .innerJoin(offices, eq(sales.officeId, offices.id))
      .where(whereClause)
      .groupBy(monthExpr)
      .orderBy(asc(monthExpr));

    const byCategoryRows = await tx
      .select({
        category: sales.category,
        ...metricSelect,
      })
      .from(sales)
      .innerJoin(offices, eq(sales.officeId, offices.id))
      .where(whereClause)
      .groupBy(sales.category)
      .orderBy(desc(revenueExpr), asc(sales.category));

    const byOfficeRows = await tx
      .select({
        officeCode: offices.code,
        officeName: offices.name,
        ...metricSelect,
      })
      .from(sales)
      .innerJoin(offices, eq(sales.officeId, offices.id))
      .where(whereClause)
      .groupBy(offices.code, offices.name)
      .orderBy(asc(offices.code));

    return {
      totals: {
        revenue: Number(totalsRow?.revenue ?? 0),
        transactions: Number(totalsRow?.transactions ?? 0),
        unitsSold: Number(totalsRow?.unitsSold ?? 0),
        totalDiscount: Number(totalsRow?.totalDiscount ?? 0),
      },
      byMonth: byMonthRows.map((row) => ({
        month: row.month,
        ...toSalesMetrics(row),
      })),
      byCategory: byCategoryRows.map((row) => ({
        category: row.category,
        ...toSalesMetrics(row),
      })),
      byOffice: byOfficeRows.map((row) => ({
        officeCode: row.officeCode as Office,
        officeName: row.officeName,
        ...toSalesMetrics(row),
      })),
    };
  });
}
