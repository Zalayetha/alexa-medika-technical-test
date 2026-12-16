import { type Database, offices, userOffices, users } from "@alexa-medika/db";
import { type Office, type UserSummary, officeSchema } from "@alexa-medika/shared";
import { eq, sql } from "drizzle-orm";
import type { Context } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";
import { z } from "zod";

export const SESSION_COOKIE_NAME = "alexa_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60; // 1 hour
const JWT_ALG = "HS256" as const;
const uuidSchema = z.string().uuid();

export interface SessionConfig {
  jwtSecret: string;
  cookieSecure: boolean;
}

export interface UserWithPasswordHash {
  user: UserSummary;
  passwordHash: string;
}

export async function signSessionToken(userId: string, jwtSecret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: userId,
      iat: now,
      exp: now + SESSION_MAX_AGE_SECONDS,
    },
    jwtSecret,
    JWT_ALG,
  );
}

export async function verifySessionToken(token: string, jwtSecret: string): Promise<string | null> {
  try {
    const payload = await verify(token, jwtSecret, JWT_ALG);
    const parsedSub = uuidSchema.safeParse(payload.sub);
    if (!parsedSub.success) {
      return null;
    }
    return parsedSub.data;
  } catch {
    return null;
  }
}

export function setSessionCookie(c: Context, token: string, cookieSecure: boolean): void {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: cookieSecure,
  });
}

export function clearSessionCookie(c: Context, cookieSecure: boolean): void {
  deleteCookie(c, SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: cookieSecure,
  });
}

export function toUserSummary(
  row: typeof users.$inferSelect,
  assignedOffices: Office[],
): UserSummary {
  return {
    id: row.id,
    email: row.email,
    offices: assignedOffices.toSorted((a, b) => a.localeCompare(b)),
    permissions: {
      canViewCharts: row.allowDashboardChart,
      canViewTable: row.allowDashboardTable,
      canViewComponentLibrary: row.allowComponentLibrary,
      canManageUsers: row.allowUserManagement,
    },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function hydrateJoinedRows(
  rows: Array<{ user: typeof users.$inferSelect; officeCode: string | null }>,
): UserWithPasswordHash | null {
  const first = rows[0];
  if (!first) {
    return null;
  }

  const assignedOffices: Office[] = rows.flatMap((row) =>
    row.officeCode ? [officeSchema.parse(row.officeCode)] : [],
  );

  return {
    user: toUserSummary(first.user, assignedOffices),
    passwordHash: first.user.passwordHash,
  };
}

export async function findUserByEmailWithHash(
  db: Database,
  email: string,
): Promise<UserWithPasswordHash | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const rows = await db
    .select({ user: users, officeCode: offices.code })
    .from(users)
    .leftJoin(userOffices, eq(users.id, userOffices.userId))
    .leftJoin(offices, eq(userOffices.officeId, offices.id))
    .where(sql`lower(${users.email}) = ${normalizedEmail}`);

  return hydrateJoinedRows(rows);
}

export async function findUserById(db: Database, userId: string): Promise<UserSummary | null> {
  const rows = await db
    .select({ user: users, officeCode: offices.code })
    .from(users)
    .leftJoin(userOffices, eq(users.id, userOffices.userId))
    .leftJoin(offices, eq(userOffices.officeId, offices.id))
    .where(eq(users.id, userId));

  return hydrateJoinedRows(rows)?.user ?? null;
}
