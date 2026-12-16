import path from "node:path";
import argon2 from "argon2";
import { createDb } from "./index";
import { offices, sales, userOffices, users } from "./schema";

export const SEED_OFFICE_IDS = {
  jakarta: "01940000-0000-7000-8000-000000000001",
  surabaya: "01940000-0000-7000-8000-000000000002",
} as const;

export const SEED_USER_IDS = {
  superadmin: "01940000-0000-7000-8001-000000000001",
  user2: "01940000-0000-7000-8001-000000000002",
  user3: "01940000-0000-7000-8001-000000000003",
  user4: "01940000-0000-7000-8001-000000000004",
} as const;

export const SEED_DEFAULT_PASSWORD = "Password123!";

const SEED_OFFICES = [
  { id: SEED_OFFICE_IDS.jakarta, code: "jakarta", name: "Jakarta" },
  { id: SEED_OFFICE_IDS.surabaya, code: "surabaya", name: "Surabaya" },
] as const;

const SEED_USERS = [
  {
    id: SEED_USER_IDS.superadmin,
    email: "superadmin@alexamedika.com",
    password: SEED_DEFAULT_PASSWORD,
    allowDashboardChart: true,
    allowDashboardTable: true,
    allowComponentLibrary: true,
    allowUserManagement: true,
    officeIds: [SEED_OFFICE_IDS.jakarta, SEED_OFFICE_IDS.surabaya],
  },
  {
    id: SEED_USER_IDS.user2,
    email: "user2@alexamedika.com",
    password: SEED_DEFAULT_PASSWORD,
    allowDashboardChart: true,
    allowDashboardTable: false,
    allowComponentLibrary: false,
    allowUserManagement: false,
    officeIds: [SEED_OFFICE_IDS.jakarta],
  },
  {
    id: SEED_USER_IDS.user3,
    email: "user3@alexamedika.com",
    password: SEED_DEFAULT_PASSWORD,
    allowDashboardChart: false,
    allowDashboardTable: true,
    allowComponentLibrary: false,
    allowUserManagement: false,
    officeIds: [SEED_OFFICE_IDS.surabaya],
  },
  {
    id: SEED_USER_IDS.user4,
    email: "user4@alexamedika.com",
    password: SEED_DEFAULT_PASSWORD,
    allowDashboardChart: true,
    allowDashboardTable: true,
    allowComponentLibrary: true,
    allowUserManagement: false,
    officeIds: [SEED_OFFICE_IDS.jakarta, SEED_OFFICE_IDS.surabaya],
  },
] as const;

