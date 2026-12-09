import { timingSafeEqual } from "node:crypto";
import { ensureReady } from "@/lib/bootstrap";
import { dispatchDueSchedules } from "@/lib/services/schedules";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // in produzione il segreto è obbligatorio
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

/** Vercel Cron (ogni 15 minuti) → esegue le schedulazioni scadute. */
export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Non autorizzato" }, { status: 401 });
  await ensureReady();
  const results = await dispatchDueSchedules(new Date());
  return Response.json({ ok: true, ran: results.length, results });
}
