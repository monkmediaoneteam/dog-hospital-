import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const createAppointmentSchema = z.object({
  client_id: z.coerce.number().int().positive().optional(),
  pet_id: z.coerce.number().int().positive(),
  doctor_id: z.coerce.number().int().positive().nullable().optional(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid YYYY-MM-DD date required"),
  appointment_time: z.string().trim().min(2, "Time slot is required"),
  reason: z.string().trim().min(3, "Visit reason is required"),
  priority: z.enum(["normal", "emergency"]).optional().default("normal"),
  reception_notes: z.string().trim().optional().default(""),
});

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const filter = req.nextUrl.searchParams.get("filter") || "all";
  const status = req.nextUrl.searchParams.get("status") || "";
  const doctorIdParam = req.nextUrl.searchParams.get("doctorId") || "";
  const search = req.nextUrl.searchParams.get("search")?.trim() || "";
  const scope = req.nextUrl.searchParams.get("scope") || "assigned";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (session.role === "client") {
    params.push(session.clientId);
    conditions.push(`a.client_id = $${params.length}`);
  } else if (session.role === "doctor" && scope !== "all") {
    params.push(session.doctorId);
    conditions.push(`a.doctor_id = $${params.length}`);
  }

  if (filter === "today") {
    conditions.push(`a.appointment_date = CURRENT_DATE`);
  } else if (filter === "upcoming") {
    conditions.push(
      `a.appointment_date >= CURRENT_DATE AND a.status IN ('scheduled', 'checked_in', 'in_progress')`
    );
  } else if (filter === "completed") {
    conditions.push(`a.status = 'completed'`);
  } else if (filter === "cancelled") {
    conditions.push(`a.status = 'cancelled'`);
  }

  if (status) {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }

  if (doctorIdParam) {
    params.push(Number(doctorIdParam));
    conditions.push(`a.doctor_id = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(a.appointment_code ILIKE $${params.length} OR c.full_name ILIKE $${params.length} OR c.client_code ILIKE $${params.length} OR p.name ILIKE $${params.length} OR p.breed ILIKE $${params.length} OR a.reason ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const selectReceptionNotes =
    session.role === "client" ? "" : "a.reception_notes,";

  const res = await query(
    `SELECT a.id, a.appointment_code, a.client_id, a.pet_id, a.doctor_id,
            TO_CHAR(a.appointment_date, 'YYYY-MM-DD') AS appointment_date,
            a.appointment_time, a.reason, a.priority, a.status, ${selectReceptionNotes}
            a.created_by_role, a.created_at,
            c.full_name AS client_name, c.client_code, c.phone AS client_phone, c.address AS client_address,
            c.registration_type AS client_registration_type,
            p.name AS pet_name, p.breed AS pet_breed, p.photo_url AS pet_photo,
            p.age_years AS pet_age_years, p.age_months AS pet_age_months,
            p.gender AS pet_gender, p.medical_history AS pet_medical_history, p.allergies AS pet_allergies,
            p.problem_complaint AS pet_problem_complaint,
            d.full_name AS doctor_name, d.specialization AS doctor_specialization
     FROM appointments a
     JOIN clients c ON c.id = a.client_id
     JOIN pets p ON p.id = a.pet_id
     LEFT JOIN doctors d ON d.id = a.doctor_id
     ${whereClause}
     ORDER BY CASE WHEN a.priority = 'emergency' AND a.status IN ('scheduled', 'checked_in', 'in_progress') THEN 0 ELSE 1 END, a.appointment_date DESC, a.id DESC`,
    params
  );

  return NextResponse.json({ appointments: res.rows });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAuth(["client", "reception"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid appointment data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const targetClientId =
    session.role === "client" ? session.clientId : d.client_id;

  if (!targetClientId) {
    return NextResponse.json(
      { error: "Client ID is required" },
      { status: 400 }
    );
  }

  // Verify pet belongs to client and is Active
  const petCheck = await query<{ id: number; name: string; is_active: boolean }>(
    "SELECT id, name, COALESCE(is_active, TRUE) AS is_active FROM pets WHERE id = $1 AND client_id = $2",
    [d.pet_id, targetClientId]
  );
  if ((petCheck.rowCount ?? 0) === 0) {
    return NextResponse.json(
      { error: "Selected pet does not belong to this client" },
      { status: 400 }
    );
  }
  if (!petCheck.rows[0].is_active) {
    return NextResponse.json(
      {
        error: `${petCheck.rows[0].name} is marked Non-Active. Please activate the dog profile first before booking an appointment.`,
      },
      { status: 400 }
    );
  }

  // If client didn't choose a doctor, default to Dr. Dhruv Desai (first available) or null
  let doctorId = d.doctor_id ?? null;
  if (session.role === "client" && !doctorId) {
    const docRes = await query<{ id: number }>(
      "SELECT id FROM doctors WHERE is_available = TRUE ORDER BY id ASC LIMIT 1"
    );
    doctorId = docRes.rows[0]?.id ?? null;
  }

  const seqRes = await query<{ next_num: number }>(
    `SELECT COALESCE(MAX(NULLIF(regexp_replace(appointment_code, '[^0-9]', '', 'g'), '')::int), 1000) + 1 AS next_num FROM appointments`
  );
  const appointmentCode = `APT-${seqRes.rows[0]?.next_num || 1001}`;

  const res = await query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, priority, status, reception_notes, created_by_role)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'scheduled', $9, $10)
     RETURNING *, TO_CHAR(appointment_date, 'YYYY-MM-DD') AS appointment_date`,
    [
      appointmentCode,
      targetClientId,
      d.pet_id,
      doctorId,
      d.appointment_date,
      d.appointment_time,
      d.reason,
      d.priority,
      session.role === "reception" ? d.reception_notes : "",
      session.role,
    ]
  );

  // Keep shared pet problem_complaint synced with online/new booking complaint
  await query(
    `UPDATE pets SET problem_complaint = $1, updated_at = NOW() WHERE id = $2`,
    [d.reason, d.pet_id]
  );

  await touchSync();
  return NextResponse.json({ appointment: res.rows[0] }, { status: 201 });
}
