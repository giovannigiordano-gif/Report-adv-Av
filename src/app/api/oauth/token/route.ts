import { CORS, exchangeCode, oauthErrorResponse, OAuthError, refreshTokens } from "@/lib/claude/oauth";

export const dynamic = "force-dynamic";

async function params(req: Request): Promise<Record<string, string>> {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const j = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v ?? "")]));
  }
  return Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, String(v)]));
}

/** Scambio codice→token (PKCE) e rinnovo con refresh token (con rotazione). */
export async function POST(req: Request) {
  try {
    const p = await params(req);
    if (p.grant_type === "authorization_code") {
      return Response.json(await exchangeCode({ code: p.code ?? "", clientId: p.client_id ?? "", redirectUri: p.redirect_uri ?? "", verifier: p.code_verifier ?? "" }), { headers: CORS });
    }
    if (p.grant_type === "refresh_token") {
      return Response.json(await refreshTokens({ refreshToken: p.refresh_token ?? "", clientId: p.client_id ?? "" }), { headers: CORS });
    }
    throw new OAuthError(400, "unsupported_grant_type", "grant_type non supportato.");
  } catch (e) { return oauthErrorResponse(e); }
}
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
