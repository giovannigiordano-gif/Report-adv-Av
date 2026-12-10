/**
 * OAuth 2.1 per il connettore Claude (MCP remoto): registrazione dinamica del client, authorization code + PKCE S256,
 * token di accesso brevi e refresh con rotazione. Token e codici sono salvati solo come hash SHA-256.
 */
import { createHash } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { claudeGrants, oauthClients, oauthCodes, users } from "@/db/schema";
import { randomToken, sha256 } from "@/lib/crypto";
import type { Actor } from "@/lib/auth";

export const ACCESS_TTL_S = 3600;
const REFRESH_TTL_MS = 90 * 86400_000;
const CODE_TTL_MS = 10 * 60_000;
/** claude:read = consultare i dati dei propri clienti; claude:write = salvare il testo dell'analisi del report (nient'altro). */
export const SCOPES = ["claude:read", "claude:write"];
export const SCOPE = SCOPES.join(" ");

/** Origine pubblica dell'app (APP_URL, altrimenti dagli header della richiesta). */
export const originOf = (req: Request): string => originFromHeaders(req.headers, new URL(req.url).host);

export function originFromHeaders(h: Pick<Headers, "get">, fallbackHost = "localhost:3000"): string {
  const env = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (env) return env;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? fallbackHost;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host);
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

/** Solo Claude (claude.ai / claude.com) e callback locali (Claude Code). */
export function isAllowedRedirect(uri: string): boolean {
  let u: URL;
  try { u = new URL(uri); } catch { return false; }
  if (u.hash) return false;
  if (u.protocol === "https:") return u.hostname === "claude.ai" || u.hostname === "claude.com";
  if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  return false;
}

export class OAuthError extends Error {
  constructor(public status: number, public code: string, description: string) { super(description); }
}

export const oauthErrorResponse = (e: unknown): Response => {
  if (e instanceof OAuthError) return Response.json({ error: e.code, error_description: e.message }, { status: e.status, headers: CORS });
  console.error(e);
  return Response.json({ error: "server_error" }, { status: 500, headers: CORS });
};

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
  "Cache-Control": "no-store",
};

/* ───────── client ───────── */

export async function registerClient(body: unknown): Promise<{ client_id: string; client_name: string; redirect_uris: string[] }> {
  const b = (body ?? {}) as { redirect_uris?: unknown; client_name?: unknown };
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.filter((x): x is string => typeof x === "string") : [];
  if (!uris.length || uris.length > 10 || uris.length !== (b.redirect_uris as unknown[]).length || !uris.every(isAllowedRedirect)) {
    throw new OAuthError(400, "invalid_redirect_uri", "redirect_uris non valido: sono ammessi solo gli indirizzi di ritorno di Claude.");
  }
  const name = typeof b.client_name === "string" ? b.client_name.slice(0, 80) : "Claude";
  const id = `avc_${randomToken(16)}`;
  const db = await getDb();
  await db.insert(oauthClients).values({ id, name, redirectUris: uris });
  return { client_id: id, client_name: name, redirect_uris: uris };
}

export async function getClientById(id: string) {
  const db = await getDb();
  const [c] = await db.select().from(oauthClients).where(eq(oauthClients.id, id)).limit(1);
  return c ?? null;
}

/* ───────── richiesta di autorizzazione ───────── */

export type AuthRequestParams = { client_id?: string; redirect_uri?: string; response_type?: string; code_challenge?: string; code_challenge_method?: string; state?: string };
export type AuthRequest =
  | { ok: true; clientId: string; clientName: string; redirectUri: string; codeChallenge: string; state: string | null }
  | { ok: false; message: string };

/** Valida la richiesta di Claude: client noto, redirect_uri registrato, code flow con PKCE S256. */
export async function validateAuthRequest(p: AuthRequestParams): Promise<AuthRequest> {
  const client = p.client_id ? await getClientById(p.client_id) : null;
  if (!client) return { ok: false, message: "Applicazione non riconosciuta: aggiungi di nuovo il connettore da Claude." };
  if (!p.redirect_uri || !client.redirectUris.includes(p.redirect_uri) || !isAllowedRedirect(p.redirect_uri)) return { ok: false, message: "Indirizzo di ritorno non valido." };
  if (p.response_type !== "code") return { ok: false, message: "Tipo di risposta non supportato." };
  if (!p.code_challenge || p.code_challenge_method !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(p.code_challenge)) return { ok: false, message: "Richiesta senza verifica PKCE (S256)." };
  return { ok: true, clientId: client.id, clientName: client.name ?? "Claude", redirectUri: p.redirect_uri, codeChallenge: p.code_challenge, state: p.state ?? null };
}

/* ───────── codice di autorizzazione ───────── */

