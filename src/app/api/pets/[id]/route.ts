import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const updatePetSchema = z.object({
  name: z.string().trim().min(1).optional(),
  breed: z.string().trim().min(1).optional(),
  age_years: z.coerce.number().int().min(0).max(30).optional(),
  age_months: z.coerce.number().int().min(0).max(11).optional(),
  gender: z.enum(["Male", "Female"]).optional(),
  weight_kg: z.coerce.number().min(0).max(150).optional(),
  color: z.string().trim().optional(),
  microchip_id: z.string().trim().optional(),
  photo_url: z.string().trim().optional(),
  medical_history: z.string().trim().optional(),
  allergies: z.string().trim().optional(),
  problem_complaint: z.string().trim().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAuth(["reception", "doctor", "client"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const petId = Number(id);
  if (!Number.isInteger(petId)) {
    return NextResponse.json({ error: "Invalid pet ID" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = updatePetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pet update" },
      { status: 400 }
    );
  }

  const d = parsed.data;

  // Clients can update their own pet's basic details, photo_url, and active/non-active status
  if (session.role === "client") {
    const res = await query(
      `UPDATE pets
       SET name = COALESCE($1, name),
           breed = COALESCE($2, breed),
           age_years = COALESCE($3, age_years),
           age_months = COALESCE($4, age_months),
           gender = COALESCE($5, gender),
           weight_kg = COALESCE($6, weight_kg),
           allergies = COALESCE($7, allergies),
           photo_url = COALESCE($8, photo_url),
           is_active = COALESCE($9, is_active),
           updated_at = NOW()
       WHERE id = $10 AND client_id = $11
       RETURNING *`,
      [
        d.name ?? null,
        d.breed ?? null,
        d.age_years ?? null,
        d.age_months ?? null,
        d.gender ?? null,
        d.weight_kg ?? null,
        d.allergies ?? null,
        d.photo_url ?? null,
        d.is_active ?? null,
        petId,
        session.clientId,
      ]
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: "Pet not found" }, { status: 404 });
    }
    await touchSync();
    return NextResponse.json({ pet: res.rows[0] });
  }

  // Doctors only update medical_history & allergies; Receptionists can update all pet profile fields
  if (session.role === "doctor") {
    const res = await query(
      `UPDATE pets
       SET medical_history = COALESCE($1, medical_history),
           allergies = COALESCE($2, allergies),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [d.medical_history ?? null, d.allergies ?? null, petId]
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: "Pet not found" }, { status: 404 });
    }
    await touchSync();
    return NextResponse.json({ pet: res.rows[0] });
  }

  // Check if pet belongs to an online client who already entered a complaint
  if (d.problem_complaint !== undefined && session.role === "reception") {
    const existing = await query<{
      registration_type: string;
      problem_complaint: string;
    }>(
      `SELECT c.registration_type, p.problem_complaint
       FROM pets p JOIN clients c ON c.id = p.client_id
       WHERE p.id = $1`,
      [petId]
    );
    const row = existing.rows[0];
    if (
      row &&
      row.registration_type === "online" &&
      row.problem_complaint.trim().length > 0 &&
      d.problem_complaint !== row.problem_complaint
    ) {
      return NextResponse.json(
        {
          error:
            "This pet's complaint was already entered online by the client and is synced automatically.",
        },
        { status: 403 }
      );
    }
  }

  const res = await query(
    `UPDATE pets
     SET name = COALESCE($1, name),
         breed = COALESCE($2, breed),
         age_years = COALESCE($3, age_years),
         age_months = COALESCE($4, age_months),
         gender = COALESCE($5, gender),
         weight_kg = COALESCE($6, weight_kg),
         color = COALESCE($7, color),
         microchip_id = COALESCE($8, microchip_id),
         photo_url = COALESCE($9, photo_url),
         medical_history = COALESCE($10, medical_history),
         allergies = COALESCE($11, allergies),
         problem_complaint = COALESCE($12, problem_complaint),
         is_active = COALESCE($13, is_active),
         updated_at = NOW()
     WHERE id = $14
     RETURNING *`,
    [
      d.name ?? null,
      d.breed ?? null,
      d.age_years ?? null,
      d.age_months ?? null,
      d.gender ?? null,
      d.weight_kg ?? null,
      d.color ?? null,
      d.microchip_id ?? null,
      d.photo_url ?? null,
      d.medical_history ?? null,
      d.allergies ?? null,
      d.problem_complaint ?? null,
      d.is_active ?? null,
      petId,
    ]
  );

  // Sync updated walk-in complaint to active scheduled/checked-in appointments
  if (d.problem_complaint) {
    await query(
      `UPDATE appointments
       SET reason = $1, updated_at = NOW()
       WHERE pet_id = $2 AND status IN ('scheduled', 'checked_in')`,
      [d.problem_complaint, petId]
    );
  }

  if (!res.rows[0]) {
    return NextResponse.json({ error: "Pet not found" }, { status: 404 });
  }

  await touchSync();
  return NextResponse.json({ pet: res.rows[0] });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // Only Reception can delete pet records
  const { session, errorResponse } = await requireAuth(["reception"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const { id } = await context.params;
  const petId = Number(id);
  if (!Number.isInteger(petId)) {
    return NextResponse.json({ error: "Invalid pet ID" }, { status: 400 });
  }

  const res = await query("DELETE FROM pets WHERE id = $1 RETURNING id", [
    petId,
  ]);

  if (!res.rows[0]) {
    return NextResponse.json({ error: "Pet not found" }, { status: 404 });
  }

  await touchSync();
  return NextResponse.json({ deleted: true, id: petId });
}
