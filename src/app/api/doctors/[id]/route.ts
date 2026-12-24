import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const updateDoctorSchema = z.object({
  full_name: z.string().trim().min(2).optional(),
  specialization: z.string().trim().min(2).optional(),
  qualification: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(6).optional(),
  consultation_fee: z.coerce.number().int().min(0).optional(),
  experience_years: z.coerce.number().int().min(0).optional(),
  is_available: z.boolean().optional(),
  bio: z.string().trim().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAuth(["reception", "doctor"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const doctorId = Number(id);
  if (!Number.isInteger(doctorId)) {
    return NextResponse.json({ error: "Invalid doctor ID" }, { status: 400 });
  }

  if (session.role === "doctor" && session.doctorId !== doctorId) {
    return NextResponse.json(
      { error: "Doctors can only update their own profile" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = updateDoctorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid doctor update" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const res = await query<{ user_id: number } & Record<string, unknown>>(
    `UPDATE doctors
     SET full_name = COALESCE($1, full_name),
         specialization = COALESCE($2, specialization),
         qualification = COALESCE($3, qualification),
         phone = COALESCE($4, phone),
         consultation_fee = COALESCE($5, consultation_fee),
         experience_years = COALESCE($6, experience_years),
         is_available = COALESCE($7, is_available),
         bio = COALESCE($8, bio),
         updated_at = NOW()
     WHERE id = $9
     RETURNING *`,
    [
      d.full_name ?? null,
      d.specialization ?? null,
      d.qualification ?? null,
      d.phone ?? null,
      d.consultation_fee ?? null,
      d.experience_years ?? null,
      d.is_available ?? null,
      d.bio ?? null,
      doctorId,
    ]
  );

  if (!res.rows[0]) {
    return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
  }

  if (d.full_name) {
    await query("UPDATE users SET full_name = $1 WHERE id = $2", [
      d.full_name,
      res.rows[0].user_id,
    ]);
  }

  await touchSync();
  return NextResponse.json({ doctor: res.rows[0] });
}
