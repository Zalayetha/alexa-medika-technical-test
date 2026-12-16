import { type Database, offices, userOffices, users } from "@alexa-medika/db";
import type { CreateUserInput, UserSummary } from "@alexa-medika/shared";
import argon2 from "argon2";
import { inArray, sql } from "drizzle-orm";
import { toUserSummary } from "../auth/session";

export class EmailAlreadyExistsError extends Error {
  constructor() {
    super("A user with this email already exists");
    this.name = "EmailAlreadyExistsError";
  }
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const pgError = error as { code?: string; cause?: { code?: string } };
  return pgError.code === "23505" || pgError.cause?.code === "23505";
}

export async function createUser(db: Database, input: CreateUserInput): Promise<UserSummary> {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  try {
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.email}) = ${input.email}`)
        .limit(1);

      if (existing.length > 0) {
        throw new EmailAlreadyExistsError();
      }

      const [inserted] = await tx
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          allowDashboardChart: input.permissions.canViewCharts,
          allowDashboardTable: input.permissions.canViewTable,
          allowComponentLibrary: input.permissions.canViewComponentLibrary,
          allowUserManagement: input.permissions.canManageUsers,
        })
        .returning();

      if (!inserted) {
        throw new Error("Failed to insert user");
      }

      if (input.offices.length > 0) {
        const officeRows = await tx
          .select({ id: offices.id, code: offices.code })
          .from(offices)
          .where(inArray(offices.code, input.offices));

        if (officeRows.length !== input.offices.length) {
          throw new Error("One or more requested offices do not exist");
        }

        await tx.insert(userOffices).values(
          officeRows.map((office) => ({
            userId: inserted.id,
            officeId: office.id,
          })),
        );
      }

      return toUserSummary(inserted, input.offices);
    });
  } catch (error) {
    if (error instanceof EmailAlreadyExistsError || isUniqueViolation(error)) {
      throw new EmailAlreadyExistsError();
    }
    throw error;
  }
}
