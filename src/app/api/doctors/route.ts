import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";

const createDoctorSchema = z.object({
  full_name: z.string().trim().min(2),
  specialization: z.string().trim().min(2),
  qualification: z.string().trim().min(2),
  phone: z.string().trim().min(6),
  email: z.string().trim().email(),
  consultation_fee: z.coerce.number().int().min(0).default(600),
  experience_years: z.coerce.number().int().min(0).default(3),
  is_available: z.boolean().optional().default(true),
  bio: z.string().trim().optional().default(""),
  password: z.string().min(6).optional().default("Doctor@123"),
});

export async function GET() {
  const { errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const res = await query(
    `SELECT d.*,
       (SELECT COUNT(*)::int FROM appointments a WHERE a.doctor_id = d.id AND a.appointment_date = CURRENT_DATE AND a.status != 'cancelled') AS today_appointments
     FROM doctors d
     ORDER BY d.id ASC`
  );
  return NextResponse.json({ doctors: res.rows });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAuth(["reception"]);
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = createDoctorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid doctor data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const dbClient = await pool.connect();
  try {
    await dbClient.query("BEGIN");
    const dup = await dbClient.query(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
      [d.email]
    );
    if ((dup.rowCount ?? 0) > 0) {
      await dbClient.query("ROLLBACK");
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 }
      );
    }

    const hash = await bcrypt.hash(d.password, 10);
    const userRes = await dbClient.query(
      `INSERT INTO users (email, password_hash, role, full_name)
       VALUES ($1, $2, 'doctor', $3) RETURNING id`,
      [d.email.toLowerCase(), hash, d.full_name]
    );

    const seqRes = await dbClient.query(
      `SELECT COALESCE(MAX(NULLIF(regexp_replace(doctor_code, '[^0-9]', '', 'g'), '')::int), 100) + 1 AS next_num FROM doctors`
    );
    const doctorCode = `DR-${seqRes.rows[0]?.next_num || 101}`;

    const docRes = await dbClient.query(
      `INSERT INTO doctors (user_id, doctor_code, full_name, specialization, qualification, phone, email, consultation_fee, experience_years, is_available, bio)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        userRes.rows[0].id,
        doctorCode,
        d.full_name,
        d.specialization,
        d.qualification,
        d.phone,
        d.email.toLowerCase(),
        d.consultation_fee,
        d.experience_years,
        d.is_available,
        d.bio,
      ]
    );

    await dbClient.query("COMMIT");
    await touchSync();
    return NextResponse.json({ doctor: docRes.rows[0] }, { status: 201 });
  } catch (err) {
    await dbClient.query("ROLLBACK");
    console.error("Create doctor error:", err);
    return NextResponse.json(
      { error: "Failed to add doctor" },
      { status: 500 }
    );
  } finally {
    dbClient.release();
  }
}
