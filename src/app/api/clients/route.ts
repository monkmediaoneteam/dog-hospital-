import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";

const createClientSchema = z.object({
  full_name: z.string().trim().min(2, "Client name is required"),
  phone: z.string().trim().min(6, "Phone number is required"),
  email: z.string().trim().email("Valid email is required"),
  address: z.string().trim().min(4, "Address is required"),
  emergency_contact: z.string().trim().optional().default(""),
  registration_type: z.enum(["online", "walk_in"]).optional().default("walk_in"),
  password: z.string().min(6).optional().default("Client@123"),
  pet: z
    .object({
      name: z.string().trim().min(1),
      breed: z.string().trim().min(1),
      age_years: z.coerce.number().int().min(0).max(30).default(1),
      age_months: z.coerce.number().int().min(0).max(11).default(0),
      gender: z.enum(["Male", "Female"]),
      weight_kg: z.coerce.number().min(0).max(150).optional().default(10),
      color: z.string().trim().optional().default(""),
      photo_url: z.string().trim().optional().default(""),
      medical_history: z.string().trim().optional().default(""),
      allergies: z.string().trim().optional().default("None known"),
      problem_complaint: z.string().trim().optional().default(""),
    })
    .optional(),
});

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = req.nextUrl.searchParams.get("search")?.trim() || "";

  if (session.role === "client") {
    const clientRes = await query(
      "SELECT * FROM clients WHERE id = $1",
      [session.clientId]
    );
    const petsRes = await query(
      "SELECT * FROM pets WHERE client_id = $1 ORDER BY id ASC",
      [session.clientId]
    );
    return NextResponse.json({
      clients: clientRes.rows.map((c) => ({ ...c, pets: petsRes.rows })),
    });
  }

  const params: unknown[] = [];
  let whereClause = "";
  if (search) {
    params.push(`%${search}%`);
    whereClause = `WHERE c.full_name ILIKE $1 OR c.client_code ILIKE $1 OR c.phone ILIKE $1 OR c.email ILIKE $1 OR EXISTS (
      SELECT 1 FROM pets p2 WHERE p2.client_id = c.id AND (p2.name ILIKE $1 OR p2.breed ILIKE $1)
    )`;
  }

  const clientsRes = await query<{ id: number } & Record<string, unknown>>(
    `SELECT c.* FROM clients c ${whereClause} ORDER BY c.id DESC`,
    params
  );

  const clientIds = clientsRes.rows.map((c) => c.id);
  let petsByClient: Record<number, Record<string, unknown>[]> = {};

  if (clientIds.length > 0) {
    const petsRes = await query<{ client_id: number } & Record<string, unknown>>(
      `SELECT * FROM pets WHERE client_id = ANY($1::int[]) ORDER BY id ASC`,
      [clientIds]
    );
    for (const pet of petsRes.rows) {
      if (!petsByClient[pet.client_id]) petsByClient[pet.client_id] = [];
      petsByClient[pet.client_id].push(pet);
    }
  }

  const clients = clientsRes.rows.map((c) => ({
    ...c,
    pets: petsByClient[c.id] ?? [],
  }));

  return NextResponse.json({ clients });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAuth(["reception"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid client data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const dbClient = await pool.connect();

    try {
      await dbClient.query("BEGIN");

      const dup = await dbClient.query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
        [data.email]
      );
      if ((dup.rowCount ?? 0) > 0) {
        await dbClient.query("ROLLBACK");
        return NextResponse.json(
          { error: "A user with this email already exists" },
          { status: 409 }
        );
      }

      const passwordHash = await bcrypt.hash(data.password, 10);
      const userRes = await dbClient.query(
        `INSERT INTO users (email, password_hash, role, full_name)
         VALUES ($1, $2, 'client', $3) RETURNING id`,
        [data.email.toLowerCase(), passwordHash, data.full_name]
      );
      const userId = userRes.rows[0].id;

      // Generate unique sequential Client ID like CL-1004
      const seqRes = await dbClient.query(
        `SELECT COALESCE(MAX(NULLIF(regexp_replace(client_code, '[^0-9]', '', 'g'), '')::int), 1000) + 1 AS next_num FROM clients`
      );
      const nextNum = seqRes.rows[0]?.next_num || 1001;
      const clientCode = `CL-${nextNum}`;

      const clientRes = await dbClient.query(
        `INSERT INTO clients (user_id, client_code, full_name, phone, email, address, emergency_contact, registration_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [
          userId,
          clientCode,
          data.full_name,
          data.phone,
          data.email.toLowerCase(),
          data.address,
          data.emergency_contact,
          data.registration_type,
        ]
      );
      const newClient = clientRes.rows[0];
      const pets = [];

      if (data.pet) {
        const petRes = await dbClient.query(
          `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, color, photo_url, medical_history, allergies, problem_complaint)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
          [
            newClient.id,
            data.pet.name,
            data.pet.breed,
            data.pet.age_years,
            data.pet.age_months,
            data.pet.gender,
            data.pet.weight_kg,
            data.pet.color,
            data.pet.photo_url || "/api/files/dogs/bruno.svg",
            data.pet.medical_history,
            data.pet.allergies,
            data.pet.problem_complaint || "",
          ]
        );
        pets.push(petRes.rows[0]);
      }

      await dbClient.query("COMMIT");
      await touchSync();

      return NextResponse.json(
        { client: { ...newClient, pets } },
        { status: 201 }
      );
    } catch (err) {
      await dbClient.query("ROLLBACK");
      throw err;
    } finally {
      dbClient.release();
    }
  } catch (err) {
    console.error("Create client error:", err);
    return NextResponse.json(
      { error: "Failed to register client" },
      { status: 500 }
    );
  }
}
