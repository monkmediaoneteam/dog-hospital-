import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { seedDatabase } from "./seed";

let initPromise: Promise<void> | null = null;

async function createDatabaseIfMissing() {
  let host = process.env.PGHOST || "127.0.0.1";
  let port = Number(process.env.PGPORT || 5432);
  let user = process.env.PGUSER || "postgres";
  let password = process.env.PGPASSWORD || "61204";
  let targetDb = process.env.PGDATABASE || "dhruv_pet_hospital";

  if (process.env.DATABASE_URL) {
    try {
      const url = new URL(process.env.DATABASE_URL);
      host = url.hostname || host;
      port = Number(url.port || port);
      user = decodeURIComponent(url.username || user);
      password = decodeURIComponent(url.password || password);
      const dbFromPath = url.pathname.replace(/^\//, "");
      if (dbFromPath) targetDb = dbFromPath;
    } catch {
      // fall back to PG* env vars
    }
  }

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
  const dbUrl = process.env.DATABASE_URL || process.env._DATABASE_URL || "";
  const isRemote =
    dbUrl.length > 0 &&
    !dbUrl.includes("localhost") &&
    !dbUrl.includes("127.0.0.1");

  if (!isRemote) {
    await createDatabaseIfMissing();
  }

  // Fast path: if tables and users already exist (e.g. Supabase), ensure incremental columns & return
  try {
    const check = await pool.query("SELECT 1 FROM users LIMIT 1");
    if ((check.rowCount ?? 0) > 0) {
      await pool.query(`
        ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(5,2);
        ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS temperature_f NUMERIC(5,2);
        ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS follow_up_date DATE;
      `);
      return;
    }
  } catch {
    // Table does not exist yet — run schema.sql below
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
