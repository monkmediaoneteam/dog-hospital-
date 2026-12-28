import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const createPetSchema = z.object({
  client_id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Pet name is required"),
  breed: z.string().trim().min(1, "Breed is required"),
  age_years: z.coerce.number().int().min(0).max(30).default(0),
  age_months: z.coerce.number().int().min(0).max(11).default(0),
  gender: z.enum(["Male", "Female"]),
  weight_kg: z.coerce.number().min(0).max(150).optional().default(10),
  color: z.string().trim().optional().default(""),
  microchip_id: z.string().trim().optional().default(""),
  photo_url: z.string().trim().optional().default(""),
  medical_history: z.string().trim().optional().default(""),
  allergies: z.string().trim().optional().default("None known"),
});

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = req.nextUrl.searchParams.get("search")?.trim() || "";

  if (session.role === "client") {
    const res = await query(
      `SELECT p.*, c.full_name AS client_name, c.client_code, c.address AS client_address, c.phone AS client_phone
       FROM pets p
       JOIN clients c ON c.id = p.client_id
       WHERE p.client_id = $1
       ORDER BY p.id ASC`,
      [session.clientId]
    );
    return NextResponse.json({ pets: res.rows });
  }

  const params: unknown[] = [];
  let whereClause = "";
  if (search) {
    params.push(`%${search}%`);
    whereClause = `WHERE p.name ILIKE $1 OR p.breed ILIKE $1 OR c.full_name ILIKE $1 OR c.client_code ILIKE $1`;
  }

  const res = await query(
    `SELECT p.*, c.full_name AS client_name, c.client_code, c.address AS client_address, c.phone AS client_phone, c.registration_type
     FROM pets p
     JOIN clients c ON c.id = p.client_id
     ${whereClause}
     ORDER BY p.id DESC`,
    params
  );

  return NextResponse.json({ pets: res.rows });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAuth(["reception", "client"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createPetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pet data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const targetClientId = session.role === "client" ? session.clientId : d.client_id;
  if (!targetClientId) {
    return NextResponse.json({ error: "Client ID is required" }, { status: 400 });
  }

  // Prevent duplicate pet name under the same client
  const dupCheck = await query(
    "SELECT id FROM pets WHERE client_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1",
    [targetClientId, d.name]
  );
  if ((dupCheck.rowCount ?? 0) > 0) {
    return NextResponse.json(
      { error: `A pet named "${d.name}" is already registered on this account.` },
      { status: 409 }
    );
  }

  const res = await query(
    `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, color, microchip_id, photo_url, medical_history, allergies)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      targetClientId,
      d.name,
      d.breed,
      d.age_years,
      d.age_months,
      d.gender,
      d.weight_kg,
      d.color,
      d.microchip_id,
      d.photo_url || "/api/files/dogs/bruno.svg",
      d.medical_history,
      d.allergies,
    ]
  );

  await touchSync();
  return NextResponse.json({ pet: res.rows[0] }, { status: 201 });
}
