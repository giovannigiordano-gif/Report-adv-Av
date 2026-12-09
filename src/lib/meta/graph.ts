export const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v26.0";
const BASE = () => `https://graph.facebook.com/${GRAPH_VERSION}`;

export type MetaErrorKind = "token" | "permissions" | "rate_limit" | "account_disabled" | "not_found" | "invalid_param" | "network" | "unknown";

export class MetaError extends Error {
  constructor(public kind: MetaErrorKind, message: string, public code?: number, public subcode?: number, public fbMessage?: string) {
    super(message);
    this.name = "MetaError";
  }
}

type FbErr = { message?: string; code?: number; error_subcode?: number; type?: string; error_user_msg?: string };

/** Traduce gli errori Graph API in messaggi chiari in italiano. */
export function translateMetaError(status: number, err: FbErr | undefined): MetaError {
  const code = err?.code, sub = err?.error_subcode, msg = err?.message ?? "";
  const fb = err?.error_user_msg || msg;
  if (code === 190 || (status === 401 && code === undefined)) {
    const expired = sub === 463 || sub === 467 || /expired|scadut/i.test(msg);
    return new MetaError("token", expired
      ? "Il token Meta è scaduto. Genera un nuovo token del System User e aggiornalo in Impostazioni."
      : "Il token Meta non è valido o è stato revocato. Genera un nuovo token del System User e aggiornalo in Impostazioni.", code, sub, fb);
  }
  if (code === 4 || code === 17 || code === 32 || code === 613 || (code && code >= 80000 && code <= 80014) || code === 368 && /limit/i.test(msg)) {
    return new MetaError("rate_limit", "Meta ha limitato temporaneamente le richieste (rate limit). Riprova tra qualche minuto.", code, sub, fb);
  }
  if (code === 2635 || sub === 1487 || /ad account.*(disabled|closed)|account.*disattiv/i.test(msg)) {
    return new MetaError("account_disabled", "L'account pubblicitario risulta disattivato o chiuso su Meta.", code, sub, fb);
  }
  if (code === 10 || code === 200 || (code && code >= 200 && code < 300) || code === 3) {
    return new MetaError("permissions", `Permessi mancanti: il token non ha accesso a questa risorsa (${fb}). Verifica di aver assegnato l'asset al System User e i permessi ads_read, instagram_basic e instagram_manage_insights.`, code, sub, fb);
  }
  if (code === 100) {
    if (/nonexisting field|does not exist|cannot be loaded|unsupported get request|Object with ID/i.test(msg)) {
      return new MetaError("not_found", `Risorsa non trovata o non accessibile con questo token (${fb}).`, code, sub, fb);
    }
    return new MetaError("invalid_param", `Richiesta non valida a Meta: ${fb}`, code, sub, fb);
  }
  if (code === 2 || code === 1 || status >= 500) {
    return new MetaError("network", "Meta ha avuto un errore temporaneo. Riprova tra poco.", code, sub, fb);
  }
  return new MetaError("unknown", `Errore Meta${code ? ` (${code})` : ""}: ${fb || "risposta inattesa"}`, code, sub, fb);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function graphGet<T = unknown>(
  path: string, params: Record<string, string | number | undefined>, token: string,
  opts: { retries?: number } = {},
): Promise<T> {
  const url = path.startsWith("http") ? new URL(path) : new URL(`${BASE()}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
  const retries = opts.retries ?? 4;
  let lastErr: MetaError | undefined;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as { error?: FbErr } & T;
      if (res.ok && !json.error) return json as T;
      const e = translateMetaError(res.status, json.error);
      if ((e.kind === "rate_limit" || e.kind === "network") && attempt < retries) {
        lastErr = e;
        await sleep(Math.min(30_000, 1000 * 2 ** attempt) + Math.random() * 400); // backoff esponenziale + jitter
        continue;
      }
      throw e;
    } catch (e) {
      if (e instanceof MetaError) throw e;
      lastErr = new MetaError("network", "Impossibile contattare Meta (errore di rete).");
      if (attempt < retries) { await sleep(800 * 2 ** attempt); continue; }
    }
  }
  throw lastErr ?? new MetaError("unknown", "Errore sconosciuto");
}

export async function graphGetAll<T>(path: string, params: Record<string, string | number | undefined>, token: string, maxPages = 40): Promise<T[]> {
  const out: T[] = [];
  let next: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const page: { data?: T[]; paging?: { next?: string } } = await graphGet(next ?? path, next ? {} : { limit: 200, ...params }, token);
    out.push(...(page.data ?? []));
    next = page.paging?.next;
    if (!next) break;
  }
  return out;
}

export const normalizeAdAccountId = (id: string) => (id.startsWith("act_") ? id : `act_${id}`);
