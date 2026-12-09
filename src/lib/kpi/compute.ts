import { addDays, formatDateShort } from "../dates";
import type { AdAgg, AdRow, AdsetAgg, Base, CampaignAgg, ReachInfo, Totals, TrendPoint } from "./types";

export const emptyBase = (): Base => ({ spend: 0, impressions: 0, clicks: 0, linkClicks: 0, purchases: 0, purchaseValue: 0, follows: 0 });

export function sumRows(rows: AdRow[]): Base {
  const b = emptyBase();
  for (const r of rows) {
    b.spend += r.spend; b.impressions += r.impressions; b.clicks += r.clicks; b.linkClicks += r.linkClicks;
    b.purchases += r.purchases; b.purchaseValue += r.purchaseValue; b.follows += r.follows;
  }
  return b;
}

const div = (a: number, b: number) => (b > 0 ? a / b : null);

/** Aggiunge le metriche derivate. `reach` non è additivo: va passato dal periodo intero. */
export function withDerived(b: Base, reach: number | null = null): Totals {
  return {
    ...b,
    reach,
    frequency: reach && reach > 0 ? b.impressions / reach : null,
    ctr: div(b.clicks * 100, b.impressions),
    cpc: div(b.spend, b.clicks),
    cpm: div(b.spend * 1000, b.impressions),
    // CPA/ROAS solo se ci sono acquisti tracciati: mai "0,0x" finto
    cpa: b.purchases > 0 ? div(b.spend, b.purchases) : null,
    roas: b.purchaseValue > 0 && b.spend > 0 ? b.purchaseValue / b.spend : null,
  };
}

/** Obiettivi che puntano a follower / visite al profilo. */
export function isFollowerObjective(objective: string | null | undefined, optimizationGoals: string[] = []): boolean {
  const goals = ["PAGE_LIKES", "PROFILE_VISIT", "PROFILE_AND_PAGE_ENGAGEMENT", "INSTAGRAM_PROFILE_VISIT", "FOLLOWERS"];
  if (optimizationGoals.some((g) => goals.includes(g))) return true;
  return !!objective && ["PAGE_LIKES", "OUTCOME_FOLLOWERS", "PROFILE_VISIT"].includes(objective);
}

export function aggregateCampaigns(
  rows: AdRow[],
  reach: { campaign: Map<string, ReachInfo>; adset: Map<string, ReachInfo> } = { campaign: new Map(), adset: new Map() },
  optimizationGoals: Map<string, string[]> = new Map(), // campaignId → goals
): CampaignAgg[] {
  const byCamp = new Map<string, AdRow[]>();
  for (const r of rows) (byCamp.get(r.campaignId) ?? byCamp.set(r.campaignId, []).get(r.campaignId)!).push(r);
  const out: CampaignAgg[] = [];
  for (const [id, crows] of byCamp) {
    const byAdset = new Map<string, AdRow[]>();
    for (const r of crows) (byAdset.get(r.adsetId) ?? byAdset.set(r.adsetId, []).get(r.adsetId)!).push(r);
    const adsets: AdsetAgg[] = [...byAdset].map(([aid, arows]) => ({
      id: aid, name: arows[0]!.adsetName, totals: withDerived(sumRows(arows), reach.adset.get(aid)?.reach ?? null),
    })).sort((a, b) => b.totals.spend - a.totals.spend);
    out.push({
      id, name: crows[0]!.campaignName, objective: crows[0]!.objective,
      totals: withDerived(sumRows(crows), reach.campaign.get(id)?.reach ?? null),
      adsets,
      isFollowerCampaign: isFollowerObjective(crows[0]!.objective, optimizationGoals.get(id)),
    });
  }
  return out.sort((a, b) => b.totals.spend - a.totals.spend);
}

export function aggregateAds(rows: AdRow[]): AdAgg[] {
  const by = new Map<string, AdRow[]>();
  for (const r of rows) (by.get(r.adId) ?? by.set(r.adId, []).get(r.adId)!).push(r);
  return [...by].map(([id, rs]) => ({
    id, name: rs[0]!.adName, adsetName: rs[0]!.adsetName, campaignName: rs[0]!.campaignName,
    totals: withDerived(sumRows(rs)), thumbnailUrl: null,
  }));
}

/** Top inserzioni: per acquisti/ROAS se ci sono conversioni, altrimenti per click. */
export function topAds(ads: AdAgg[], n = 3): { ads: AdAgg[]; criterion: "roas" | "clicks" } {
  const withPurchases = ads.filter((a) => a.totals.purchases > 0);
  if (withPurchases.length >= 1) {
    const sorted = [...withPurchases].sort((a, b) => (b.totals.purchaseValue - a.totals.purchaseValue) || (b.totals.purchases - a.totals.purchases));
    return { ads: sorted.slice(0, n), criterion: "roas" };
  }
  return { ads: [...ads].sort((a, b) => b.totals.clicks - a.totals.clicks).slice(0, n), criterion: "clicks" };
}

/** Miglior CPC tra le inserzioni con almeno 20 click e spesa > 0. */
export function bestCpcAd(ads: AdAgg[]): AdAgg | null {
  const ok = ads.filter((a) => a.totals.clicks >= 20 && a.totals.cpc != null);
  return ok.sort((a, b) => a.totals.cpc! - b.totals.cpc!)[0] ?? null;
}

/** Finestre consecutive da `bucketDays`, l'ultima termina in `until`. */
export function weeklyTrend(rows: AdRow[], until: string, buckets = 8, bucketDays = 7): TrendPoint[] {
  const out: TrendPoint[] = [];
  for (let i = buckets - 1; i >= 0; i--) {
    const end = addDays(until, -i * bucketDays);
    const start = addDays(end, -(bucketDays - 1));
    const inRange = rows.filter((r) => r.date >= start && r.date <= end);
    out.push({ start, end, label: formatDateShort(start), ...withDerived(sumRows(inRange)) });
  }
  return out;
}

export function dailySeries(rows: AdRow[], since: string, until: string): TrendPoint[] {
  const byDate = new Map<string, AdRow[]>();
  for (const r of rows) (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r);
  const out: TrendPoint[] = [];
  for (let d = since; d <= until; d = addDays(d, 1)) {
    out.push({ start: d, end: d, label: formatDateShort(d), ...withDerived(sumRows(byDate.get(d) ?? [])) });
  }
  return out;
}
