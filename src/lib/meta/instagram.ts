import { addDays, daysInRange } from "../dates";
import { graphGet, graphGetAll, MetaError, normalizeAdAccountId } from "./graph";

export type IgAccount = { id: string; username: string; pictureUrl: string | null; source?: string };

type RawIg = { id: string; username?: string; name?: string; profile_picture_url?: string; profile_pic?: string };
const toIg = (r: RawIg, source: string): IgAccount | null =>
  r?.id ? { id: r.id, username: r.username || r.name || r.id, pictureUrl: r.profile_picture_url || r.profile_pic || null, source } : null;

const dedupe = (list: (IgAccount | null)[]) => {
  const m = new Map<string, IgAccount>();
  for (const a of list) if (a && !m.has(a.id)) m.set(a.id, a);
  return [...m.values()];
};

const safe = async <T>(fn: () => Promise<T[]>): Promise<T[]> => {
  try { return await fn(); } catch (e) {
    if (e instanceof MetaError && (e.kind === "token" || e.kind === "rate_limit")) throw e; // errori globali: non nasconderli
    return [];
  }
};

export type Discovery = {
  auto: IgAccount | null;           // collegamento automatico (esattamente un candidato)
  candidates: IgAccount[];          // candidati trovati con i 3 metodi
  allAccessible: IgAccount[];       // per il selettore manuale
  steps: { step: 1 | 2 | 3; label: string; found: number }[];
};

/**
 * Rilevamento automatico dell'account Instagram di un ad account, in quest'ordine:
 *  1) Pagine promosse dall'ad account → instagram_business_account
 *  2) Account Instagram associati all'ad account
 *  3) Account Instagram del Business proprietario
 * Si usa il primo passo che produce risultati; zero o più di uno → selettore manuale.
 */
export async function discoverInstagram(token: string, adAccountId: string, opts: { skipAll?: boolean } = {}): Promise<Discovery> {
  const act = normalizeAdAccountId(adAccountId);
  const steps: Discovery["steps"] = [];

  const s1 = dedupe((await safe(() => graphGetAll<{ instagram_business_account?: RawIg }>(
    `${act}/promote_pages`, { fields: "id,name,instagram_business_account{id,username,profile_picture_url}" }, token, 5,
  ))).map((p) => (p.instagram_business_account ? toIg(p.instagram_business_account, "Pagina promossa") : null)));
  steps.push({ step: 1, label: "Pagine promosse dall'ad account", found: s1.length });

  let candidates = s1;
  if (!candidates.length) {
    const s2 = dedupe((await safe(() => graphGetAll<RawIg>(`${act}/instagram_accounts`, { fields: "id,username,profile_pic" }, token, 5)))
      .map((r) => toIg(r, "Associato all'ad account")));
    steps.push({ step: 2, label: "Account Instagram associati all'ad account", found: s2.length });
    candidates = s2;
  }
  if (!candidates.length) {
    let s3: IgAccount[] = [];
    try {
      const acc = await graphGet<{ business?: { id: string } }>(act, { fields: "business{id}" }, token);
      if (acc.business?.id) {
        const owned = await safe(() => graphGetAll<RawIg>(`${acc.business!.id}/instagram_accounts`, { fields: "id,username,profile_pic" }, token, 5));
        const owned2 = await safe(() => graphGetAll<RawIg>(`${acc.business!.id}/owned_instagram_accounts`, { fields: "id,username,profile_picture_url" }, token, 5));
        s3 = dedupe([...owned, ...owned2].map((r) => toIg(r, "Business proprietario")));
      }
    } catch (e) { if (e instanceof MetaError && (e.kind === "token" || e.kind === "rate_limit")) throw e; }
    steps.push({ step: 3, label: "Account Instagram del Business proprietario", found: s3.length });
    candidates = s3;
  }

  const allAccessible = candidates.length === 1 || opts.skipAll ? candidates : await listAllInstagramAccounts(token);
  return {
    auto: candidates.length === 1 ? candidates[0]! : null,
    candidates,
    allAccessible: dedupe([...candidates, ...allAccessible]),
    steps,
  };
}

