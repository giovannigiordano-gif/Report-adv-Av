import { actorFromAccessToken, CORS, originOf } from "@/lib/claude/oauth";
import { handleRpc } from "@/lib/claude/mcp";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function unauthorized(req: Request) {
  const meta = `${originOf(req)}/.well-known/oauth-protected-resource/api/mcp`;
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Autenticazione richiesta." } }), {
    status: 401,
    headers: { ...CORS, "Content-Type": "application/json", "WWW-Authenticate": `Bearer resource_metadata="${meta}"` },
  });
}

/** Endpoint MCP (Streamable HTTP, solo POST con risposta JSON). Richiede il Bearer rilasciato dopo l'autorizzazione del coach. */
export async function POST(req: Request) {
  const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  const actor = await actorFromAccessToken(bearer);
  if (!actor) return unauthorized(req);
  let body: unknown;
  try { body = await req.json(); } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON non valido." } }, { status: 400, headers: CORS });
  }
  const msgs = Array.isArray(body) ? body : [body];
  const replies = (await Promise.all(msgs.map((m) => handleRpc((m ?? {}) as never, actor)))).filter((r) => r !== null);
  if (!replies.length) return new Response(null, { status: 202, headers: CORS }); // solo notifiche
  return Response.json(Array.isArray(body) ? replies : replies[0], { headers: CORS });
}

/** Niente flusso SSE lato server: Claude usa solo POST. */
export async function GET() {
  return new Response("Metodo non consentito", { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
