import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
};

function normalizeDbUrl(raw: string): string {
  const schemeIdx = raw.indexOf("://");
  const lastAt = raw.lastIndexOf("@");
  if (schemeIdx === -1 || lastAt === -1) return raw;
  const creds = raw.slice(schemeIdx + 3, lastAt);
  const colonIdx = creds.indexOf(":");
  if (colonIdx === -1) return raw;
  const user = creds.slice(0, colonIdx);
  const pass = creds.slice(colonIdx + 1);
  // If password contains unencoded '@' or '#', encode it safely
  if (pass.includes("@") || pass.includes("#") || pass.includes("?")) {
    return `${raw.slice(0, schemeIdx + 3)}${user}:${encodeURIComponent(pass)}${raw.slice(lastAt)}`;
  }
  return raw;
}

function getConnectionConfig() {
  const rawUrl = process.env.DATABASE_URL || process.env._DATABASE_URL;
  if (rawUrl) {
    const dbUrl = normalizeDbUrl(rawUrl);
    const isLocal =
      dbUrl.includes("localhost") ||
      dbUrl.includes("127.0.0.1");
    return {
      connectionString: dbUrl,
      ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
    };
  }
  return {
    host: process.env.PGHOST || "127.0.0.1",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "postgres",
    password: process.env.PGPASSWORD || "61204",
    database: process.env.PGDATABASE || "dhruv_pet_hospital",
  };
}

export const pool =
  globalForPg.pgPool ??
  new Pool({
    ...getConnectionConfig(),
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number | null }> {
  const res = await pool.query(text, params);
  return { rows: res.rows as T[], rowCount: res.rowCount };
}

export async function touchSync(): Promise<void> {
  try {
    await pool.query("UPDATE sync_state SET last_updated = NOW() WHERE id = 1");
  } catch {
    // ignore if sync_state not ready
  }
}
