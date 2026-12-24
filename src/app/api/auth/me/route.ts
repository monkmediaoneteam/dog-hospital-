import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

export async function GET() {
  await ensureDbReady(pool);
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  let profile: Record<string, unknown> | null = null;
  if (session.role === "client" && session.clientId) {
    const res = await query(
      "SELECT * FROM clients WHERE id = $1 LIMIT 1",
      [session.clientId]
    );
    profile = res.rows[0] ?? null;
  } else if (session.role === "doctor" && session.doctorId) {
    const res = await query(
      "SELECT * FROM doctors WHERE id = $1 LIMIT 1",
      [session.doctorId]
    );
    profile = res.rows[0] ?? null;
  }

  return NextResponse.json({ user: session, profile });
}
