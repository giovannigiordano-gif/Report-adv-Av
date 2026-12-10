import { errorResponse } from "@/lib/auth";
import { apiAdmin } from "@/lib/admin-guard";
import { jsonBody } from "@/lib/api-helpers";
import { graphGet, GRAPH_VERSION, MetaError } from "@/lib/meta/graph";
import { listAdAccounts } from "@/lib/meta/ads";
import { listAllInstagramAccounts } from "@/lib/meta/instagram";
import { getMetaToken } from "@/lib/settings";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** "Test connessione": verifica token (quello salvato o uno passato nel body), identità, ad account e account Instagram. */
export async function POST(req: Request) {
  try {
    await apiAdmin();
    const body = await jsonBody<{ token?: string }>(req).catch(() => ({} as { token?: string }));
    const stored = await getMetaToken();
    const token = body.token?.trim() || stored.token;
    if (!token) throw new MetaError("token", "Nessun token configurato: incollalo qui sotto oppure imposta META_ACCESS_TOKEN.");
    const me = await graphGet<{ id: string; name?: string }>("me", { fields: "id,name" }, token, { retries: 1 });
    // Ad account e Instagram in parallelo; gli Instagram hanno un tempo massimo: il test deve sempre rispondere.
    const TIMED_OUT = Symbol("timeout");
    const [accounts, igRes] = await Promise.all([
      listAdAccounts(token),
      Promise.race([
        listAllInstagramAccounts(token, { budgetMs: 15_000 }).catch(() => []),
        new Promise<typeof TIMED_OUT>((r) => setTimeout(() => r(TIMED_OUT), 35_000)),
      ]),
    ]);
    const ig = igRes === TIMED_OUT ? [] : igRes;
    const instagramPartial = igRes === TIMED_OUT;
    let debug: { expires_at?: number; scopes?: string[]; type?: string } | undefined;
    try { debug = (await graphGet<{ data: typeof debug }>("debug_token", { input_token: token }, token, { retries: 0 })).data; } catch { /* opzionale */ }
    return Response.json({
      ok: true, graphVersion: GRAPH_VERSION, identity: me.name ?? me.id, adAccounts: accounts.length, instagramAccounts: ig.length, instagramPartial,
      scopes: debug?.scopes ?? null, expiresAt: debug?.expires_at ? new Date(debug.expires_at * 1000).toISOString() : null, tokenType: debug?.type ?? null,
      source: body.token ? "nuovo token (non ancora salvato)" : stored.source === "db" ? "token salvato (cifrato)" : "variabile META_ACCESS_TOKEN",
    });
  } catch (e) {
    if (e instanceof MetaError) return Response.json({ ok: false, kind: e.kind, error: e.message }, { status: 200 });
    return errorResponse(e);
  }
}
