import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { SessionUser, UserRole } from "./types";

const COOKIE_NAME = "pawcare_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "pawcare-vet-hospital-super-secret-jwt-key-2026-change-in-prod";
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionUser): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: Number(payload.userId),
      email: String(payload.email),
      role: payload.role as UserRole,
      fullName: String(payload.fullName),
      clientId: payload.clientId ? Number(payload.clientId) : undefined,
      clientCode: payload.clientCode ? String(payload.clientCode) : undefined,
      doctorId: payload.doctorId ? Number(payload.doctorId) : undefined,
      doctorCode: payload.doctorCode ? String(payload.doctorCode) : undefined,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySession(token);
}

export async function requireAuth(allowedRoles?: UserRole[]): Promise<{
  session: SessionUser | null;
  errorResponse: NextResponse | null;
}> {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      ),
    };
  }
  return { session, errorResponse: null };
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
