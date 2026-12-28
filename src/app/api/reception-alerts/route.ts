import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";
import { receptionAlertEmitter } from "@/lib/alertBus";

export async function GET() {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["reception", "doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const res = await query<{
    id: number;
    doctor_id: number | null;
    doctor_name: string;
    message: string;
    status: string;
    created_at: string;
  }>(
    `SELECT id, doctor_id, doctor_name, message, status, created_at
     FROM reception_alerts
     WHERE status = 'active'
     ORDER BY created_at DESC
     LIMIT 5`
  );

  return NextResponse.json({ alerts: res.rows });
}

const createAlertSchema = z.object({
  message: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = createAlertSchema.safeParse(body);
  const customMessage = parsed.success ? parsed.data.message : undefined;
  const message =
    customMessage || `${session.fullName} needs assistance at the consultation room.`;

  const res = await query<{
    id: number;
    doctor_id: number | null;
    doctor_name: string;
    message: string;
    status: string;
    created_at: string;
  }>(
    `INSERT INTO reception_alerts (doctor_id, doctor_name, message, status)
     VALUES ($1, $2, $3, 'active')
     RETURNING id, doctor_id, doctor_name, message, status, created_at`,
    [session.doctorId ?? null, session.fullName, message]
  );

  const alert = res.rows[0];
  await touchSync();
  receptionAlertEmitter.emit("event", { type: "alert", alert });

  return NextResponse.json({ alert }, { status: 201 });
}

const ackSchema = z.object({
  alertId: z.coerce.number().int().positive().optional(),
});

export async function PATCH(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["reception"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ackSchema.safeParse(body);
  const alertId = parsed.success ? parsed.data.alertId : undefined;

  if (alertId) {
    await query(
      `UPDATE reception_alerts
       SET status = 'acknowledged', acknowledged_at = NOW()
       WHERE id = $1`,
      [alertId]
    );
  } else {
    await query(
      `UPDATE reception_alerts
       SET status = 'acknowledged', acknowledged_at = NOW()
       WHERE status = 'active'`
    );
  }

  await touchSync();
  receptionAlertEmitter.emit("event", { type: "acknowledged", alertId });

  return NextResponse.json({ ok: true });
}
