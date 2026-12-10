import { CORS, oauthErrorResponse, OAuthError, registerClient, SCOPE } from "@/lib/claude/oauth";

export const dynamic = "force-dynamic";

/** RFC 7591 — registrazione dinamica del client (la fa Claude quando si aggiunge il connettore). */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => { throw new OAuthError(400, "invalid_client_metadata", "Corpo JSON non valido."); });
    const c = await registerClient(body);
    return Response.json({
      ...c, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
      token_endpoint_auth_method: "none", scope: SCOPE,
    }, { status: 201, headers: CORS });
  } catch (e) { return oauthErrorResponse(e); }
}
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
