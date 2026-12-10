import { apiActor, errorResponse, HttpError } from "@/lib/auth";
import { getAnalysis, requireClient, saveAnalysis } from "@/lib/dal";
import { computePerformance } from "@/lib/performance";
import { ensureAnalysis } from "@/lib/services/reports";
import { jsonBody, periodFrom } from "@/lib/api-helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Analisi salvata per il periodo (serve alla scheda cliente per vedere quando Claude ha finito di scriverla). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await apiActor();
    const { id } = await ctx.params;
    await requireClient(actor, id);
    const period = periodFrom(Object.fromEntries(new URL(req.url).searchParams));
    const a = await getAnalysis(actor, id, period.since, period.until);
    return Response.json({ ok: true, text: a?.text ?? null, source: a?.source ?? null, updatedAt: a?.updatedAt ? new Date(a.updatedAt).toISOString() : null });
  } catch (e) { return errorResponse(e); }
}

/** action=generate → (ri)genera con l'AI · action=save → salva il testo modificato a mano. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await apiActor();
    const { id } = await ctx.params;
    const client = await requireClient(actor, id);
    const body = await jsonBody<{ periodo?: string; da?: string; a?: string; action?: string; text?: string; style?: string }>(req);
    const period = periodFrom(body);
    if (body.action === "save") {
      const text = String(body.text ?? "").trim();
      if (!text) throw new HttpError(400, "Il testo dell'analisi è vuoto.");
      if (text.length > 6000) throw new HttpError(400, "Il testo è troppo lungo (massimo 6.000 caratteri).");
      await saveAnalysis(actor, id, period.since, period.until, text, "manual");
      return Response.json({ ok: true, text, source: "manual" });
    }
    if (body.action === "generate") {
      const data = await computePerformance(client, period);
      const r = await ensureAnalysis(actor, id, period, data, { regenerate: true, style: body.style === "discorsiva" ? "discorsiva" : "standard" });
      return Response.json({ ok: true, text: r.text, source: r.source, warning: r.warning });
    }
    throw new HttpError(400, "Azione non valida");
  } catch (e) { return errorResponse(e); }
}
