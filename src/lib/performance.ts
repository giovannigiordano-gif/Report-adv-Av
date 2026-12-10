import type { Client } from "@/db/schema";
import { addDays, daysInRange, diffDays, previousPeriod, reportKind, todayInRome, type Period, type ReportKind } from "./dates";
import { deltaFor } from "./kpi/definitions";
import { aggregateAds, aggregateCampaigns, bestCpcAd, dailySeries, sumRows, topAds, weeklyTrend, withDerived } from "./kpi/compute";
import type { AdAgg, CampaignAgg, Delta, TrendPoint, Totals } from "./kpi/types";
import { cacheGet, cachedWithTtl, cacheSet, isClosedPeriod } from "./cache";
import { loadAds, requireToken } from "./meta/provider";
import { MetaError } from "./meta/graph";
import { demoIgFollowers, demoIgMedia, demoIgProfile, demoIgTotals, demoProfile } from "./meta/demo";
import { fetchIgAccountTotals, fetchIgFollowerDeltas, fetchIgMedia, fetchIgProfile, type IgMedia, type IgTotals } from "./meta/instagram";

export type FollowerCampaignInfo = { exists: boolean; spend: number; followers: number | null; costPerFollower: number | null; basis: "ads" | "instagram" | null };

export type AdsSection = {
  available: boolean; reason?: string; reasonKind?: string; source?: "demo" | "meta";
  totals: Totals; prev: Totals; deltas: Record<string, Delta | null>;
  campaignCount: number; adsetCount: number; adCount: number;
  campaigns: CampaignAgg[];
  prevCampaigns: Map<string, Totals> | Record<string, Totals>;
  trend: TrendPoint[];       // 8 finestre da 7 giorni terminanti a fine periodo
  daily: TrendPoint[];       // serie giornaliera nel periodo
  topAds: AdAgg[]; topCriterion: "roas" | "clicks"; bestCpc: AdAgg | null;
  followerCampaign: FollowerCampaignInfo;
};

export type Content = { count: number; saved: number | null; interactions: number | null; reach: number | null; views: number | null };
export type IgSection = {
  available: boolean; reason?: string; reasonKind?: string;
  username?: string; pictureUrl?: string | null;
  followers?: { start: number | null; end: number | null; delta: number | null; note?: string };
  account?: { totals: IgTotals; prev: IgTotals; deltas: Record<string, Delta | null>; notes: string[] };
  reels?: Content; posts?: Content; prevReels?: Content; prevPosts?: Content;
  topMedia?: IgMedia[];
};

export type PerformanceData = {
  client: { id: string; name: string; logoData: string | null; coach: { name: string; email: string; phone: string | null } | null; igUsername: string | null };
  period: Period; previous: Period; days: number; kind: ReportKind; generatedAt: string;
  ads: AdsSection; instagram: IgSection;
};

const emptyTotals = (): Totals => withDerived(sumRows([]), null);

function adsError(e: unknown): { reason: string; kind: string } {
  if (e instanceof MetaError) return { reason: e.message, kind: e.kind };
  return { reason: "Errore imprevisto nel recupero dei dati Meta Ads.", kind: "unknown" };
}

