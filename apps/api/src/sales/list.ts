import { type Database, offices, sales, withUserRls } from "@alexa-medika/db";
import type { Office, SalesListQuery, SalesListResponse, SalesSortBy } from "@alexa-medika/shared";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";

const SORT_COLUMNS = {
  soldAt: sales.soldAt,
  productName: sales.productName,
  category: sales.category,
  quantity: sales.quantity,
  unitPrice: sales.unitPrice,
  discount: sales.discount,
  total: sales.total,
} as const satisfies Record<SalesSortBy, unknown>;

function escapeLikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

function buildListWhereClause(query: SalesListQuery) {
  const conditions = [];

  if (query.office) {
    conditions.push(eq(offices.code, query.office));
  }
  if (query.category) {
    conditions.push(eq(sales.category, query.category));
  }
  if (query.search) {
    const pattern = `%${escapeLikePattern(query.search)}%`;
    conditions.push(or(ilike(sales.productName, pattern), ilike(sales.category, pattern)));
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

export async function getSalesList(
  db: Database,
  userId: string,
  query: SalesListQuery,
): Promise<SalesListResponse> {
  const whereClause = buildListWhereClause(query);
  const sortColumn = SORT_COLUMNS[query.sortBy];
  const orderDirection = query.sortOrder === "asc" ? asc : desc;
  const offset = (query.page - 1) * query.pageSize;

  return withUserRls(db, userId, async (tx) => {
    const [countRow] = await tx
      .select({ totalItems: sql<string>`count(*)` })
      .from(sales)
      .innerJoin(offices, eq(sales.officeId, offices.id))
      .where(whereClause);

    const totalItems = Number(countRow?.totalItems ?? 0);
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.pageSize);

    const rows = await tx
      .select({
        id: sales.id,
        officeCode: offices.code,
        officeName: offices.name,
        productName: sales.productName,
        category: sales.category,
        quantity: sales.quantity,
        unitPrice: sales.unitPrice,
        discount: sales.discount,
        total: sales.total,
        soldAt: sales.soldAt,
      })
      .from(sales)
      .innerJoin(offices, eq(sales.officeId, offices.id))
      .where(whereClause)
      .orderBy(orderDirection(sortColumn), orderDirection(sales.id))
      .limit(query.pageSize)
      .offset(offset);

    return {
      data: rows.map((row) => ({
        id: row.id,
        officeCode: row.officeCode as Office,
        officeName: row.officeName,
        productName: row.productName,
        category: row.category,
        quantity: row.quantity,
        unitPrice: row.unitPrice,
        discount: row.discount,
        total: row.total,
        soldAt: row.soldAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
      },
    };
  });
}
