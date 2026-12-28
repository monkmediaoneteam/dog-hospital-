import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";
import { SESSION_COOKIE_NAME, signSession } from "@/lib/auth";
import type { SessionUser } from "@/lib/types";

const publicRegisterSchema = z.object({
  full_name: z.string().trim().min(2, "Owner name is required"),
  phone: z.string().trim().min(6, "Phone number is required"),
  email: z.string().trim().email("Valid email is required"),
  address: z.string().trim().min(4, "Address is required"),
  emergency_contact: z.string().trim().optional().default(""),
  password: z.string().min(6, "Password must be at least 6 characters"),
  membership_tier: z
    .enum(["Standard Care", "Gold Paw", "Platinum Shield"])
    .optional()
    .default("Standard Care"),
  pet_name: z.string().trim().min(1, "Dog name is required"),
  pet_breed: z.string().trim().min(1, "Breed is required"),
  pet_age_years: z.coerce.number().int().min(0).max(30).default(1),
  pet_age_months: z.coerce.number().int().min(0).max(11).default(0),
  pet_gender: z.enum(["Male", "Female"]),
  pet_weight_kg: z.coerce.number().min(0).max(150).optional().default(12),
  pet_allergies: z.string().trim().optional().default("None known"),
  problem_complaint: z.string().trim().optional().default(""),
  book_appointment: z.boolean().optional().default(true),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  appointment_time: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady(pool);
    const body = await req.json();
    const parsed = publicRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const dbClient = await pool.connect();

    try {
      await dbClient.query("BEGIN");

      const dup = await dbClient.query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1) UNION ALL SELECT id FROM clients WHERE LOWER(email) = LOWER($1)",
        [d.email]
      );
      if ((dup.rowCount ?? 0) > 0) {
        await dbClient.query("ROLLBACK");
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in instead." },
          { status: 409 }
        );
      }

      const passwordHash = await bcrypt.hash(d.password, 10);
      const userRes = await dbClient.query(
        `INSERT INTO users (email, password_hash, role, full_name)
         VALUES ($1, $2, 'client', $3) RETURNING id`,
        [d.email.toLowerCase(), passwordHash, d.full_name]
      );
      const userId = userRes.rows[0].id;

      const seqRes = await dbClient.query(
        `SELECT COALESCE(MAX(NULLIF(regexp_replace(client_code, '[^0-9]', '', 'g'), '')::int), 1000) + 1 AS next_num FROM clients`
      );
      const clientCode = `CL-${seqRes.rows[0]?.next_num || 1001}`;

      const clientRes = await dbClient.query(
        `INSERT INTO clients (user_id, client_code, full_name, phone, email, address, emergency_contact, registration_type, membership_tier, membership_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'online', $8, 'Active') RETURNING *`,
        [
          userId,
          clientCode,
          d.full_name,
          d.phone,
          d.email.toLowerCase(),
          d.address,
          d.emergency_contact,
          d.membership_tier,
        ]
      );
      const newClient = clientRes.rows[0];

      const petRes = await dbClient.query(
        `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, photo_url, medical_history, allergies, problem_complaint)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '', $9, $10) RETURNING *`,
        [
          newClient.id,
          d.pet_name,
          d.pet_breed,
          d.pet_age_years,
          d.pet_age_months,
          d.pet_gender,
          d.pet_weight_kg,
          "/api/files/dogs/bruno.svg",
          d.pet_allergies || "None known",
          d.problem_complaint || "New member wellness profile",
        ]
      );
      const newPet = petRes.rows[0];

      let aptCode: string | null = null;
      if (d.book_appointment && d.problem_complaint.trim().length >= 3) {
        // Create an initial scheduled appointment with Dr. Dhruv Desai (or first available doctor)
        const docRes = await dbClient.query(
          "SELECT id FROM doctors WHERE is_available = TRUE ORDER BY id ASC LIMIT 1"
        );
        const doctorId = docRes.rows[0]?.id ?? null;

        const aptSeqRes = await dbClient.query(
          `SELECT COALESCE(MAX(NULLIF(regexp_replace(appointment_code, '[^0-9]', '', 'g'), '')::int), 1000) + 1 AS next_num FROM appointments`
        );
        aptCode = `APT-${aptSeqRes.rows[0]?.next_num || 1001}`;
        const aptDate = d.appointment_date || new Date().toISOString().slice(0, 10);
        const aptTime = d.appointment_time || "10:30 AM";

        await dbClient.query(
          `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'scheduled', 'Online membership & patient registration', 'client')`,
          [
            aptCode,
            newClient.id,
            newPet.id,
            doctorId,
            aptDate,
            aptTime,
            d.problem_complaint,
          ]
        );
      }

      await dbClient.query("COMMIT");
      await touchSync();

      const sessionUser: SessionUser = {
        userId,
        email: d.email.toLowerCase(),
        role: "client",
        fullName: d.full_name,
        clientId: newClient.id,
        clientCode,
      };
      const token = await signSession(sessionUser);

      const response = NextResponse.json(
        {
          clientCode,
          membershipTier: d.membership_tier,
          appointmentCode: aptCode,
          user: sessionUser,
        },
        { status: 201 }
      );

      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      return response;
    } catch (err) {
      await dbClient.query("ROLLBACK");
      throw err;
    } finally {
      dbClient.release();
    }
  } catch (err) {
    console.error("Public registration error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration" },
      { status: 500 }
    );
  }
}
