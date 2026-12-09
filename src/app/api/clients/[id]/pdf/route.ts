import { apiActor, errorResponse } from "@/lib/auth";
import { requireClient } from "@/lib/dal";
import { buildReport } from "@/lib/services/reports";
import { periodFrom, queryParams } from "@/lib/api-helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Genera (e archivia nello storico) il PDF del periodo richiesto e lo scarica. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await apiActor();
    const { id } = await ctx.params;
    await requireClient(actor, id); // 404 se il cliente non è accessibile
    const { report, pdf } = await buildReport(actor, id, periodFrom(queryParams(req)), { trigger: "manual" });
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${report.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) { return errorResponse(e); }
}
