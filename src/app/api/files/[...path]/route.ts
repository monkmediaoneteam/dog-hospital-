import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { requireAuth } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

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

function defaultDogSvg(label: string): string {
  const clean = label.replace(/\.svg$/i, "");
  const name = clean.charAt(0).toUpperCase() + clean.slice(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
  <rect width="320" height="320" rx="36" fill="#fef3c7"/>
  <circle cx="160" cy="175" r="88" fill="#f59e0b"/>
  <ellipse cx="88" cy="165" rx="28" ry="58" transform="rotate(-14 88 165)" fill="#b45309"/>
  <ellipse cx="232" cy="165" rx="28" ry="58" transform="rotate(14 232 165)" fill="#b45309"/>
  <circle cx="160" cy="170" r="72" fill="#f59e0b"/>
  <ellipse cx="160" cy="196" rx="38" ry="28" fill="#fff7ed"/>
  <circle cx="132" cy="152" r="9" fill="#0f172a"/>
  <circle cx="188" cy="152" r="9" fill="#0f172a"/>
  <circle cx="135" cy="149" r="3" fill="#ffffff"/>
  <circle cx="191" cy="149" r="3" fill="#ffffff"/>
  <ellipse cx="160" cy="186" rx="14" ry="10" fill="#1e293b"/>
  <path d="M148 202 Q160 214 172 202" stroke="#1e293b" stroke-width="4" fill="none" stroke-linecap="round"/>
  <rect x="85" y="274" width="150" height="28" rx="14" fill="#0f172a" opacity="0.82"/>
  <text x="160" y="293" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#ffffff">${name}</text>
</svg>`;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth();
  if (errorResponse || !session)
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );

  const segments = (await context.params).path;
  if (!segments || segments.length !== 2) {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }

  const [folder, filename] = segments;
  if (folder !== "dogs" && folder !== "reports") {
    return NextResponse.json({ error: "Forbidden folder" }, { status: 403 });
  }

  const safeName = path.basename(filename);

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

  // 1. Check PostgreSQL stored_files first (works across serverless isolates)
  try {
    const dbFile = await query<{ content_type: string; data_base64: string }>(
      `SELECT content_type, data_base64
       FROM stored_files
       WHERE folder = $1 AND filename = $2
       LIMIT 1`,
      [folder, safeName]
    );
    if (dbFile.rows[0]) {
      const buf = Buffer.from(dbFile.rows[0].data_base64, "base64");
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": dbFile.rows[0].content_type,
          "Content-Disposition": `inline; filename="${safeName}"`,
          "Cache-Control": "private, max-age=300",
        },
      });
    }
  } catch {
    // Fall through to local disk
  }

  // 2. Fallback to local disk storage
  const baseDir = path.resolve(process.cwd(), "storage", "uploads", folder);
  const filePath = path.resolve(baseDir, safeName);

  if (filePath.startsWith(baseDir) && fs.existsSync(filePath)) {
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

  // 3. Fallback for seeded default dog SVG avatars on serverless
  if (folder === "dogs" && safeName.endsWith(".svg")) {
    return new NextResponse(defaultDogSvg(safeName), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "private, max-age=300",
      },
    });
  }

  return NextResponse.json({ error: "File not found" }, { status: 404 });
}
