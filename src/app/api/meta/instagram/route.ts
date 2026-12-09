import { errorResponse, HttpError } from "@/lib/auth";
import { apiAdmin } from "@/lib/admin-guard";
import { discoverInstagram } from "@/lib/meta/instagram";
import { listAllInstagramAccounts } from "@/lib/meta/instagram";
import { requireToken } from "@/lib/meta/provider";
import { queryParams } from "@/lib/api-helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** ?adAccount=act_123 → rilevamento automatico (3 metodi). Senza parametro: elenco di tutti gli IG accessibili. */
export async function GET(req: Request) {
  try {
    await apiAdmin();
    const token = await requireToken();
    const { adAccount } = queryParams(req);
    if (adAccount !== undefined && !/^(act_)?\d{5,20}$/.test(adAccount)) throw new HttpError(400, "ID account pubblicitario non valido");
    if (!adAccount) return Response.json({ auto: null, candidates: [], allAccessible: await listAllInstagramAccounts(token), steps: [] });
    return Response.json(await discoverInstagram(token, adAccount));
  } catch (e) { return errorResponse(e); }
}
