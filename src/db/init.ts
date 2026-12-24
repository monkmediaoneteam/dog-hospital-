import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { seedDatabase } from "./seed";

let initPromise: Promise<void> | null = null;

async function createDatabaseIfMissing() {
  const host = process.env.PGHOST || "127.0.0.1";
  const port = Number(process.env.PGPORT || 5432);
  const user = process.env.PGUSER || "postgres";
  const password = process.env.PGPASSWORD || "61204";
  const targetDb = process.env.PGDATABASE || "dog_hospital";

  const adminPool = new Pool({
    host,
    port,
    user,
    password,
    database: "postgres",
    connectionTimeoutMillis: 5000,
  });

  try {
    const res = await adminPool.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [targetDb]
    );
    if (res.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${targetDb}"`);
    }
  } finally {
    await adminPool.end();
  }
}

export async function runDbInit(pool: Pool): Promise<void> {
  if (!process.env.DATABASE_URL) {
    await createDatabaseIfMissing();
  }
  const schemaPath = path.join(process.cwd(), "src", "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(sql);
  await seedDatabase(pool);
}

export async function ensureDbReady(pool: Pool): Promise<void> {
  if (!initPromise) {
    initPromise = runDbInit(pool).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// Allow running directly via `npm run db:init`
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("init.ts");

if (isDirectRun) {
  (async () => {
    const { pool } = await import("../lib/db");
    try {
      await runDbInit(pool);
      console.log("Database initialized and seeded successfully.");
      process.exit(0);
    } catch (err) {
      console.error("Database initialization failed:", err);
      process.exit(1);
    }
  })();
}
