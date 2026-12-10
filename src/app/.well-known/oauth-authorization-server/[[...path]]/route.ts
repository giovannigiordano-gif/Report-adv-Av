import { CORS, originOf, SCOPE } from "@/lib/claude/oauth";

export const dynamic = "force-dynamic";

/** RFC 8414 — metadati del server di autorizzazione (registrazione dinamica, code + PKCE S256). */
export async function GET(req: Request) {
  const o = originOf(req);
  return Response.json({
    issuer: o,
    authorization_endpoint: `${o}/oauth/authorize`,
    token_endpoint: `${o}/api/oauth/token`,
    registration_endpoint: `${o}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [SCOPE],
  }, { headers: CORS });
}
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