const SEED_SALES = [
  // Jakarta (12 records across Jul–Dec 2026)
  {
    id: "01940000-0000-7000-8002-000000000001",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Paracetamol 500mg Box",
    category: "Pharmaceuticals",
    quantity: 120,
    unitPrice: 25000,
    discount: 100000,
    soldAt: new Date("2026-07-08T03:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000002",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Digital Blood Pressure Monitor",
    category: "Diagnostics",
    quantity: 15,
    unitPrice: 450000,
    discount: 250000,
    soldAt: new Date("2026-07-21T06:30:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000003",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Nitrile Examination Gloves (100pcs)",
    category: "Consumables",
    quantity: 80,
    unitPrice: 85000,
    discount: 200000,
    soldAt: new Date("2026-08-05T04:15:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000004",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Amoxicillin 500mg Strip Pack",
    category: "Pharmaceuticals",
    quantity: 95,
    unitPrice: 42000,
    discount: 90000,
    soldAt: new Date("2026-08-19T08:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000005",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Portable Pulse Oximeter",
    category: "Diagnostics",
    quantity: 30,
    unitPrice: 185000,
    discount: 150000,
    soldAt: new Date("2026-09-07T02:45:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000006",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Nebulizer Compressor Unit",
    category: "Equipment",
    quantity: 12,
    unitPrice: 680000,
    discount: 360000,
    soldAt: new Date("2026-09-24T07:10:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000007",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Surgical Face Mask 3-Ply (50pcs)",
    category: "Consumables",
    quantity: 200,
    unitPrice: 32000,
    discount: 300000,
    soldAt: new Date("2026-10-06T05:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000008",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Infrared Forehead Thermometer",
    category: "Diagnostics",
    quantity: 24,
    unitPrice: 275000,
    discount: 200000,
    soldAt: new Date("2026-10-22T09:20:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000009",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Vitamin D3 1000 IU Bottle",
    category: "Pharmaceuticals",
    quantity: 70,
    unitPrice: 95000,
    discount: 150000,
    soldAt: new Date("2026-11-09T03:30:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000010",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Patient Monitor 5-Parameter",
    category: "Equipment",
    quantity: 2,
    unitPrice: 4850000,
    discount: 500000,
    soldAt: new Date("2026-11-23T06:45:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000011",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Sterile IV Catheter Set",
    category: "Consumables",
    quantity: 140,
    unitPrice: 38000,
    discount: 120000,
    soldAt: new Date("2026-12-04T04:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000012",
    officeId: SEED_OFFICE_IDS.jakarta,
    productName: "Blood Glucose Test Strips (50pcs)",
    category: "Diagnostics",
    quantity: 55,
    unitPrice: 145000,
    discount: 175000,
    soldAt: new Date("2026-12-14T08:15:00Z"),
  },

  // Surabaya (12 records across Jul–Dec 2026)
  {
    id: "01940000-0000-7000-8002-000000000013",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Paracetamol 500mg Box",
    category: "Pharmaceuticals",
    quantity: 90,
    unitPrice: 25000,
    discount: 50000,
    soldAt: new Date("2026-07-11T03:30:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000014",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Sterile Gauze Pads (100pcs)",
    category: "Consumables",
    quantity: 110,
    unitPrice: 48000,
    discount: 180000,
    soldAt: new Date("2026-07-26T05:15:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000015",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Digital Blood Pressure Monitor",
    category: "Diagnostics",
    quantity: 10,
    unitPrice: 450000,
    discount: 150000,
    soldAt: new Date("2026-08-08T04:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000016",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Wheelchair Foldable Standard",
    category: "Equipment",
    quantity: 6,
    unitPrice: 1350000,
    discount: 300000,
    soldAt: new Date("2026-08-22T07:45:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000017",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Omeprazole 20mg Capsule Box",
    category: "Pharmaceuticals",
    quantity: 85,
    unitPrice: 54000,
    discount: 90000,
    soldAt: new Date("2026-09-10T02:30:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000018",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Nitrile Examination Gloves (100pcs)",
    category: "Consumables",
    quantity: 65,
    unitPrice: 85000,
    discount: 125000,
    soldAt: new Date("2026-09-25T06:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000019",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Portable Pulse Oximeter",
    category: "Diagnostics",
    quantity: 22,
    unitPrice: 185000,
    discount: 70000,
    soldAt: new Date("2026-10-12T04:40:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000020",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Nebulizer Compressor Unit",
    category: "Equipment",
    quantity: 8,
    unitPrice: 680000,
    discount: 240000,
    soldAt: new Date("2026-10-27T08:10:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000021",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Vitamin C 1000mg Effervescent",
    category: "Pharmaceuticals",
    quantity: 100,
    unitPrice: 62000,
    discount: 200000,
    soldAt: new Date("2026-11-11T03:15:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000022",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Surgical Face Mask 3-Ply (50pcs)",
    category: "Consumables",
    quantity: 150,
    unitPrice: 32000,
    discount: 150000,
    soldAt: new Date("2026-11-26T05:50:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000023",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Stethoscope Dual-Head Classic",
    category: "Equipment",
    quantity: 14,
    unitPrice: 520000,
    discount: 180000,
    soldAt: new Date("2026-12-06T07:00:00Z"),
  },
  {
    id: "01940000-0000-7000-8002-000000000024",
    officeId: SEED_OFFICE_IDS.surabaya,
    productName: "Blood Glucose Test Strips (50pcs)",
    category: "Diagnostics",
    quantity: 40,
    unitPrice: 145000,
    discount: 100000,
    soldAt: new Date("2026-12-15T06:25:00Z"),
  },
] as const;

export async function runSeed(connectionString: string): Promise<void> {
  const { db, pool } = createDb(connectionString);

  try {
    await db
      .insert(offices)
      .values([...SEED_OFFICES])
      .onConflictDoNothing({ target: offices.id });

    for (const user of SEED_USERS) {
      const passwordHash = await argon2.hash(user.password, { type: argon2.argon2id });

      await db
        .insert(users)
        .values({
          id: user.id,
          email: user.email,
          passwordHash,
          allowDashboardChart: user.allowDashboardChart,
          allowDashboardTable: user.allowDashboardTable,
          allowComponentLibrary: user.allowComponentLibrary,
          allowUserManagement: user.allowUserManagement,
        })
        .onConflictDoNothing({ target: users.id });

      await db
        .insert(userOffices)
        .values(
          user.officeIds.map((officeId) => ({
            userId: user.id,
            officeId,
          })),
        )
        .onConflictDoNothing();
    }

    await db
      .insert(sales)
      .values([...SEED_SALES])
      .onConflictDoNothing({ target: sales.id });
  } finally {
    await pool.end();
  }
}

async function main() {
  const connectionString = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required to run seeding.");
  }

  await runSeed(connectionString);
  console.log("Database seeding completed (2 offices, 4 users, 24 sales records).");
}

const isDirectExecution =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exit(1);
  });
}
