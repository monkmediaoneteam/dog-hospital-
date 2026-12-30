import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const updateAppointmentSchema = z.object({
  doctor_id: z.coerce.number().int().positive().nullable().optional(),
  appointment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  appointment_time: z.string().trim().min(2).optional(),
  reason: z.string().trim().min(3).optional(),
  priority: z.enum(["normal", "emergency"]).optional(),
  status: z
    .enum(["scheduled", "checked_in", "in_progress", "completed", "cancelled"])
    .optional(),
  reception_notes: z.string().trim().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const aptId = Number(id);
  if (!Number.isInteger(aptId)) {
    return NextResponse.json({ error: "Invalid appointment ID" }, { status: 400 });
  }

  const existing = await query<{
    id: number;
    client_id: number;
    doctor_id: number | null;
    status: string;
  }>("SELECT id, client_id, doctor_id, status FROM appointments WHERE id = $1", [
    aptId,
  ]);
  const apt = existing.rows[0];
  if (!apt) {
    return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update" },
      { status: 400 }
    );
  }
  const d = parsed.data;

  if (session.role === "client") {
    if (apt.client_id !== session.clientId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (d.status !== "cancelled") {
      return NextResponse.json(
        { error: "Clients can only cancel their own appointments" },
        { status: 403 }
      );
    }
    const res = await query(
      `UPDATE appointments SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [aptId]
    );
    await touchSync();
    return NextResponse.json({ appointment: res.rows[0] });
  }

  if (session.role === "doctor") {
    if (apt.doctor_id !== null && apt.doctor_id !== session.doctorId) {
      return NextResponse.json(
        { error: "Doctors can only update their assigned or unassigned appointments" },
        { status: 403 }
      );
    }
    const res = await query(
      `UPDATE appointments
       SET status = COALESCE($1, status),
           doctor_id = COALESCE(doctor_id, $3),
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [d.status ?? null, aptId, session.doctorId]
    );
    await touchSync();
    return NextResponse.json({ appointment: res.rows[0] });
  }

  // Receptionist full management
  const res = await query(
    `UPDATE appointments
     SET doctor_id = CASE WHEN $1::boolean THEN $2 ELSE doctor_id END,
         appointment_date = COALESCE($3, appointment_date),
         appointment_time = COALESCE($4, appointment_time),
         reason = COALESCE($5, reason),
         priority = COALESCE($6, priority),
         status = COALESCE($7, status),
         reception_notes = COALESCE($8, reception_notes),
         updated_at = NOW()
     WHERE id = $9
     RETURNING *, TO_CHAR(appointment_date, 'YYYY-MM-DD') AS appointment_date`,
    [
      d.doctor_id !== undefined,
      d.doctor_id ?? null,
      d.appointment_date ?? null,
      d.appointment_time ?? null,
      d.reason ?? null,
      d.priority ?? null,
      d.status ?? null,
      d.reception_notes ?? null,
      aptId,
    ]
  );

  await touchSync();
  return NextResponse.json({ appointment: res.rows[0] });
}
