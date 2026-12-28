import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { pool, query, touchSync } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

const staffSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["reception", "medical_store"]),
});

export async function GET() {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const res = await query(
    `SELECT id, full_name, email, role, is_active, created_at
     FROM users
     WHERE role IN ('reception', 'medical_store')
     ORDER BY id DESC`
  );

  return NextResponse.json({ staff: res.rows });
}

export async function POST(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["doctor"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  try {
    const body = await req.json();
    const parsed = staffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff details" },
        { status: 400 }
      );
    }

    const { full_name, email, password, role } = parsed.data;
    const dup = await query(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email]
    );
    if ((dup.rowCount ?? 0) > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const res = await query(
      `INSERT INTO users (email, password_hash, role, full_name, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, full_name, email, role, is_active, created_at`,
      [email.toLowerCase(), passwordHash, role, full_name]
    );

    await touchSync();
    return NextResponse.json({ account: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error("Staff signup error:", err);
    return NextResponse.json(
      { error: "Could not create staff account" },
      { status: 500 }
    );
  }
}
