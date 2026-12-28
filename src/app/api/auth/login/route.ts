import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool, query } from "@/lib/db";
import { ensureDbReady } from "@/db/init";
import { SESSION_COOKIE_NAME, signSession } from "@/lib/auth";
import type { SessionUser, UserRole } from "@/lib/types";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or Client ID is required"),
  password: z.string().min(1, "Password is required"),
  expectedRole: z.enum(["client", "reception", "doctor", "medical_store"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady(pool);
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { identifier, password, expectedRole } = parsed.data;
    const cleanId = identifier.trim();

    interface DbUserRow {
      id: number;
      email: string;
      password_hash: string;
      role: UserRole;
      full_name: string;
      is_active: boolean;
    }

    let userRow: DbUserRow | null = null;

    // Support login by Client Code (e.g. CL-1001) or Email
    if (/^cl-\d+/i.test(cleanId)) {
      const res = await query<DbUserRow>(
        `SELECT u.id, u.email, u.password_hash, u.role, u.full_name, u.is_active
         FROM clients c
         JOIN users u ON u.id = c.user_id
         WHERE UPPER(c.client_code) = UPPER($1)
         LIMIT 1`,
        [cleanId]
      );
      userRow = res.rows[0] ?? null;
    } else {
      const res = await query<DbUserRow>(
        `SELECT id, email, password_hash, role, full_name, is_active
         FROM users
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1`,
        [cleanId]
      );
      userRow = res.rows[0] ?? null;
    }

    if (!userRow || !userRow.is_active) {
      return NextResponse.json(
        { error: "Invalid Client ID / Email or password" },
        { status: 401 }
      );
    }

    if (expectedRole && userRow.role !== expectedRole) {
      return NextResponse.json(
        {
          error: `This account is registered as "${userRow.role}". Please switch to the ${userRow.role} tab.`,
        },
        { status: 403 }
      );
    }

    const validPassword = await bcrypt.compare(password, userRow.password_hash);
    if (!validPassword) {
      return NextResponse.json(
        { error: "Invalid Client ID / Email or password" },
        { status: 401 }
      );
    }

    const sessionUser: SessionUser = {
      userId: userRow.id,
      email: userRow.email,
      role: userRow.role,
      fullName: userRow.full_name,
    };

    if (userRow.role === "client") {
      const cRes = await query<{ id: number; client_code: string }>(
        "SELECT id, client_code FROM clients WHERE user_id = $1 LIMIT 1",
        [userRow.id]
      );
      if (cRes.rows[0]) {
        sessionUser.clientId = cRes.rows[0].id;
        sessionUser.clientCode = cRes.rows[0].client_code;
      }
    } else if (userRow.role === "doctor") {
      const dRes = await query<{ id: number; doctor_code: string }>(
        "SELECT id, doctor_code FROM doctors WHERE user_id = $1 LIMIT 1",
        [userRow.id]
      );
      if (dRes.rows[0]) {
        sessionUser.doctorId = dRes.rows[0].id;
        sessionUser.doctorCode = dRes.rows[0].doctor_code;
      }
    }

    const token = await signSession(sessionUser);
    const redirectPath =
      userRow.role === "medical_store" ? "/medical-store" : `/${userRow.role}`;
    const response = NextResponse.json({
      user: sessionUser,
      redirectTo: redirectPath,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in. Please try again." },
      { status: 500 }
    );
  }
}
