import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";

const MIME_MAP: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const segments = (await context.params).path;
  if (!segments || segments.length !== 2) {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }

  const [folder, filename] = segments;
  if (folder !== "dogs" && folder !== "reports") {
    return NextResponse.json({ error: "Forbidden folder" }, { status: 403 });
  }

  const safeName = path.basename(filename);
  const baseDir = path.resolve(process.cwd(), "storage", "uploads", folder);
  const filePath = path.resolve(baseDir, safeName);

  if (!filePath.startsWith(baseDir) || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  // If client accesses a medical report, verify they own the pet & report is client-visible
  if (folder === "reports" && session.role === "client") {
    const fileUrl = `/api/files/reports/${safeName}`;
    const check = await query(
      `SELECT r.id FROM medical_reports r
       JOIN pets p ON p.id = r.pet_id
       WHERE r.file_url = $1 AND p.client_id = $2 AND r.is_visible_to_client = TRUE
       LIMIT 1`,
      [fileUrl, session.clientId]
    );
    if ((check.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType = MIME_MAP[ext] || "application/octet-stream";
  const data = fs.readFileSync(filePath);

  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
