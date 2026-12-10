import { CORS, originOf, SCOPE } from "@/lib/claude/oauth";

export const dynamic = "force-dynamic";

/** RFC 9728 — dice a Claude dove autenticarsi per usare l'endpoint MCP. */
export async function GET(req: Request) {
  const o = originOf(req);
  return Response.json({
    resource: `${o}/api/mcp`,
    authorization_servers: [o],
    bearer_methods_supported: ["header"],
    scopes_supported: [SCOPE],
    resource_name: "Abbigliamento Vincente · Performance Hub",
  }, { headers: CORS });
}
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
