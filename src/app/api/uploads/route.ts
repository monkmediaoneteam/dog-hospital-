import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { ensureDbReady } from "@/db/init";

const DOG_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const REPORT_EXTS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".txt",
  ".csv",
  ".doc",
  ".docx",
]);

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

export async function POST(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth([
    "client",
    "reception",
    "doctor",
  ]);
  if (errorResponse || !session)
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const kind = String(formData.get("kind") || "dog");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (kind === "report" && session.role !== "doctor") {
      return NextResponse.json(
        { error: "Only doctors can upload medical reports" },
        { status: 403 }
      );
    }

    const ext = path.extname(file.name).toLowerCase();
    const allowed = kind === "report" ? REPORT_EXTS : DOG_EXTS;
    if (!allowed.has(ext)) {
      return NextResponse.json(
        { error: `Unsupported file type "${ext}"` },
        { status: 400 }
      );
    }

    const maxBytes = kind === "report" ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File too large (max ${maxBytes / (1024 * 1024)}MB)` },
        { status: 400 }
      );
    }

    const folder = kind === "report" ? "reports" : "dogs";
    const safeBase = path
      .basename(file.name, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 40);
    const uniqueName = `${safeBase}-${crypto.randomBytes(4).toString("hex")}${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = MIME_MAP[ext] || file.type || "application/octet-stream";

    // Persist in PostgreSQL so serverless/multi-instance hosts (Forkrail) always serve it
    await query(
      `INSERT INTO stored_files (folder, filename, content_type, data_base64, file_size)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (folder, filename) DO UPDATE
       SET content_type = EXCLUDED.content_type,
           data_base64 = EXCLUDED.data_base64,
           file_size = EXCLUDED.file_size`,
      [folder, uniqueName, contentType, buffer.toString("base64"), file.size]
    );

    // Best-effort local disk copy for local dev
    try {
      const targetDir = path.join(process.cwd(), "storage", "uploads", folder);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, uniqueName), buffer);
    } catch {
      // Ignore on read-only serverless filesystems
    }

    return NextResponse.json({
      file_url: `/api/files/${folder}/${uniqueName}`,
      file_name: file.name,
      file_size: file.size,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
