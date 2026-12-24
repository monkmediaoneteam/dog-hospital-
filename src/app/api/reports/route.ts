import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const createReportSchema = z.object({
  pet_id: z.coerce.number().int().positive(),
  appointment_id: z.coerce.number().int().positive().nullable().optional(),
  report_name: z.string().trim().min(2, "Report name is required"),
  report_type: z.string().trim().min(2, "Report type is required"),
  file_url: z.string().trim().min(1, "File upload is required"),
  file_name: z.string().trim().min(1),
  file_size: z.coerce.number().int().min(0).optional().default(0),
  doctor_remarks: z.string().trim().optional().default(""),
  is_visible_to_client: z.boolean().optional().default(true),
});

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const petIdParam = req.nextUrl.searchParams.get("petId");
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (session.role === "client") {
    params.push(session.clientId);
    conditions.push(`p.client_id = $${params.length}`);
    conditions.push(`r.is_visible_to_client = TRUE`);
  }

  if (petIdParam) {
    params.push(Number(petIdParam));
    conditions.push(`r.pet_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const remarksCol = session.role === "doctor" ? "r.doctor_remarks," : "";

  const res = await query(
    `SELECT r.id, r.pet_id, r.appointment_id, r.doctor_id,
            r.report_name, r.report_type, r.file_url, r.file_name, r.file_size,
            ${remarksCol} r.is_visible_to_client, r.uploaded_at,
            p.name AS pet_name,
            d.full_name AS doctor_name
     FROM medical_reports r
     JOIN pets p ON p.id = r.pet_id
     LEFT JOIN doctors d ON d.id = r.doctor_id
     ${whereClause}
     ORDER BY r.uploaded_at DESC`,
    params
  );

  return NextResponse.json({ reports: res.rows });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAuth(["doctor"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const res = await query(
    `INSERT INTO medical_reports (pet_id, appointment_id, doctor_id, report_name, report_type, file_url, file_name, file_size, doctor_remarks, is_visible_to_client)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      d.pet_id,
      d.appointment_id ?? null,
      session.doctorId,
      d.report_name,
      d.report_type,
      d.file_url,
      d.file_name,
      d.file_size,
      d.doctor_remarks,
      d.is_visible_to_client,
    ]
  );

  await touchSync();
  return NextResponse.json({ report: res.rows[0] }, { status: 201 });
}
