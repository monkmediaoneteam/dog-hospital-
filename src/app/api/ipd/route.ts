import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

export async function GET(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth([
    "client",
    "reception",
    "doctor",
  ]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const statusFilter = req.nextUrl.searchParams.get("status") || "";
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (session.role === "client") {
    params.push(session.clientId);
    conditions.push(`ipd.client_id = $${params.length}`);
  }
  if (statusFilter === "admitted" || statusFilter === "discharged") {
    params.push(statusFilter);
    conditions.push(`ipd.status = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const admRes = await query<{ id: number } & Record<string, unknown>>(
    `SELECT ipd.*,
            p.name AS pet_name, p.breed AS pet_breed, p.photo_url AS pet_photo,
            c.full_name AS client_name, c.client_code, c.phone AS client_phone,
            d.full_name AS doctor_name
     FROM ipd_admissions ipd
     JOIN pets p ON p.id = ipd.pet_id
     JOIN clients c ON c.id = ipd.client_id
     LEFT JOIN doctors d ON d.id = ipd.doctor_id
     ${whereClause}
     ORDER BY CASE WHEN ipd.status = 'admitted' THEN 0 ELSE 1 END, ipd.admitted_at DESC`,
    params
  );

  const ids = admRes.rows.map((r) => r.id);
  const vitalsByAdm: Record<number, Record<string, unknown>[]> = {};

  if (ids.length > 0) {
    const vRes = await query<{ admission_id: number } & Record<string, unknown>>(
      `SELECT * FROM ipd_vitals WHERE admission_id = ANY($1::int[]) ORDER BY recorded_at DESC`,
      [ids]
    );
    for (const v of vRes.rows) {
      if (!vitalsByAdm[v.admission_id]) vitalsByAdm[v.admission_id] = [];
      vitalsByAdm[v.admission_id].push(v);
    }
  }

  const admissions = admRes.rows.map((a) => ({
    ...a,
    vitals: vitalsByAdm[a.id] ?? [],
  }));

  return NextResponse.json({ admissions });
}

const admitSchema = z.object({
  pet_id: z.coerce.number().int().positive(),
  doctor_id: z.coerce.number().int().positive().nullable().optional(),
  cage_number: z.string().trim().min(1, "Cage / Bed number is required"),
  admission_reason: z.string().trim().min(3, "Admission reason is required"),
});

export async function POST(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["reception", "doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const body = await req.json();
  const parsed = admitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid IPD admission data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const petRes = await query<{ client_id: number }>(
    "SELECT client_id FROM pets WHERE id = $1 LIMIT 1",
    [d.pet_id]
  );
  if (!petRes.rows[0]) {
    return NextResponse.json({ error: "Pet not found" }, { status: 404 });
  }

  const doctorId =
    d.doctor_id ?? (session.role === "doctor" ? session.doctorId ?? null : null);

  const res = await query(
    `INSERT INTO ipd_admissions (pet_id, client_id, doctor_id, cage_number, admission_reason, status)
     VALUES ($1, $2, $3, $4, $5, 'admitted')
     RETURNING *`,
    [d.pet_id, petRes.rows[0].client_id, doctorId, d.cage_number, d.admission_reason]
  );

  await touchSync();
  return NextResponse.json({ admission: res.rows[0] }, { status: 201 });
}

const patchIpdSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_vitals"),
    admission_id: z.coerce.number().int().positive(),
    temperature_f: z.string().trim().optional().default(""),
    heart_rate_bpm: z.string().trim().optional().default(""),
    iv_drip_status: z.string().trim().optional().default(""),
    appetite_notes: z.string().trim().optional().default(""),
    vitals_notes: z.string().trim().optional().default(""),
  }),
  z.object({
    action: z.literal("discharge"),
    admission_id: z.coerce.number().int().positive(),
    discharge_summary: z.string().trim().min(3, "Discharge summary is required"),
  }),
  z.object({
    action: z.literal("update_cage"),
    admission_id: z.coerce.number().int().positive(),
    cage_number: z.string().trim().min(1),
  }),
]);

export async function PATCH(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["reception", "doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const body = await req.json();
  const parsed = patchIpdSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid IPD update" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.action === "add_vitals") {
    if (session.role !== "doctor") {
      return NextResponse.json(
        { error: "Only doctors can log clinical vitals" },
        { status: 403 }
      );
    }
    const res = await query(
      `INSERT INTO ipd_vitals (admission_id, temperature_f, heart_rate_bpm, iv_drip_status, appetite_notes, vitals_notes, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        d.admission_id,
        d.temperature_f,
        d.heart_rate_bpm,
        d.iv_drip_status,
        d.appetite_notes,
        d.vitals_notes,
        session.fullName,
      ]
    );
    await touchSync();
    return NextResponse.json({ vital: res.rows[0] });
  }

  if (d.action === "discharge") {
    if (session.role !== "doctor") {
      return NextResponse.json(
        { error: "Only doctors can discharge IPD patients" },
        { status: 403 }
      );
    }
    const res = await query(
      `UPDATE ipd_admissions
       SET status = 'discharged', discharged_at = NOW(), discharge_summary = $1
       WHERE id = $2
       RETURNING *`,
      [d.discharge_summary, d.admission_id]
    );
    await touchSync();
    return NextResponse.json({ admission: res.rows[0] });
  }

  const res = await query(
    `UPDATE ipd_admissions SET cage_number = $1 WHERE id = $2 RETURNING *`,
    [d.cage_number, d.admission_id]
  );
  await touchSync();
  return NextResponse.json({ admission: res.rows[0] });
}
