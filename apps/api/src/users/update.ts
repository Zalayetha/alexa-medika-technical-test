import { type Database, offices, userOffices, users } from "@alexa-medika/db";
import {
  type Office,
  type UpdateUserInput,
  type UserSummary,
  officeSchema,
} from "@alexa-medika/shared";
import argon2 from "argon2";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { toUserSummary } from "../auth/session";
import { EmailAlreadyExistsError, insertUserOffices, isUniqueViolation } from "./create";

export async function updateUser(
  db: Database,
  userId: string,
  input: UpdateUserInput,
): Promise<UserSummary | null> {
  const passwordHash =
    input.password !== undefined
      ? await argon2.hash(input.password, { type: argon2.argon2id })
      : undefined;

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (existingRows.length === 0) {
        return null;
      }

      if (input.email !== undefined) {
        const emailConflict = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(sql`lower(${users.email}) = ${input.email}`, ne(users.id, userId)))
          .limit(1);

        if (emailConflict.length > 0) {
          throw new EmailAlreadyExistsError();
        }
      }

      const updateValues: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.email !== undefined) {
        updateValues.email = input.email;
      }
      if (passwordHash !== undefined) {
        updateValues.passwordHash = passwordHash;
      }
      if (input.permissions?.canViewCharts !== undefined) {
        updateValues.allowDashboardChart = input.permissions.canViewCharts;
      }
      if (input.permissions?.canViewTable !== undefined) {
        updateValues.allowDashboardTable = input.permissions.canViewTable;
      }
      if (input.permissions?.canViewComponentLibrary !== undefined) {
        updateValues.allowComponentLibrary = input.permissions.canViewComponentLibrary;
      }
      if (input.permissions?.canManageUsers !== undefined) {
        updateValues.allowUserManagement = input.permissions.canManageUsers;
      }

      const [updated] = await tx
        .update(users)
        .set(updateValues)
        .where(eq(users.id, userId))
        .returning();

      if (!updated) {
        return null;
      }

      let assignedOffices: Office[];
      if (input.offices !== undefined) {
        await tx.delete(userOffices).where(eq(userOffices.userId, userId));
        await insertUserOffices(tx, userId, input.offices);
        assignedOffices = input.offices;
      } else {
        const officeRows = await tx
          .select({ code: offices.code })
          .from(userOffices)
          .innerJoin(offices, eq(userOffices.officeId, offices.id))
          .where(eq(userOffices.userId, userId))
          .orderBy(asc(offices.code));

        assignedOffices = officeRows.map((row) => officeSchema.parse(row.code));
      }

      return toUserSummary(updated, assignedOffices);
    });
  } catch (error) {
    if (error instanceof EmailAlreadyExistsError || isUniqueViolation(error)) {
      throw new EmailAlreadyExistsError();
    }
    throw error;
  }
}
