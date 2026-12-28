import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { ensureDbReady } from "@/db/init";
import {
  receptionAlertEmitter,
  type ReceptionAlertEvent,
} from "@/lib/alertBus";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureDbReady(pool);
  const { session, errorResponse } = await requireAuth(["reception"]);
  if (errorResponse || !session) {
    return (
      errorResponse ??
      NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // stream closed
        }
      };

      // Send any currently active alert immediately on connect
      try {
        const res = await query(
          `SELECT id, doctor_id, doctor_name, message, status, created_at
           FROM reception_alerts
           WHERE status = 'active'
           ORDER BY created_at DESC
           LIMIT 1`
        );
        if (res.rows[0]) {
          send({ type: "alert", alert: res.rows[0] });
        }
      } catch {
        // ignore initial query error
      }

      const onEvent = (evt: ReceptionAlertEvent) => {
        send(evt);
      };

      receptionAlertEmitter.on("event", onEvent);

      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          clearInterval(keepAlive);
        }
      }, 20000);

      req.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        receptionAlertEmitter.off("event", onEvent);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
