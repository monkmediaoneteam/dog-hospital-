import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth";

const DOG_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const REPORT_EXTS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".txt", ".csv", ".doc", ".docx"]);

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAuth(["reception", "doctor", "client"]);
  if (errorResponse || !session) return errorResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
    const targetDir = path.join(process.cwd(), "storage", "uploads", folder);
    fs.mkdirSync(targetDir, { recursive: true });

    const safeBase = path
      .basename(file.name, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 40);
    const uniqueName = `${safeBase}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const fullPath = path.join(targetDir, uniqueName);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(fullPath, buffer);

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
