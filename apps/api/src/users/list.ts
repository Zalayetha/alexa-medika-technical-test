import { type Database, offices, userOffices, users } from "@alexa-medika/db";
import {
  type Office,
  type UsersListQuery,
  type UsersListResponse,
  officeSchema,
} from "@alexa-medika/shared";
import { and, asc, eq, exists, ilike, inArray, sql } from "drizzle-orm";
import { toUserSummary } from "../auth/session";

function escapeLikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function getUsersList(
  db: Database,
  query: UsersListQuery,
): Promise<UsersListResponse> {
  const conditions = [];

  if (query.search) {
    const pattern = `%${escapeLikePattern(query.search)}%`;
    conditions.push(ilike(users.email, pattern));
  }

  if (query.office) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(userOffices)
          .innerJoin(offices, eq(userOffices.officeId, offices.id))
          .where(and(eq(userOffices.userId, users.id), eq(offices.code, query.office))),
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.pageSize;

  const [countRow] = await db
    .select({ totalItems: sql<string>`count(*)` })
    .from(users)
    .where(whereClause);

  const totalItems = Number(countRow?.totalItems ?? 0);
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.pageSize);

  const userRows = await db
    .select()
    .from(users)
    .where(whereClause)
    .orderBy(asc(users.createdAt), asc(users.id))
    .limit(query.pageSize)
    .offset(offset);

  const userIds = userRows.map((row) => row.id);
  const officesByUserId = new Map<string, Office[]>();

  if (userIds.length > 0) {
    const officeRows = await db
      .select({
        userId: userOffices.userId,
        officeCode: offices.code,
      })
      .from(userOffices)
      .innerJoin(offices, eq(userOffices.officeId, offices.id))
      .where(inArray(userOffices.userId, userIds));

    for (const row of officeRows) {
      const code = officeSchema.parse(row.officeCode);
      const list = officesByUserId.get(row.userId) ?? [];
      list.push(code);
      officesByUserId.set(row.userId, list);
    }
  }

  return {
    data: userRows.map((row) => toUserSummary(row, officesByUserId.get(row.id) ?? [])),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}
