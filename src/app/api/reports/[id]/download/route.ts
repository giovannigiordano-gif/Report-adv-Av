import { apiActor, errorResponse, HttpError } from "@/lib/auth";
import { getReport } from "@/lib/dal";
import { loadPdf } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await apiActor();
    const { id } = await ctx.params;
    const report = await getReport(actor, id); // filtrato per coach
    if (!report) throw new HttpError(404, "Report non trovato");
    const pdf = await loadPdf(report);
    if (!pdf) throw new HttpError(404, "File PDF non disponibile");
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${report.filename}"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) { return errorResponse(e); }
}