async function buildAds(client: Client, period: Period, previous: Period, today: string, now: Date): Promise<AdsSection> {
  const empty: AdsSection = {
    available: false, totals: emptyTotals(), prev: emptyTotals(), deltas: {}, campaignCount: 0, adsetCount: 0, adCount: 0,
    campaigns: [], prevCampaigns: {}, trend: [], daily: [], topAds: [], topCriterion: "clicks", bestCpc: null,
    followerCampaign: { exists: false, spend: 0, followers: null, costPerFollower: null, basis: null },
  };
  if (!client.adAccountId && !client.demoProfile) return { ...empty, reason: "Nessun account pubblicitario collegato a questo cliente.", reasonKind: "not_found" };
  try {
    const trendStart = addDays(period.until, -(8 * 7 - 1));
    const fetchSince = [previous.since, trendStart].sort()[0]!;
    const ads = await loadAds(client, fetchSince, period.until, today, now);
    const curRows = ads.rows.filter((r) => r.date >= period.since && r.date <= period.until);
    const prevRows = ads.rows.filter((r) => r.date >= previous.since && r.date <= previous.until);
    const [curReach, prevReach, goals] = await Promise.all([ads.reach(period.since, period.until), ads.reach(previous.since, previous.until), ads.goals()]);
    const totals = withDerived(sumRows(curRows), curReach.account?.reach ?? null);
    const prev = withDerived(sumRows(prevRows), prevReach.account?.reach ?? null);
    const campaigns = aggregateCampaigns(curRows, curReach, goals);
    const prevCampaigns = Object.fromEntries(aggregateCampaigns(prevRows, prevReach, goals).map((c) => [c.id, c.totals]));
    const adAggs = aggregateAds(curRows);
    const top = topAds(adAggs, 3);
    const best = bestCpcAd(adAggs);
    const thumbIds = [...new Set([...top.ads.map((a) => a.id), ...(best ? [best.id] : [])])];
    const thumbs = await ads.thumbs(thumbIds).catch(() => new Map<string, string>());
    for (const a of [...top.ads, ...(best ? [best] : [])]) a.thumbnailUrl = thumbs.get(a.id) ?? null;

    // Costo per follower: solo se esiste una campagna con obiettivo follower/profilo
    const fc = campaigns.filter((c) => c.isFollowerCampaign);
    const fSpend = fc.reduce((s, c) => s + c.totals.spend, 0);
    const adFollows = fc.reduce((s, c) => s + c.totals.follows, 0);
    const followerCampaign: FollowerCampaignInfo = {
      exists: fc.length > 0, spend: fSpend, followers: adFollows > 0 ? adFollows : null,
      costPerFollower: adFollows > 0 ? fSpend / adFollows : null, basis: adFollows > 0 ? "ads" : null,
    };

    const keys = ["spend", "reach", "impressions", "frequency", "clicks", "ctr", "cpc", "cpm", "purchases", "purchaseValue", "cpa", "roas"] as const;
    const deltas = Object.fromEntries(keys.map((k) => [k, deltaFor(k, totals[k], prev[k])]));
    return {
      available: true, source: ads.source, totals, prev, deltas,
      campaignCount: campaigns.length, adsetCount: campaigns.reduce((s, c) => s + c.adsets.length, 0), adCount: adAggs.length,
      campaigns, prevCampaigns, trend: weeklyTrend(ads.rows, period.until, 8, 7), daily: dailySeries(curRows, period.since, period.until),
      topAds: top.ads, topCriterion: top.criterion, bestCpc: best, followerCampaign,
    };
  } catch (e) {
    return { ...empty, ...(() => { const r = adsError(e); return { reason: r.reason, reasonKind: r.kind }; })() };
  }
}

const sumNullable = (vals: (number | null)[]) => (vals.every((v) => v == null) ? null : vals.reduce<number>((a, b) => a + (b ?? 0), 0));
function contentOf(media: IgMedia[], type: "reel" | "post"): Content {
  const m = media.filter((x) => x.type === type);
  return { count: m.length, saved: sumNullable(m.map((x) => x.saved)), interactions: sumNullable(m.map((x) => x.interactions)), reach: sumNullable(m.map((x) => x.reach)), views: sumNullable(m.map((x) => x.views)) };
}

function igError(e: unknown): { reason: string; kind: string } {
  if (e instanceof MetaError) {
    if (e.kind === "permissions") return { kind: "permissions", reason: "Permessi Instagram mancanti: il token non può leggere gli insight di questo account (servono instagram_basic e instagram_manage_insights e l'account deve essere un profilo professionale collegato al Business Manager)." };
    return { reason: e.message, kind: e.kind };
  }
  return { reason: "Errore imprevisto nel recupero dei dati Instagram.", kind: "unknown" };
}

