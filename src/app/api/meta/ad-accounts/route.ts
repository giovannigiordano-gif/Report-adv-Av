import { errorResponse } from "@/lib/auth";
import { apiAdmin } from "@/lib/admin-guard";
import { listAdAccounts } from "@/lib/meta/ads";
import { requireToken } from "@/lib/meta/provider";

export const dynamic = "force-dynamic";

/** Tutti gli account pubblicitari accessibili dal token (nome + ID) — solo admin. */
export async function GET() {
  try {
    await apiAdmin();
    const accounts = await listAdAccounts(await requireToken());
    return Response.json({ accounts });
  } catch (e) { return errorResponse(e); }
}
