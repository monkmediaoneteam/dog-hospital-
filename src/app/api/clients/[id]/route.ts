import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { query, touchSync } from "@/lib/db";

const updateClientSchema = z.object({
  full_name: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(6).optional(),
  email: z.string().trim().email().optional(),
  address: z.string().trim().min(4).optional(),
  emergency_contact: z.string().trim().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAuth(["reception"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const clientId = Number(id);
  if (!Number.isInteger(clientId)) {
    return NextResponse.json({ error: "Invalid client ID" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = updateClientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const res = await query<{ user_id: number } & Record<string, unknown>>(
    `UPDATE clients
     SET full_name = COALESCE($1, full_name),
         phone = COALESCE($2, phone),
         email = COALESCE($3, email),
         address = COALESCE($4, address),
         emergency_contact = COALESCE($5, emergency_contact),
         updated_at = NOW()
     WHERE id = $6
     RETURNING *`,
    [
      d.full_name ?? null,
      d.phone ?? null,
      d.email ? d.email.toLowerCase() : null,
      d.address ?? null,
      d.emergency_contact ?? null,
      clientId,
    ]
  );

  if (!res.rows[0]) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  if (d.full_name || d.email) {
    await query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           email = COALESCE($2, email)
       WHERE id = $3`,
      [d.full_name ?? null, d.email ? d.email.toLowerCase() : null, res.rows[0].user_id]
    );
  }

  await touchSync();
  return NextResponse.json({ client: res.rows[0] });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAuth(["reception"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const clientId = Number(id);
  if (!Number.isInteger(clientId)) {
    return NextResponse.json({ error: "Invalid client ID" }, { status: 400 });
  }

  const res = await query<{ user_id: number }>(
    "DELETE FROM clients WHERE id = $1 RETURNING user_id",
    [clientId]
  );
  if (!res.rows[0]) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  if (res.rows[0].user_id) {
    await query("DELETE FROM users WHERE id = $1", [res.rows[0].user_id]);
  }

  await touchSync();
  return NextResponse.json({ deleted: true, id: clientId });
}
