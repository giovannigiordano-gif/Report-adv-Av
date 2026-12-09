import { apiActor, errorResponse, HttpError } from "@/lib/auth";
import { requireClient, saveAnalysis } from "@/lib/dal";
import { computePerformance } from "@/lib/performance";
import { ensureAnalysis } from "@/lib/services/reports";
import { jsonBody, periodFrom } from "@/lib/api-helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** action=generate → (ri)genera con l'AI · action=save → salva il testo modificato a mano. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await apiActor();
    const { id } = await ctx.params;
    const client = await requireClient(actor, id);
    const body = await jsonBody<{ periodo?: string; da?: string; a?: string; action?: string; text?: string }>(req);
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
      const r = await ensureAnalysis(actor, id, period, data, { regenerate: true });
      return Response.json({ ok: true, text: r.text, source: r.source, warning: r.warning });
    }
    throw new HttpError(400, "Azione non valida");
  } catch (e) { return errorResponse(e); }
}