export async function createAuthCode(p: { clientId: string; userId: string; redirectUri: string; codeChallenge: string }): Promise<string> {
  const code = randomToken(32);
  const db = await getDb();
  await db.insert(oauthCodes).values({ codeHash: sha256(code), clientId: p.clientId, userId: p.userId, redirectUri: p.redirectUri, codeChallenge: p.codeChallenge, expiresAt: new Date(Date.now() + CODE_TTL_MS) });
  return code;
}

const pkceMatches = (verifier: string, challenge: string) => createHash("sha256").update(verifier).digest("base64url") === challenge;

/* ───────── token ───────── */

type TokenResponse = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };

function freshTokens() {
  const access = `avat_${randomToken(32)}`, refresh = `avrt_${randomToken(32)}`;
  return {
    access, refresh,
    row: {
      accessHash: sha256(access), accessExpiresAt: new Date(Date.now() + ACCESS_TTL_S * 1000),
      refreshHash: sha256(refresh), refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  };
}
const respond = (t: { access: string; refresh: string }): TokenResponse =>
  ({ access_token: t.access, token_type: "Bearer", expires_in: ACCESS_TTL_S, refresh_token: t.refresh, scope: SCOPE });

export async function exchangeCode(p: { code: string; clientId: string; redirectUri: string; verifier: string }): Promise<TokenResponse> {
  const db = await getDb();
  // monouso: la riga si elimina subito, anche se poi un controllo fallisce
  const [row] = await db.delete(oauthCodes).where(eq(oauthCodes.codeHash, sha256(p.code))).returning();
  if (!row || row.expiresAt < new Date()) throw new OAuthError(400, "invalid_grant", "Codice non valido o scaduto.");
  if (row.clientId !== p.clientId || row.redirectUri !== p.redirectUri) throw new OAuthError(400, "invalid_grant", "Client o redirect_uri non corrispondono.");
  if (!p.verifier || !pkceMatches(p.verifier, row.codeChallenge)) throw new OAuthError(400, "invalid_grant", "Verifica PKCE non riuscita.");
  const t = freshTokens();
  await db.insert(claudeGrants).values({ userId: row.userId, clientId: row.clientId, ...t.row });
  return respond(t);
}

export async function refreshTokens(p: { refreshToken: string; clientId: string }): Promise<TokenResponse> {
  const db = await getDb();
  const [g] = await db.select().from(claudeGrants).where(and(eq(claudeGrants.refreshHash, sha256(p.refreshToken)), isNull(claudeGrants.revokedAt), gt(claudeGrants.refreshExpiresAt, new Date()))).limit(1);
  if (!g || g.clientId !== p.clientId) throw new OAuthError(400, "invalid_grant", "Refresh token non valido o scaduto.");
  const t = freshTokens();
  await db.update(claudeGrants).set(t.row).where(eq(claudeGrants.id, g.id)); // rotazione: il vecchio refresh non vale più
  return respond(t);
}

/** Risolve il coach dal token Bearer dell'MCP; null se assente, scaduto o revocato. */
export async function actorFromAccessToken(token: string | null | undefined): Promise<Actor | null> {
  if (!token) return null;
  const db = await getDb();
  const [r] = await db.select({ g: claudeGrants, u: users }).from(claudeGrants).innerJoin(users, eq(users.id, claudeGrants.userId))
    .where(and(eq(claudeGrants.accessHash, sha256(token)), isNull(claudeGrants.revokedAt), gt(claudeGrants.accessExpiresAt, new Date()), eq(users.active, true))).limit(1);
  if (!r) return null;
  if (!r.g.lastUsedAt || Date.now() - r.g.lastUsedAt.getTime() > 60_000) {
    await db.update(claudeGrants).set({ lastUsedAt: new Date() }).where(eq(claudeGrants.id, r.g.id));
  }
  return { id: r.u.id, role: r.u.role, name: r.u.name, email: r.u.email, phone: r.u.phone };
}

/* ───────── stato e revoca (per l'interfaccia) ───────── */

export type ClaudeConnection = { id: string; createdAt: Date; lastUsedAt: Date | null };

/** Collegamenti attivi del coach: non revocati e con refresh ancora valido. */
export async function listConnections(userId: string): Promise<ClaudeConnection[]> {
  const db = await getDb();
  return db.select({ id: claudeGrants.id, createdAt: claudeGrants.createdAt, lastUsedAt: claudeGrants.lastUsedAt }).from(claudeGrants)
    .where(and(eq(claudeGrants.userId, userId), isNull(claudeGrants.revokedAt), gt(claudeGrants.refreshExpiresAt, new Date())))
    .orderBy(desc(claudeGrants.createdAt));
}

export async function revokeConnection(userId: string, grantId: string | "all") {
  const db = await getDb();
  const where = grantId === "all" ? and(eq(claudeGrants.userId, userId), isNull(claudeGrants.revokedAt)) : and(eq(claudeGrants.userId, userId), eq(claudeGrants.id, grantId), isNull(claudeGrants.revokedAt));
  await db.update(claudeGrants).set({ revokedAt: new Date() }).where(where);
}