async function buildInstagram(client: Client, period: Period, previous: Period, today: string, now: Date): Promise<IgSection> {
  const demo = demoProfile(client.demoProfile);
  if (!client.igUserId && !demo) {
    return { available: false, reasonKind: "not_linked", reason: "Nessun account Instagram collegato a questo cliente. L'admin può collegarlo dalla scheda cliente." };
  }
  try {
    let username = client.igUsername ?? undefined, pictureUrl = client.igPictureUrl;
    let totals: IgTotals, prevTotals: IgTotals, notes: string[] = [];
    let media: IgMedia[], prevMedia: IgMedia[];
    let followers: NonNullable<IgSection["followers"]>;
    if (demo) {
      const ig = demoIgProfile(demo); // lancia errore permessi per il profilo "giolia"
      username = ig.username;
      totals = demoIgTotals(demo, period.since, period.until); prevTotals = demoIgTotals(demo, previous.since, previous.until);
      media = demoIgMedia(demo, period.since, period.until); prevMedia = demoIgMedia(demo, previous.since, previous.until);
      const start = demoIgFollowers(demo, addDays(period.since, -1), today), end = demoIgFollowers(demo, period.until, today);
      followers = { start, end, delta: end - start };
    } else {
      const token = await requireToken();
      const ig = client.igUserId!;
      const closed = isClosedPeriod(period.until, today);
      const ttl = closed ? "forever" as const : 3600_000;
      const get = <T,>(k: string, f: () => Promise<T>) => cachedWithTtl<T>(`ig:${ig}:${k}:${period.since}:${period.until}`, ttl, f, now);
      const prevTtl = isClosedPeriod(previous.until, today) ? "forever" as const : 3600_000;
      const lookback = diffDays(today, period.since) <= 29 ? period.since : addDays(today, -29);
      // Le sei richieste sono indipendenti: partono insieme invece di una dopo l'altra.
      const [profile, t, prevT, mediaNow, mediaPrev, deltas] = await Promise.all([
        fetchIgProfile(token, ig),
        get("totals", () => fetchIgAccountTotals(token, ig, period.since, period.until)),
        cachedWithTtl(`ig:${ig}:totals:${previous.since}:${previous.until}`, prevTtl, () => fetchIgAccountTotals(token, ig, previous.since, previous.until), now),
        get("media", () => fetchIgMedia(token, ig, period.since, period.until)),
        cachedWithTtl(`ig:${ig}:media:${previous.since}:${previous.until}`, prevTtl, () => fetchIgMedia(token, ig, previous.since, previous.until), now),
        cachedWithTtl(`ig:${ig}:fdelta:${today}:${lookback}`, 3600_000, async () => { const m = await fetchIgFollowerDeltas(token, ig, lookback, today); return m ? [...m] : null; }, now),
      ]);
      username = profile.username; pictureUrl = profile.pictureUrl ?? pictureUrl;
      totals = t.totals; notes = t.notes; prevTotals = prevT.totals; media = mediaNow; prevMedia = mediaPrev;
      // Follower: snapshot giornalieri in cache + variazioni giornaliere (solo ultimi 30 giorni)
      await cacheSet(`ig:${ig}:followers:${today}`, profile.followersCount, now);
      const dmap = deltas ? new Map(deltas as [string, number][]) : null;
      const snapEnd = (await cacheGet<number>(`ig:${ig}:followers:${period.until}`))?.value ?? null;
      const snapStart = (await cacheGet<number>(`ig:${ig}:followers:${addDays(period.since, -1)}`))?.value ?? null;
      let end: number | null = snapEnd, start: number | null = snapStart, note: string | undefined;
      if (dmap) {
        const after = [...dmap].filter(([d]) => d > period.until).reduce((s, [, v]) => s + v, 0);
        const inside = [...dmap].filter(([d]) => d >= period.since && d <= period.until).reduce((s, [, v]) => s + v, 0);
        if (end == null) end = profile.followersCount - after;
        if (start == null && diffDays(today, period.since) <= 29) start = end - inside;
      }
      if (start == null) note = "Follower a inizio periodo non disponibili: Meta fornisce la variazione giornaliera solo per gli ultimi 30 giorni e non esistono ancora snapshot salvati per quella data.";
      followers = { start, end, delta: start != null && end != null ? end - start : null, note };
    }
    const keys = ["views", "reach", "accounts_engaged", "total_interactions", "profile_links_taps", "follows"] as const;
    const deltas = Object.fromEntries(keys.map((k) => [k, deltaFor("impressions", totals[k] ?? null, prevTotals[k] ?? null)]));
    const topMedia = [...media].sort((a, b) => (b.interactions ?? 0) - (a.interactions ?? 0)).slice(0, 3);
    return {
      available: true, username, pictureUrl, followers,
      account: { totals, prev: prevTotals, deltas, notes },
      reels: contentOf(media, "reel"), posts: contentOf(media, "post"), prevReels: contentOf(prevMedia, "reel"), prevPosts: contentOf(prevMedia, "post"),
      topMedia,
    };
  } catch (e) {
    const r = igError(e);
    return { available: false, reason: r.reason, reasonKind: r.kind, username: client.igUsername ?? undefined };
  }
}

export async function computePerformance(
  client: Client & { coach: { name: string; email: string; phone: string | null } | null },
  period: Period, opts: { today?: string; now?: Date; igClient?: Promise<Client> } = {},
): Promise<PerformanceData> {
  const now = opts.now ?? new Date();
  const today = opts.today ?? todayInRome(now);
  const previous = previousPeriod(period);
  // igClient: il cliente dopo l'eventuale collegamento automatico di Instagram, che si risolve in parallelo ai dati Ads.
  const [ads, instagram] = await Promise.all([
    buildAds(client, period, previous, today, now),
    (opts.igClient ?? Promise.resolve(client)).then((c) => buildInstagram(c, period, previous, today, now)),
  ]);
  return {
    client: { id: client.id, name: client.name, logoData: client.logoData, igUsername: client.igUsername, coach: client.coach ? { name: client.coach.name, email: client.coach.email, phone: client.coach.phone } : null },
    period, previous, days: daysInRange(period.since, period.until), kind: reportKind(period), generatedAt: now.toISOString(), ads, instagram,
  };
}
