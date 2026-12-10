import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { freshDb, mkClient, mkUser } from "./helpers";
import { createAuthCode, listConnections, registerClient, revokeConnection, validateAuthRequest } from "@/lib/claude/oauth";
import { getAnalysis } from "@/lib/dal";
import { POST as register } from "@/app/api/oauth/register/route";
import { POST as token } from "@/app/api/oauth/token/route";
import { POST as mcp } from "@/app/api/mcp/route";
import { GET as protectedResource } from "@/app/.well-known/oauth-protected-resource/[[...path]]/route";
import { GET as authServer } from "@/app/.well-known/oauth-authorization-server/[[...path]]/route";

const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const HOST = { host: "hub.example.com", "x-forwarded-proto": "https" };
const verifier = "v".repeat(60);
const challenge = createHash("sha256").update(verifier).digest("base64url");

let coachA: { id: string }, coachB: { id: string }, clientA: string, clientB: string;

const form = (o: Record<string, string>) => new Request("https://hub.example.com/api/oauth/token", { method: "POST", headers: { ...HOST, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o) });
const rpc = (bearer: string | null, body: unknown) => new Request("https://hub.example.com/api/mcp", { method: "POST", headers: { ...HOST, "content-type": "application/json", ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify(body) });

async function connect(userId: string) {
  const c = await registerClient({ redirect_uris: [REDIRECT], client_name: "Claude" });
  const code = await createAuthCode({ clientId: c.client_id, userId, redirectUri: REDIRECT, codeChallenge: challenge });
  const res = await token(form({ grant_type: "authorization_code", code, client_id: c.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
  return { c, code, res, body: (await res.json()) as { access_token: string; refresh_token: string; expires_in: number } };
}

beforeAll(async () => {
  await freshDb();
  const a = await mkUser("coach", "ca@x.it"), b = await mkUser("coach", "cb@x.it");
  coachA = a; coachB = b;
  clientA = (await mkClient("Cliente di A", a.id)).id;
  clientB = (await mkClient("Cliente di B", b.id)).id;
});

describe("metadati OAuth", () => {
  it("indicano origine, endpoint e PKCE S256", async () => {
    const r = await (await protectedResource(new Request("https://hub.example.com/.well-known/oauth-protected-resource/api/mcp", { headers: HOST }))).json();
    expect(r).toMatchObject({ resource: "https://hub.example.com/api/mcp", authorization_servers: ["https://hub.example.com"] });
    const s = await (await authServer(new Request("https://hub.example.com/.well-known/oauth-authorization-server", { headers: HOST }))).json();
    expect(s).toMatchObject({ authorization_endpoint: "https://hub.example.com/oauth/authorize", token_endpoint: "https://hub.example.com/api/oauth/token", registration_endpoint: "https://hub.example.com/api/oauth/register", code_challenge_methods_supported: ["S256"] });
  });
});

describe("registrazione del client", () => {
  const post = (body: unknown) => register(new Request("https://hub.example.com/api/oauth/register", { method: "POST", headers: HOST, body: JSON.stringify(body) }));
  it("accetta gli indirizzi di Claude", async () => {
    const res = await post({ redirect_uris: [REDIRECT] });
    expect(res.status).toBe(201);
    expect((await res.json()).client_id).toMatch(/^avc_/);
  });
  it("rifiuta indirizzi di terzi", async () => {
    for (const u of ["https://evil.example.com/cb", "http://claude.ai/cb", "javascript:alert(1)", "https://claude.ai.evil.com/cb"]) {
      expect((await post({ redirect_uris: [u] })).status).toBe(400);
    }
    expect((await post({ redirect_uris: [] })).status).toBe(400);
  });
  it("ammette i callback locali di Claude Code", async () => {
    expect((await post({ redirect_uris: ["http://localhost:53682/callback"] })).status).toBe(201);
  });
});

describe("richiesta di autorizzazione", () => {
  it("valida client, redirect_uri e PKCE", async () => {
    const c = await registerClient({ redirect_uris: [REDIRECT] });
    const base = { client_id: c.client_id, redirect_uri: REDIRECT, response_type: "code", code_challenge: challenge, code_challenge_method: "S256" };
    expect((await validateAuthRequest(base)).ok).toBe(true);
    expect((await validateAuthRequest({ ...base, client_id: "nope" })).ok).toBe(false);
    expect((await validateAuthRequest({ ...base, redirect_uri: "https://claude.ai/altro" })).ok).toBe(false);
    expect((await validateAuthRequest({ ...base, code_challenge_method: "plain" })).ok).toBe(false);
    expect((await validateAuthRequest({ ...base, response_type: "token" })).ok).toBe(false);
  });
});

describe("scambio dei token", () => {
  it("codice + PKCE → access e refresh token", async () => {
    const { res, body } = await connect(coachA.id);
    expect(res.status).toBe(200);
    expect(body.access_token).toMatch(/^avat_/);
    expect(body.refresh_token).toMatch(/^avrt_/);
    expect(body.expires_in).toBe(3600);
  });
  it("il codice vale una sola volta", async () => {
    const { c, code } = await connect(coachA.id);
    const again = await token(form({ grant_type: "authorization_code", code, client_id: c.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
    expect(again.status).toBe(400);
    expect((await again.json()).error).toBe("invalid_grant");
  });
  it("verifier sbagliato e redirect diverso falliscono", async () => {
    const c = await registerClient({ redirect_uris: [REDIRECT] });
    const code = await createAuthCode({ clientId: c.client_id, userId: coachA.id, redirectUri: REDIRECT, codeChallenge: challenge });
    expect((await token(form({ grant_type: "authorization_code", code, client_id: c.client_id, redirect_uri: REDIRECT, code_verifier: "x".repeat(60) }))).status).toBe(400);
    const code2 = await createAuthCode({ clientId: c.client_id, userId: coachA.id, redirectUri: REDIRECT, codeChallenge: challenge });
    expect((await token(form({ grant_type: "authorization_code", code: code2, client_id: c.client_id, redirect_uri: "https://claude.ai/altro", code_verifier: verifier }))).status).toBe(400);
  });
  it("il refresh ruota i token: il vecchio refresh non vale più", async () => {
    const { c, body } = await connect(coachA.id);
    const r1 = await token(form({ grant_type: "refresh_token", refresh_token: body.refresh_token, client_id: c.client_id }));
    expect(r1.status).toBe(200);
    const b1 = await r1.json();
    expect(b1.refresh_token).not.toBe(body.refresh_token);
    expect((await token(form({ grant_type: "refresh_token", refresh_token: body.refresh_token, client_id: c.client_id }))).status).toBe(400);
    // il vecchio access token non funziona più, il nuovo sì
    expect((await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 1, method: "ping" }))).status).toBe(401);
    expect((await mcp(rpc(b1.access_token, { jsonrpc: "2.0", id: 1, method: "ping" }))).status).toBe(200);
  });
});

describe("endpoint MCP", () => {
  it("senza token → 401 con l'indirizzo dei metadati", async () => {
    const res = await mcp(rpc(null, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} }));
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain('resource_metadata="https://hub.example.com/.well-known/oauth-protected-resource/api/mcp"');
  });
  it("initialize, tools/list e notifiche", async () => {
    const { body } = await connect(coachA.id);
    const init = await (await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }))).json();
    expect(init.result).toMatchObject({ protocolVersion: "2025-06-18", capabilities: { tools: {} } });
    const list = await (await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 2, method: "tools/list" }))).json();
    expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual(["list_clients", "get_client_performance", "get_analysis_brief", "save_client_analysis"]);
    expect((await mcp(rpc(body.access_token, { jsonrpc: "2.0", method: "notifications/initialized" }))).status).toBe(202);
    const unknown = await (await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 3, method: "boh" }))).json();
    expect(unknown.error.code).toBe(-32601);
  });
  it("il coach vede SOLO i propri clienti", async () => {
    const { body } = await connect(coachA.id);
    const call = async (name: string, args: unknown) => (await (await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } }))).json()).result;
    const list = JSON.parse((await call("list_clients", {})).content[0].text) as { id: string; nome: string }[];
    expect(list.map((c) => c.nome)).toEqual(["Cliente di A"]);
    const own = await call("get_client_performance", { client_id: clientA, periodo: "last_7" });
    expect(own.isError).toBeUndefined();
    expect(JSON.parse(own.content[0].text)).toMatchObject({ cliente: "Cliente di A" });
    const other = await call("get_client_performance", { client_id: clientB });
    expect(other.isError).toBe(true);
  });
});

