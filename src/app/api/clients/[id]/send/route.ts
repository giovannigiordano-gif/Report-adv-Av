import { apiActor, errorResponse } from "@/lib/auth";
import { requireClient } from "@/lib/dal";
import { generateAndSend } from "@/lib/services/reports";
import { jsonBody, periodFrom } from "@/lib/api-helpers";
import { isEmail } from "@/lib/email";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await apiActor();
    const { id } = await ctx.params;
    await requireClient(actor, id);
    const body = await jsonBody<{ periodo?: string; da?: string; a?: string; to?: string[]; ccCoach?: boolean }>(req);
    const to = (body.to ?? []).map((s) => String(s).trim().toLowerCase()).filter(isEmail);
    const reportId = await generateAndSend(actor, id, periodFrom(body), { trigger: "manual", to: to.length ? to : undefined, ccCoach: body.ccCoach });
    return Response.json({ ok: true, reportId });
  } catch (e) { return errorResponse(e); }
}
