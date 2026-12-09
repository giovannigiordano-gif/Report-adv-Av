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
  for (const [from, to] of missingRanges(days, have, now, today, 30 * 60_000)) {
    const fetched = await fetchDailyAdRows(token, acct, from, to);
    const byDay = new Map<string, AdRow[]>(eachDay(from, to).map((d) => [d, []]));
    for (const r of fetched) byDay.get(r.date)?.push(r);
    for (const [d, list] of byDay) { await cacheSet(keyOf(d), list, now); cached.set(keyOf(d), { value: list, fetchedAt: now }); }
  }
  const rows = days.flatMap((d) => cached.get(keyOf(d))?.value ?? []);
  const reachFor = async (level: "account" | "campaign" | "adset", s: string, u: string) => {
    const ttl = isClosedPeriod(u, today) ? "forever" : HOUR;
    const obj = await cachedWithTtl<[string, ReachInfo][]>(`reach:${acct}:${level}:${s}:${u}`, ttl, async () => [...(await fetchReach(token, acct, level, s, u))], now);
    return new Map(obj);
  };
  return {
    rows, source: "meta",
    reach: async (s, u) => ({
      account: (await reachFor("account", s, u)).get("account") ?? null,
      campaign: await reachFor("campaign", s, u), adset: await reachFor("adset", s, u),
    }),
    goals: async () => new Map(await cachedWithTtl<[string, string[]][]>(`goals:${acct}`, 12 * HOUR, async () => [...(await fetchAdsetGoals(token, acct))], now)),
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
