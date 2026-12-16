import assert from "node:assert/strict";
import argon2 from "argon2";
import { sql } from "drizzle-orm";
import { createDb, withUserRls } from "./index";
import { offices, sales, userOffices, users } from "./schema";
import { SEED_DEFAULT_PASSWORD, SEED_OFFICE_IDS, SEED_USER_IDS } from "./seed";

async function verifyDatabase(migrationUrl: string, appUrl: string) {
  // 1. Verify tables, counts, generated totals, and argon2 hashes via owner connection
  const ownerConn = createDb(migrationUrl);
  try {
    const officeRows = await ownerConn.db.select().from(offices);
    assert.equal(officeRows.length, 2, "Expected 2 seeded offices");

    const userRows = await ownerConn.db.select().from(users);
    assert.equal(userRows.length, 4, "Expected 4 seeded users");

    for (const user of userRows) {
      const valid = await argon2.verify(user.passwordHash, SEED_DEFAULT_PASSWORD);
      assert.equal(valid, true, `Expected valid argon2 hash for ${user.email}`);
    }

    const userOfficeRows = await ownerConn.db.select().from(userOffices);
    assert.equal(userOfficeRows.length, 6, "Expected 6 user_offices assignments");

    const salesRows = await ownerConn.db.select().from(sales);
    assert.equal(salesRows.length, 24, "Expected 24 seeded sales records");

    for (const row of salesRows) {
      assert.equal(
        row.total,
        row.quantity * row.unitPrice - row.discount,
        `Generated total mismatch for sale ${row.id}`,
      );
    }

    // Verify app role flags (NOSUPERUSER, NOBYPASSRLS)
    const appUser = decodeURIComponent(new URL(appUrl).username);
    const roleInfo = await ownerConn.pool.query<{
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = $1", [appUser]);

    assert.equal(roleInfo.rows.length, 1, `Role ${appUser} must exist`);
    assert.equal(roleInfo.rows[0]?.rolsuper, false, `${appUser} must be NOSUPERUSER`);
    assert.equal(roleInfo.rows[0]?.rolbypassrls, false, `${appUser} must be NOBYPASSRLS`);
  } finally {
    await ownerConn.pool.end();
  }

  // 2. Verify PostgreSQL RLS isolation via restricted app role
  const appConn = createDb(appUrl);
  try {
    // Unset app.user_id -> 0 rows, no UUID cast error
    const unsetRows = await appConn.db.select().from(sales);
    assert.equal(unsetRows.length, 0, "Expected 0 sales when app.user_id is unset");

    // Empty app.user_id -> 0 rows, no UUID cast error
    const emptyRows = await withUserRls(appConn.db, "", (tx) => tx.select().from(sales));
    assert.equal(emptyRows.length, 0, "Expected 0 sales when app.user_id is empty");

    // User 1 (Superadmin) -> all 24 sales (Jakarta + Surabaya)
    const user1Rows = await withUserRls(appConn.db, SEED_USER_IDS.superadmin, (tx) =>
      tx.select().from(sales),
    );
    assert.equal(user1Rows.length, 24, "User 1 should see all 24 sales");

    // User 2 -> Jakarta only (12 sales)
    const user2Rows = await withUserRls(appConn.db, SEED_USER_IDS.user2, (tx) =>
      tx.select().from(sales),
    );
    assert.equal(user2Rows.length, 12, "User 2 should see 12 Jakarta sales");
    assert.ok(
      user2Rows.every((r) => r.officeId === SEED_OFFICE_IDS.jakarta),
      "User 2 must only see Jakarta sales",
    );

    // User 3 -> Surabaya only (12 sales)
    const user3Rows = await withUserRls(appConn.db, SEED_USER_IDS.user3, (tx) =>
      tx.select().from(sales),
    );
    assert.equal(user3Rows.length, 12, "User 3 should see 12 Surabaya sales");
    assert.ok(
      user3Rows.every((r) => r.officeId === SEED_OFFICE_IDS.surabaya),
      "User 3 must only see Surabaya sales",
    );

    // User 4 -> all 24 sales (Jakarta + Surabaya)
    const user4Rows = await withUserRls(appConn.db, SEED_USER_IDS.user4, (tx) =>
      tx.select().from(sales),
    );
    assert.equal(user4Rows.length, 24, "User 4 should see all 24 sales");

    // Verify app role cannot mutate sales table
    let insertBlocked = false;
    try {
      await appConn.db.execute(
        sql`INSERT INTO sales (office_id, product_name, category, quantity, unit_price, sold_at)
            VALUES (${SEED_OFFICE_IDS.jakarta}, 'Unauthorized', 'Test', 1, 1000, now())`,
      );
    } catch {
      insertBlocked = true;
    }
    assert.equal(insertBlocked, true, "Restricted app role must not be able to INSERT into sales");
  } finally {
    await appConn.pool.end();
  }
}

async function main() {
  const migrationUrl = process.env.DATABASE_MIGRATION_URL;
  const appUrl = process.env.DATABASE_URL;
  if (!migrationUrl || !appUrl) {
    throw new Error("Both DATABASE_MIGRATION_URL and DATABASE_URL are required.");
  }

  await verifyDatabase(migrationUrl, appUrl);
  console.log("All database schema, seed, argon2, and RLS assertions passed!");
}

main().catch((error: unknown) => {
  console.error("Database verification failed:", error);
  process.exit(1);
});
