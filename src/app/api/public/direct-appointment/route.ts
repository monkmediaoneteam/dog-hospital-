import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

const directAppointmentSchema = z.object({
  full_name: z.string().trim().min(2, "Owner full name is required"),
  phone: z.string().trim().min(7, "Valid phone number is required"),
  address: z.string().trim().min(3, "Home address is required"),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  pet_name: z.string().trim().min(1, "Dog name is required"),
  pet_breed: z.string().trim().min(1, "Breed is required"),
  pet_gender: z.enum(["Male", "Female"]),
  pet_age_years: z.coerce.number().int().min(0).max(30).default(1),
  pet_weight_kg: z.coerce.number().min(0).max(150).optional().default(12),
  pet_allergies: z.string().trim().optional().default("None known"),
  reason: z.string().trim().min(3, "Please describe the reason or symptoms"),
  appointment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid YYYY-MM-DD date required"),
  appointment_time: z.string().trim().min(2, "Time slot is required"),
  priority: z.enum(["normal", "emergency"]).optional().default("normal"),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady(pool);
    const body = await req.json();
    const parsed = directAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid appointment data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const digits = d.phone.replace(/\D/g, "");
    const last10 = digits.length >= 10 ? digits.slice(-10) : digits;

    const dbClient = await pool.connect();

    try {
      await dbClient.query("BEGIN");

      // Extra Smart Check: Match existing client by last 10 digits of phone number
      const existingClientRes = await dbClient.query<{
        id: number;
        client_code: string;
        full_name: string;
      }>(
        `SELECT id, client_code, full_name
         FROM clients
         WHERE RIGHT(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = $1
         LIMIT 1`,
        [last10]
      );

      let clientId: number;
      let clientCode: string;
      let isExistingClient = false;

      if (existingClientRes.rows[0]) {
        clientId = existingClientRes.rows[0].id;
        clientCode = existingClientRes.rows[0].client_code;
        isExistingClient = true;

        // Tag as manually booked so Reception & Doctor see the "Manually" badge
        await dbClient.query(
          `UPDATE clients SET registration_type = 'manually', updated_at = NOW() WHERE id = $1`,
          [clientId]
        );
      } else {
        const seqRes = await dbClient.query(
          `SELECT COALESCE(MAX(NULLIF(regexp_replace(client_code, '[^0-9]', '', 'g'), '')::int), 1000) + 1 AS next_num FROM clients`
        );
        clientCode = `CL-${seqRes.rows[0]?.next_num || 1001}`;

        const internalEmail =
          d.email && d.email.length > 0
            ? d.email.toLowerCase()
            : `manual-${clientCode.toLowerCase()}-${crypto.randomBytes(2).toString("hex")}@direct.pawcare.vet`;

        // Check if email exists in users; if so, append unique suffix for internal user record
        const emailCheck = await dbClient.query(
          "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
          [internalEmail]
        );
        const safeUserEmail =
          (emailCheck.rowCount ?? 0) > 0
            ? `manual-${clientCode.toLowerCase()}-${crypto.randomBytes(3).toString("hex")}@direct.pawcare.vet`
            : internalEmail;

        const randomHash = await bcrypt.hash(
          crypto.randomBytes(16).toString("hex"),
          10
        );
        const userRes = await dbClient.query(
          `INSERT INTO users (email, password_hash, role, full_name, is_active)
           VALUES ($1, $2, 'client', $3, FALSE) RETURNING id`,
          [safeUserEmail, randomHash, d.full_name]
        );

        const clientRes = await dbClient.query(
          `INSERT INTO clients (user_id, client_code, full_name, phone, email, address, emergency_contact, registration_type, membership_tier)
           VALUES ($1, $2, $3, $4, $5, $6, '', 'manually', 'Standard Care')
           RETURNING id`,
          [
            userRes.rows[0].id,
            clientCode,
            d.full_name,
            d.phone,
            safeUserEmail,
            d.address,
          ]
        );
        clientId = clientRes.rows[0].id;
      }

      // Reuse pet if same client + same pet name, else create new pet
      const existingPetRes = await dbClient.query<{ id: number }>(
        `SELECT id FROM pets WHERE client_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1`,
        [clientId, d.pet_name]
      );

      let petId: number;
      if (existingPetRes.rows[0]) {
        petId = existingPetRes.rows[0].id;
        await dbClient.query(
          `UPDATE pets SET problem_complaint = $1, updated_at = NOW() WHERE id = $2`,
          [d.reason, petId]
        );
      } else {
        const petRes = await dbClient.query(
          `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, photo_url, medical_history, allergies, problem_complaint)
           VALUES ($1, $2, $3, $4, 0, $5, $6, '/api/files/dogs/bruno.svg', '', $7, $8)
           RETURNING id`,
          [
            clientId,
            d.pet_name,
            d.pet_breed,
            d.pet_age_years,
            d.pet_gender,
            d.pet_weight_kg,
            d.pet_allergies,
            d.reason,
          ]
        );
        petId = petRes.rows[0].id;
      }

      // Assign to Dr. Dhruv Desai (first available doctor)
      const docRes = await dbClient.query<{ id: number; full_name: string }>(
        `SELECT id, full_name FROM doctors WHERE is_available = TRUE ORDER BY id ASC LIMIT 1`
      );
      const doctorId = docRes.rows[0]?.id ?? null;
      const doctorName = docRes.rows[0]?.full_name ?? "Dr. Dhruv Desai";

      const aptSeqRes = await dbClient.query(
        `SELECT COALESCE(MAX(NULLIF(regexp_replace(appointment_code, '[^0-9]', '', 'g'), '')::int), 1000) + 1 AS next_num FROM appointments`
      );
      const appointmentCode = `APT-${aptSeqRes.rows[0]?.next_num || 1001}`;

      const isEmergency = d.priority === "emergency";
      const receptionNote = isEmergency
        ? "🚨 Emergency Visit via Website (Priority Triage)"
        : "Direct Appointment via QR Code (Manually)";

      await dbClient.query(
        `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, priority, status, reception_notes, created_by_role)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'scheduled', $9, 'manually')`,
        [
          appointmentCode,
          clientId,
          petId,
          doctorId,
          d.appointment_date,
          d.appointment_time,
          d.reason,
          d.priority,
          receptionNote,
        ]
      );

      await dbClient.query("COMMIT");
      await touchSync();

      return NextResponse.json(
        {
          appointmentCode,
          clientCode,
          isExistingClient,
          petName: d.pet_name,
          doctorName,
          appointmentDate: d.appointment_date,
          appointmentTime: d.appointment_time,
          priority: d.priority,
        },
        { status: 201 }
      );
    } catch (err) {
      await dbClient.query("ROLLBACK");
      throw err;
    } finally {
      dbClient.release();
    }
  } catch (err) {
    console.error("Direct appointment error:", err);
    return NextResponse.json(
      { error: "Unable to book direct appointment. Please try again." },
      { status: 500 }
    );
  }
}
