import type { Client } from "@/db/schema";
import { addDays, eachDay } from "../dates";
import { cacheGetMany, cacheSet, cachedWithTtl, dayEntryFresh, isClosedPeriod } from "../cache";
import type { AdRow, ReachInfo } from "../kpi/types";
import { getMetaToken } from "../settings";
import { fetchAdsetGoals, fetchDailyAdRows, fetchReach, fetchThumbnails } from "./ads";
import { demoAdRows, demoAdsetGoals, demoProfile, demoReach, demoThumbs } from "./demo";
import { MetaError } from "./graph";

const HOUR = 3600_000;

export async function requireToken(): Promise<string> {
  const { token } = await getMetaToken();
  if (!token) throw new MetaError("token", "Nessun token Meta configurato. L'admin può inserirlo in Impostazioni (o con META_ACCESS_TOKEN).");
  return token;
}

export type AdsData = {
  rows: AdRow[];
  reach: (since: string, until: string) => Promise<{ account: ReachInfo | null; campaign: Map<string, ReachInfo>; adset: Map<string, ReachInfo> }>;
  goals: () => Promise<Map<string, string[]>>;
  thumbs: (adIds: string[]) => Promise<Map<string, string>>;
  source: "demo" | "meta";
};

/** Giorni da scaricare: mancanti o non più freschi; contigui raggruppati in una sola chiamata. */
export function missingRanges(days: string[], have: Map<string, Date>, now: Date, today: string, ttlMs: number): [string, string][] {
  const need = days.filter((d) => { const f = have.get(d); return !f || !dayEntryFresh(d, f, now, ttlMs); });
  const ranges: [string, string][] = [];
  for (const d of need) {
    const last = ranges.at(-1);
    if (last && addDays(last[1], 1) === d) last[1] = d; else ranges.push([d, d]);
  }
  void today;
  return ranges;
}

export async function loadAds(client: Client, since: string, until: string, today: string, now = new Date()): Promise<AdsData> {
  const demo = demoProfile(client.demoProfile);
  if (demo) {
    const rows = demoAdRows(demo, since, until, today);
    return {
      rows, source: "demo",
      reach: async (s, u) => {
        const r = demoAdRows(demo, s, u, today);
        return { account: demoReach(demo, r, "account", s, u).get("account") ?? null, campaign: demoReach(demo, r, "campaign", s, u), adset: demoReach(demo, r, "adset", s, u) };
      },
      goals: async () => demoAdsetGoals(demo),
      thumbs: async (ids) => new Map([...demoThumbs(demo)].filter(([id]) => ids.includes(id))),
    };
  }
  if (!client.adAccountId) throw new MetaError("not_found", "Nessun account pubblicitario collegato a questo cliente.");
  const token = await requireToken();
  const acct = client.adAccountId;
  const lastDay = until > addDays(today, -1) ? addDays(today, -1) : until; // oggi è incompleto: non lo scarichiamo
  const days = lastDay >= since ? eachDay(since, lastDay) : [];
  const keyOf = (d: string) => `ads:${acct}:${d}`;
  const cached = await cacheGetMany<AdRow[]>(days.map(keyOf));
  const have = new Map([...cached].map(([k, v]) => [k.slice(-10), v.fetchedAt]));
  // Gli obiettivi degli adset non dipendono dal periodo: partono subito, in parallelo allo scarico delle righe.
  const goalsP = cachedWithTtl<[string, string[]][]>(`goals:${acct}`, 12 * HOUR, async () => [...(await fetchAdsetGoals(token, acct))], now).then((x) => new Map(x));
  goalsP.catch(() => undefined); // l'errore, se c'è, emerge quando goals() viene atteso
  // Intervalli mancanti spezzati in blocchi da 14 giorni e scaricati in parallelo (max 4 richieste insieme).
  const chunks = missingRanges(days, have, now, today, 30 * 60_000).flatMap(([from, to]) => {
    const ds = eachDay(from, to); const out: [string, string][] = [];
    for (let i = 0; i < ds.length; i += 14) out.push([ds[i]!, ds[Math.min(i + 13, ds.length - 1)]!]);
    return out;
  });
  for (let i = 0; i < chunks.length; i += 4) {
    await Promise.all(chunks.slice(i, i + 4).map(async ([from, to]) => {
      const fetched = await fetchDailyAdRows(token, acct, from, to);
      const byDay = new Map<string, AdRow[]>(eachDay(from, to).map((d) => [d, []]));
      for (const r of fetched) byDay.get(r.date)?.push(r);
      await Promise.all([...byDay].map(async ([d, list]) => { await cacheSet(keyOf(d), list, now); cached.set(keyOf(d), { value: list, fetchedAt: now }); }));
    }));
  }
  const rows = days.flatMap((d) => cached.get(keyOf(d))?.value ?? []);
  const reachFor = async (level: "account" | "campaign" | "adset", s: string, u: string) => {
    const ttl = isClosedPeriod(u, today) ? "forever" : HOUR;
    const obj = await cachedWithTtl<[string, ReachInfo][]>(`reach:${acct}:${level}:${s}:${u}`, ttl, async () => [...(await fetchReach(token, acct, level, s, u))], now);
    return new Map(obj);
  };
  return {
    rows, source: "meta",
    reach: async (s, u) => {
      const [account, campaign, adset] = await Promise.all([reachFor("account", s, u), reachFor("campaign", s, u), reachFor("adset", s, u)]);
      return { account: account.get("account") ?? null, campaign, adset };
    },
    goals: () => goalsP,
    thumbs: async (ids) => {
      const out = new Map<string, string>();
      const missing: string[] = [];
      for (const id of ids) {
        const hit = (await cacheGetMany<string>([`thumb:${id}`])).get(`thumb:${id}`);
        if (hit && now.getTime() - hit.fetchedAt.getTime() < 12 * HOUR) out.set(id, hit.value); else missing.push(id);
      }
      if (missing.length) {
        const fetched = await fetchThumbnails(token, missing).catch(() => new Map<string, string>());
        for (const [id, url] of fetched) { out.set(id, url); await cacheSet(`thumb:${id}`, url, now); }
      }
      return out;
    },
  };
}
