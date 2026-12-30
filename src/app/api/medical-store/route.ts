import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

export async function GET() {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["medical_store", "doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  // Return ONLY client name, phone number, medications, report/prescription description, and store status
  const rxRes = await query<{
    id: number;
    appointment_id: number;
    client_name: string;
    client_phone: string;
    diagnosis: string;
    client_guidance: string;
    treatment_notes: string;
    medical_store_status: "pending" | "done";
    dispensed_at: string | null;
    created_at: string;
    report_descriptions: string | null;
  }>(
    `SELECT
       pr.id,
       pr.appointment_id,
       c.full_name AS client_name,
       c.phone AS client_phone,
       pr.diagnosis,
       pr.client_guidance,
       pr.treatment_notes,
       pr.medical_store_status,
       pr.dispensed_at,
       pr.created_at,
       (
         SELECT STRING_AGG(
           COALESCE(mr.report_name, '') ||
           CASE WHEN COALESCE(mr.doctor_remarks, '') <> '' THEN ': ' || mr.doctor_remarks ELSE '' END,
           ' | '
         )
         FROM medical_reports mr
         WHERE mr.pet_id = pr.pet_id
           AND (mr.appointment_id = pr.appointment_id OR mr.appointment_id IS NULL)
       ) AS report_descriptions
     FROM prescriptions pr
     JOIN appointments a ON a.id = pr.appointment_id
     JOIN clients c ON c.id = a.client_id
     ORDER BY pr.created_at DESC`
  );

  const rxIds = rxRes.rows.map((r) => r.id);
  const medsByRx: Record<
    number,
    Array<{
      medication_name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions: string;
    }>
  > = {};

  if (rxIds.length > 0) {
    const medsRes = await query<{
      prescription_id: number;
      medication_name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions: string;
    }>(
      `SELECT prescription_id, medication_name, dosage, frequency, duration, instructions
       FROM medications
       WHERE prescription_id = ANY($1::int[])
       ORDER BY id ASC`,
      [rxIds]
    );
    for (const m of medsRes.rows) {
      if (!medsByRx[m.prescription_id]) medsByRx[m.prescription_id] = [];
      medsByRx[m.prescription_id].push({
        medication_name: m.medication_name,
        dosage: m.dosage,
        frequency: m.frequency,
        duration: m.duration,
        instructions: m.instructions,
      });
    }
  }

  const orders = rxRes.rows.map((row) => ({
    id: row.id,
    client_name: row.client_name,
    client_phone: row.client_phone,
    report_description: [
      row.diagnosis,
      row.client_guidance || row.treatment_notes,
      row.report_descriptions,
    ]
      .filter((s) => s && s.trim().length > 0)
      .join(" — "),
    medications: medsByRx[row.id] ?? [],
    medical_store_status: row.medical_store_status || "pending",
    dispensed_at: row.dispensed_at,
    created_at: row.created_at,
  }));

  return NextResponse.json({ orders });
}

const patchSchema = z.object({
  prescriptionId: z.coerce.number().int().positive(),
  status: z.enum(["pending", "done"]).default("done"),
});

export async function PATCH(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["medical_store", "doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request" },
      { status: 400 }
    );
  }

  const { prescriptionId, status } = parsed.data;
  try {
    const res = await query(
      `UPDATE prescriptions
       SET medical_store_status = $1::text,
           dispensed_at = CASE WHEN $1::text = 'done' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, medical_store_status, dispensed_at`,
      [status, prescriptionId]
    );

    if (!res.rows[0]) {
      return NextResponse.json(
        { error: "Prescription not found" },
        { status: 404 }
      );
    }

    await touchSync();
    return NextResponse.json({ order: res.rows[0] });
  } catch (err) {
    console.error("Failed to update medical store status:", err);
    const message =
      err instanceof Error ? err.message : "Database error while updating status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
