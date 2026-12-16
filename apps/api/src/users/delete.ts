import { type Database, users } from "@alexa-medika/db";
import { eq } from "drizzle-orm";

export async function deleteUser(db: Database, userId: string): Promise<boolean> {
  const deleted = await db.delete(users).where(eq(users.id, userId)).returning({ id: users.id });

  return deleted.length > 0;
}
