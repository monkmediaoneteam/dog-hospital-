import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

const medicationSchema = z.object({
  medication_name: z.string().trim().min(1, "Medication name is required"),
  dosage: z.string().trim().min(1, "Dosage is required"),
  frequency: z.string().trim().min(1, "Frequency is required"),
  duration: z.string().trim().min(1, "Duration is required"),
  instructions: z.string().trim().optional().default(""),
});

const createPrescriptionSchema = z.object({
  appointment_id: z.coerce.number().int().positive(),
  pet_id: z.coerce.number().int().positive(),
  diagnosis: z.string().trim().min(2, "Diagnosis is required"),
  treatment_notes: z.string().trim().optional().default(""),
  client_guidance: z.string().trim().optional().default(""),
  is_visible_to_client: z.boolean().optional().default(true),
  mark_completed: z.boolean().optional().default(true),
  weight_kg: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(0.1).max(150).nullable().optional()
  ),
  temperature_f: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(90).max(115).nullable().optional()
  ),
  follow_up_date: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  medications: z.array(medicationSchema).min(1, "Add at least one medication"),
});

export async function GET(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const petIdParam = req.nextUrl.searchParams.get("petId");
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (session.role === "client") {
    params.push(session.clientId);
    conditions.push(`p.client_id = $${params.length}`);
    conditions.push(`pr.is_visible_to_client = TRUE`);
  }

  if (petIdParam) {
    params.push(Number(petIdParam));
    conditions.push(`pr.pet_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  // Strictly omit treatment_notes for clients!
  const internalNotesCol =
    session.role === "doctor" ? "pr.treatment_notes," : "";

  const rxRes = await query<{ id: number } & Record<string, unknown>>(
    `SELECT pr.id, pr.appointment_id, pr.pet_id, pr.doctor_id,
            pr.diagnosis, ${internalNotesCol} pr.client_guidance,
            pr.is_visible_to_client, pr.medical_store_status, pr.dispensed_at,
            pr.weight_kg, pr.temperature_f,
            TO_CHAR(pr.follow_up_date, 'YYYY-MM-DD') AS follow_up_date,
            pr.created_at,
            p.name AS pet_name,
            p.breed AS pet_breed,
            p.age_years AS pet_age_years,
            p.age_months AS pet_age_months,
            p.gender AS pet_gender,
            c.full_name AS client_name,
            c.client_code,
            d.full_name AS doctor_name,
            d.qualification AS doctor_qualification,
            a.appointment_code,
            TO_CHAR(a.appointment_date, 'YYYY-MM-DD') AS appointment_date
     FROM prescriptions pr
     JOIN pets p ON p.id = pr.pet_id
     JOIN clients c ON c.id = p.client_id
     LEFT JOIN doctors d ON d.id = pr.doctor_id
     LEFT JOIN appointments a ON a.id = pr.appointment_id
     ${whereClause}
     ORDER BY pr.created_at DESC, pr.id DESC`,
    params
  );

  const rxIds = rxRes.rows.map((r) => r.id);
  const medsByRx: Record<number, Record<string, unknown>[]> = {};

  if (rxIds.length > 0) {
    const medsRes = await query<{ prescription_id: number } & Record<string, unknown>>(
      `SELECT * FROM medications WHERE prescription_id = ANY($1::int[]) ORDER BY id ASC`,
      [rxIds]
    );
    for (const m of medsRes.rows) {
      if (!medsByRx[m.prescription_id]) medsByRx[m.prescription_id] = [];
      medsByRx[m.prescription_id].push(m);
    }
  }

  const prescriptions = rxRes.rows.map((rx) => ({
    ...rx,
    medications: medsByRx[rx.id] ?? [],
  }));

  return NextResponse.json({ prescriptions });
}

export async function POST(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["doctor"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createPrescriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid prescription data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const dbClient = await pool.connect();

  try {
    await dbClient.query("BEGIN");

    const rxRes = await dbClient.query(
      `INSERT INTO prescriptions (appointment_id, pet_id, doctor_id, diagnosis, treatment_notes, client_guidance, is_visible_to_client, weight_kg, temperature_f, follow_up_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *, TO_CHAR(follow_up_date, 'YYYY-MM-DD') AS follow_up_date`,
      [
        d.appointment_id,
        d.pet_id,
        session.doctorId,
        d.diagnosis,
        d.treatment_notes,
        d.client_guidance,
        d.is_visible_to_client,
        d.weight_kg ?? null,
        d.temperature_f ?? null,
        d.follow_up_date ?? null,
      ]
    );
    const rx = rxRes.rows[0];

    if (d.weight_kg && d.weight_kg > 0) {
      await dbClient.query(
        `UPDATE pets SET weight_kg = $1, updated_at = NOW() WHERE id = $2`,
        [d.weight_kg, d.pet_id]
      );
    }
    const meds = [];

    for (const m of d.medications) {
      const mRes = await dbClient.query(
        `INSERT INTO medications (prescription_id, medication_name, dosage, frequency, duration, instructions)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [rx.id, m.medication_name, m.dosage, m.frequency, m.duration, m.instructions]
      );
      meds.push(mRes.rows[0]);
    }

    if (d.mark_completed) {
      await dbClient.query(
        `UPDATE appointments SET status = 'completed', updated_at = NOW() WHERE id = $1`,
        [d.appointment_id]
      );
    }

    await dbClient.query("COMMIT");
    await touchSync();

    return NextResponse.json(
      { prescription: { ...rx, medications: meds } },
      { status: 201 }
    );
  } catch (err) {
    await dbClient.query("ROLLBACK");
    console.error("Create prescription error:", err);
    return NextResponse.json(
      { error: "Failed to save prescription" },
      { status: 500 }
    );
  } finally {
    dbClient.release();
  }
}