/** Tutti gli account Instagram raggiungibili dal token (pagine + business). */
export async function listAllInstagramAccounts(token: string, opts: { budgetMs?: number } = {}): Promise<IgAccount[]> {
  // Un token utente può vedere decine di Business: le richieste partono in parallelo (poche alla volta)
  // e, scaduto il budget di tempo, si restituisce quanto trovato finora invece di far scadere la funzione.
  const deadline = Date.now() + (opts.budgetMs ?? 20_000);
  const out: (IgAccount | null)[] = [];
  const pages = await safe(() => graphGetAll<{ instagram_business_account?: RawIg }>("me/accounts", { fields: "instagram_business_account{id,username,profile_picture_url}" }, token, 5));
  for (const p of pages) if (p.instagram_business_account) out.push(toIg(p.instagram_business_account, "Pagina"));
  const businesses = await safe(() => graphGetAll<{ id: string }>("me/businesses", { fields: "id" }, token, 3));
  const jobs = businesses.flatMap((b) => (["instagram_accounts", "owned_instagram_accounts"] as const).map((edge) => ({ id: b.id, edge })));
  let next = 0;
  const worker = async () => {
    while (next < jobs.length && Date.now() < deadline) {
      const { id, edge } = jobs[next++]!;
      const rows = await safe(() => graphGetAll<RawIg>(`${id}/${edge}`, { fields: edge === "instagram_accounts" ? "id,username,profile_pic" : "id,username,profile_picture_url" }, token, 3));
      for (const r of rows) out.push(toIg(r, "Business"));
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return dedupe(out).sort((a, b) => a.username.localeCompare(b.username));
}

export type IgProfile = { id: string; username: string; followersCount: number; mediaCount: number; pictureUrl: string | null };
export async function fetchIgProfile(token: string, igId: string): Promise<IgProfile> {
  const r = await graphGet<{ id: string; username: string; followers_count?: number; media_count?: number; profile_picture_url?: string }>(
    igId, { fields: "id,username,followers_count,media_count,profile_picture_url" }, token);
  return { id: r.id, username: r.username, followersCount: r.followers_count ?? 0, mediaCount: r.media_count ?? 0, pictureUrl: r.profile_picture_url ?? null };
}

const unix = (d: string, endOfDay = false) => Math.floor(new Date(d + "T00:00:00Z").getTime() / 1000) + (endOfDay ? 86399 : 0);

/**
 * Metriche account valide oggi (Graph v22+): `views` (sostituisce `impressions`, deprecato), `reach`,
 * `accounts_engaged`, `total_interactions`, `likes`, `saves`, `shares`, `comments`, `profile_links_taps`,
 * `follows_and_unfollows`. Con metric_type=total_value l'intervallo massimo per richiesta è 30 giorni.
 */
export const IG_ACCOUNT_METRICS = ["views", "reach", "accounts_engaged", "total_interactions", "profile_links_taps"] as const;

export type IgTotals = Partial<Record<(typeof IG_ACCOUNT_METRICS)[number] | "follows" | "unfollows", number | null>>;

type InsightResp = { data?: { name: string; total_value?: { value: number; breakdowns?: { results?: { dimension_values: string[]; value: number }[] }[] }; values?: { value: number; end_time: string }[] }[] };

export async function fetchIgAccountTotals(token: string, igId: string, since: string, until: string): Promise<{ totals: IgTotals; notes: string[] }> {
  const totals: IgTotals = {};
  const notes: string[] = [];
  const windows: [string, string][] = [];
  for (let s = since; s <= until; s = addDays(s, 30)) windows.push([s, addDays(s, 29) < until ? addDays(s, 29) : until]);
  // Le metriche sono indipendenti: si chiedono in parallelo (le finestre di ogni metrica restano in sequenza).
  const perMetric = IG_ACCOUNT_METRICS.map(async (metric) => {
    let sum = 0; let ok = true;
    for (const [ws, we] of windows) {
      try {
        const r = await graphGet<InsightResp>(`${igId}/insights`, { metric, period: "day", metric_type: "total_value", since: unix(ws), until: unix(we, true) }, token);
        const v = r.data?.[0]?.total_value?.value;
        if (v == null) { ok = false; break; }
        sum += v;
      } catch (e) {
        if (e instanceof MetaError && (e.kind === "token" || e.kind === "permissions" || e.kind === "rate_limit")) throw e;
        ok = false; break;
      }
    }
    // reach non è additivo tra finestre diverse: con più finestre non è esatto
    if (metric === "reach" && windows.length > 1) { totals[metric] = null; notes.push("Copertura account disponibile solo per intervalli fino a 30 giorni."); return; }
    totals[metric] = ok ? sum : null;
  });
  const follows = (async () => {
    try {
      const r = await graphGet<InsightResp>(`${igId}/insights`, { metric: "follows_and_unfollows", period: "day", metric_type: "total_value", breakdown: "follow_type", since: unix(since), until: unix(until, true) }, token);
      const res = r.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? [];
      totals.follows = res.find((x) => x.dimension_values[0] === "FOLLOWER")?.value ?? null;
      totals.unfollows = res.find((x) => x.dimension_values[0] === "NON_FOLLOWER")?.value ?? null; // nota: NON_FOLLOWER ≠ unfollow
    } catch (e) {
      if (e instanceof MetaError && (e.kind === "token" || e.kind === "rate_limit")) throw e;
      totals.follows = null;
    }
  })();
  await Promise.all([...perMetric, follows]);
  return { totals, notes };
}

/** Variazione netta giornaliera dei follower (ultimi 30 giorni al massimo). */
export async function fetchIgFollowerDeltas(token: string, igId: string, since: string, until: string): Promise<Map<string, number> | null> {
  const from = daysInRange(since, until) > 30 ? addDays(until, -29) : since;
  try {
    const r = await graphGet<InsightResp>(`${igId}/insights`, { metric: "follower_count", period: "day", since: unix(from), until: unix(until, true) }, token);
    const out = new Map<string, number>();
    for (const v of r.data?.[0]?.values ?? []) out.set(v.end_time.slice(0, 10), v.value);
    return out.size ? out : null;
  } catch (e) {
    if (e instanceof MetaError && (e.kind === "token" || e.kind === "rate_limit")) throw e;
    return null;
  }
}

export type IgMedia = {
  id: string; timestamp: string; type: "reel" | "post"; permalink: string | null; thumbnail: string | null;
  reach: number | null; saved: number | null; interactions: number | null; views: number | null;
};

export async function fetchIgMedia(token: string, igId: string, since: string, until: string): Promise<IgMedia[]> {
  const out: IgMedia[] = [];
  let next: string | undefined;
  const sinceTs = Date.parse(since + "T00:00:00Z"); const untilTs = Date.parse(until + "T23:59:59Z");
  type M = { id: string; media_type: string; media_product_type?: string; timestamp: string; permalink?: string; thumbnail_url?: string; media_url?: string };
  outer: for (let i = 0; i < 10; i++) {
    const page: { data?: M[]; paging?: { next?: string } } = await graphGet(next ?? `${igId}/media`, next ? {} : { fields: "id,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url", limit: 50 }, token);
    for (const m of page.data ?? []) {
      const ts = Date.parse(m.timestamp);
      if (ts < sinceTs) break outer; // i media arrivano dal più recente
      if (ts > untilTs) continue;
      if (m.media_product_type === "STORY") continue;
      out.push({ id: m.id, timestamp: m.timestamp, type: m.media_product_type === "REELS" ? "reel" : "post", permalink: m.permalink ?? null, thumbnail: m.thumbnail_url || m.media_url || null, reach: null, saved: null, interactions: null, views: null });
    }
    next = page.paging?.next;
    if (!next) break;
  }
  // Insight per singolo contenuto: 6 richieste alla volta invece di una dopo l'altra.
  let idx = 0;
  const worker = async () => {
    while (idx < out.length) {
      const m = out[idx++]!;
      for (const metrics of ["reach,saved,total_interactions,views", "reach,saved,total_interactions"]) {
        try {
          const r = await graphGet<{ data?: { name: string; values?: { value: number }[] }[] }>(`${m.id}/insights`, { metric: metrics }, token);
          const get = (n: string) => r.data?.find((d) => d.name === n)?.values?.[0]?.value ?? null;
          m.reach = get("reach"); m.saved = get("saved"); m.interactions = get("total_interactions"); m.views = get("views");
          break;
        } catch (e) {
          if (e instanceof MetaError && (e.kind === "token" || e.kind === "rate_limit")) throw e;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, out.length) }, worker));
  return out;
}