describe("stato e revoca", () => {
  it("collegato finché non si scollega; la revoca invalida subito i token", async () => {
    const u = await mkUser("coach", "cz@x.it");
    expect(await listConnections(u.id)).toHaveLength(0);
    const { body } = await connect(u.id);
    const conns = await listConnections(u.id);
    expect(conns).toHaveLength(1);
    expect((await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 1, method: "ping" }))).status).toBe(200);
    expect((await listConnections(u.id))[0]!.lastUsedAt).not.toBeNull();
    await revokeConnection(coachA.id, conns[0]!.id); // un altro utente non può scollegare
    expect(await listConnections(u.id)).toHaveLength(1);
    await revokeConnection(u.id, conns[0]!.id);
    expect(await listConnections(u.id)).toHaveLength(0);
    expect((await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 1, method: "ping" }))).status).toBe(401);
  });
});

describe("analisi scritta dal Claude del coach", () => {
  const DA = "2026-11-30", A = "2026-12-06";
  const GOOD = "Ottime notizie per il tuo negozio: le campagne stanno funzionando bene e le persone rispondono con interesse alle inserzioni. Continuiamo a spingere ciò che funziona e proviamo una nuova creatività.";
  async function run(userId: string, name: string, args: unknown) {
    const { body } = await connect(userId);
    const res = await (await mcp(rpc(body.access_token, { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name, arguments: args } }))).json();
    return res.result as { isError?: boolean; content: { text: string }[] };
  }
  const actorA = { id: "", role: "coach" as const, name: "", email: "", phone: null };

  it("get_analysis_brief dà istruzioni di stile e dati del periodo", async () => {
    const r = await run(coachA.id, "get_analysis_brief", { client_id: clientA, da: DA, a: A });
    expect(r.isError).toBeUndefined();
    const j = JSON.parse(r.content[0]!.text);
    expect(j.istruzioni).toMatch(/SOLO i numeri presenti/);
    expect(j.dati.cliente).toBe("Cliente di A");
  });
  it("salva un testo valido: finisce nell'analisi del periodo (quella usata dal report)", async () => {
    const r = await run(coachA.id, "save_client_analysis", { client_id: clientA, da: DA, a: A, testo: GOOD });
    expect(r.isError).toBeUndefined();
    const saved = await getAnalysis({ ...actorA, id: coachA.id }, clientA, DA, A);
    expect(saved?.text).toBe(GOOD);
    expect(saved?.source).toBe("ai");
  });
  it("rifiuta numeri che non sono nei dati e non salva nulla", async () => {
    const before = (await getAnalysis({ ...actorA, id: coachA.id }, clientA, DA, A))?.text;
    const r = await run(coachA.id, "save_client_analysis", { client_id: clientA, da: DA, a: A, testo: GOOD + " Abbiamo incassato € 987.654,32 in più." });
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toMatch(/numeri che non compaiono/);
    expect((await getAnalysis({ ...actorA, id: coachA.id }, clientA, DA, A))?.text).toBe(before);
  });
  it("il coach non può scrivere sull'analisi del cliente di un altro", async () => {
    const r = await run(coachA.id, "save_client_analysis", { client_id: clientB, da: DA, a: A, testo: GOOD });
    expect(r.isError).toBe(true);
    expect(await getAnalysis({ ...actorA, id: coachB.id }, clientB, DA, A)).toBeNull();
  });
  it("valida le date e la lunghezza del testo", async () => {
    expect((await run(coachA.id, "save_client_analysis", { client_id: clientA, da: "ieri", a: A, testo: GOOD })).isError).toBe(true);
    expect((await run(coachA.id, "save_client_analysis", { client_id: clientA, da: A, a: DA, testo: GOOD })).isError).toBe(true);
    expect((await run(coachA.id, "save_client_analysis", { client_id: clientA, da: DA, a: A, testo: "corto" })).isError).toBe(true);
  });
});
