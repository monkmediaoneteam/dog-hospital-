import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbUrl = process.env.DATABASE_URL || process.env._DATABASE_URL;
  const hasDbUrl = Boolean(dbUrl);
  let host = "unset";
  let port = "unset";

  if (dbUrl) {
    try {
      const u = new URL(dbUrl);
      host = u.hostname;
      port = u.port || "5432";
    } catch {
      host = "invalid-url";
    }
  }

  try {
    const res = await pool.query("SELECT COUNT(*)::int AS user_count FROM users");
    return NextResponse.json({
      ok: true,
      hasDbUrl,
      host,
      port,
      userCount: res.rows[0]?.user_count ?? 0,
    });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    return NextResponse.json(
      {
        ok: false,
        hasDbUrl,
        host,
        port,
        errorCode: e.code || "UNKNOWN",
        errorMessage: e.message || "Database connection failed",
      },
      { status: 500 }
    );
  }
}
