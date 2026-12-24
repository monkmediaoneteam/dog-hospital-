import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const { errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const res = await query<{ last_updated: string }>(
    "SELECT last_updated FROM sync_state WHERE id = 1"
  );
  return NextResponse.json({
    lastUpdated: res.rows[0]?.last_updated ?? new Date().toISOString(),
  });
}
