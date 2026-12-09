/**
 * Dati DEMO deterministici (nessuna chiamata a Meta). Il profilo "giolia" riproduce i numeri del report
 * di esempio (30 nov – 6 dic 2026) per l'ultima settimana completa; le settimane precedenti seguono
 * l'andamento mostrato nel report. I dati si "ancorano" alla data odierna, così la demo è sempre attuale.
 */
import { addDays, diffDays, eachDay, isoWeekday } from "../dates";
import type { AdRow, ReachInfo } from "../kpi/types";
import type { IgMedia, IgTotals } from "./instagram";
import { MetaError } from "./graph";

type AdSpec = { id: string; name: string; share: number; purchaseShare: number; thumb: string };
type AdsetSpec = { id: string; name: string; ads: AdSpec[] };
type CampSpec = {
  id: string; name: string; objective: string; goals?: string[];
  imprShare: number; clickShare: number; spendShare: number;
  purchasesPerEuro: number; valuePerPurchase: number; followsPerEuro?: number; freqBase: number;
  adsets: AdsetSpec[];
};
type Week = { impr: number; clicks: number; spend: number; pf: number }; // pf = fattore acquisti

export type DemoProfile = {
  key: string; account: { id: string; name: string };
  weeks: Week[];       // indici da -7 (più vecchia) a 0 (ultima settimana completa)
  camps: CampSpec[];
  accountFreq7: number;
  ig: "unavailable" | { followers: number; weeklyGrowth: number; username: string };
};

const GIOLIA: DemoProfile = {
  key: "giolia",
  account: { id: "demo_giolia", name: "Giolia Project Account" },
  accountFreq7: 32114 / 10983,
  weeks: [
    { impr: 52000, clicks: 2490, spend: 398.0, pf: 0.8 },
    { impr: 50000, clicks: 2410, spend: 385.0, pf: 0.85 },
    { impr: 41500, clicks: 2000, spend: 322.0, pf: 0.9 },
    { impr: 36000, clicks: 1700, spend: 280.0, pf: 0.9 },
    { impr: 31500, clicks: 1550, spend: 236.3, pf: 0.95 }, // CPM 7,50 · CTR 4,92%
    { impr: 28800, clicks: 1190, spend: 239.0, pf: 0.95 }, // CPM 8,30 · CTR 4,13%
    { impr: 27262, clicks: 1178, spend: 274.3, pf: 0.82 }, // CPM 10,06 · CTR 4,32%
    { impr: 32114, clicks: 1432, spend: 282.52, pf: 1 },   // report di esempio
  ],
  camps: [
    {
      id: "demo_c1", name: "VENDITE MAGGIO/GIUGNO", objective: "OUTCOME_SALES",
      imprShare: 14101 / 32114, clickShare: 490 / 1432, spendShare: 141.61 / 282.52,
      purchasesPerEuro: 24 / 141.61, valuePerPurchase: 560 / 24, freqBase: 3.1,
      adsets: [{ id: "demo_s1", name: "ADS- SET2", ads: [
        { id: "demo_a1", name: "Reel Saldi Inverno", share: 0.62, purchaseShare: 15 / 24, thumb: "/demo/ad-1.png" },
        { id: "demo_a2", name: "Carosello Nuova Collezione", share: 0.38, purchaseShare: 9 / 24, thumb: "/demo/ad-2.png" },
      ] }],
    },
    {
      id: "demo_c2", name: "DPA SITO", objective: "OUTCOME_SALES",
      imprShare: 10711 / 32114, clickShare: 452 / 1432, spendShare: 106.27 / 282.52,
      purchasesPerEuro: 15 / 106.27, valuePerPurchase: 296 / 15, freqBase: 2.8,
      adsets: [{ id: "demo_s2", name: "Nuovo gruppo di inserzioni", ads: [
        { id: "demo_a3", name: "DPA Catalogo Completo", share: 0.65, purchaseShare: 10 / 15, thumb: "/demo/ad-3.png" },
        { id: "demo_a4", name: "DPA Best Seller", share: 0.35, purchaseShare: 5 / 15, thumb: "/demo/ad-4.png" },
      ] }],
    },
    {
      id: "demo_c3", name: "TRAFFICO NUOVO", objective: "OUTCOME_TRAFFIC",
      imprShare: 7302 / 32114, clickShare: 490 / 1432, spendShare: 34.64 / 282.52,
      purchasesPerEuro: 0, valuePerPurchase: 0, freqBase: 2.6,
      adsets: [{ id: "demo_s3", name: "Nuovo gruppo di inserzioni per il traffico verso il sito", ads: [
        { id: "demo_a5", name: "Nuova inserzione Traffico", share: 1, purchaseShare: 0, thumb: "/demo/ad-5.png" },
      ] }],
    },
  ],
  ig: "unavailable",
};

const AURORA: DemoProfile = {
  key: "aurora",
  account: { id: "demo_aurora", name: "Boutique Aurora" },
  accountFreq7: 3.4,
  weeks: [
    { impr: 61000, clicks: 1280, spend: 590, pf: 0.9 },
    { impr: 64000, clicks: 1400, spend: 610, pf: 0.95 },
    { impr: 70000, clicks: 1500, spend: 640, pf: 1.0 },
    { impr: 68000, clicks: 1450, spend: 635, pf: 1.0 },
    { impr: 73500, clicks: 1620, spend: 660, pf: 1.05 },
    { impr: 77000, clicks: 1700, spend: 690, pf: 1.05 },
    { impr: 81000, clicks: 1780, spend: 700, pf: 1.1 },
    { impr: 86500, clicks: 1990, spend: 720, pf: 1.15 },
  ],
  camps: [
    {
      id: "demo_c11", name: "CONVERSIONI NEW IN", objective: "OUTCOME_SALES",
      imprShare: 0.5, clickShare: 0.52, spendShare: 0.55, purchasesPerEuro: 0.052, valuePerPurchase: 86, freqBase: 3.6,
      adsets: [{ id: "demo_s11", name: "Donna 25-45 · Italia", ads: [
        { id: "demo_a11", name: "Video Lookbook Primavera", share: 0.55, purchaseShare: 0.6, thumb: "/demo/ad-2.png" },
        { id: "demo_a12", name: "Foto Giacca Camel", share: 0.45, purchaseShare: 0.4, thumb: "/demo/ad-1.png" },
      ] }],
    },
    {
      id: "demo_c12", name: "RETARGETING CARRELLO", objective: "OUTCOME_SALES",
      imprShare: 0.22, clickShare: 0.2, spendShare: 0.2, purchasesPerEuro: 0.07, valuePerPurchase: 74, freqBase: 4.2,
      adsets: [{ id: "demo_s12", name: "Visitatori 14 giorni", ads: [
        { id: "demo_a13", name: "Dynamic Ads Carrello", share: 1, purchaseShare: 1, thumb: "/demo/ad-3.png" },
      ] }],
    },
    {
      id: "demo_c13", name: "FOLLOWER INSTAGRAM", objective: "OUTCOME_ENGAGEMENT", goals: ["PROFILE_VISIT"],
      imprShare: 0.28, clickShare: 0.28, spendShare: 0.25, purchasesPerEuro: 0, valuePerPurchase: 0, followsPerEuro: 0.42, freqBase: 2.9,
      adsets: [{ id: "demo_s13", name: "Interessi moda · Profilo", ads: [
        { id: "demo_a14", name: "Reel Dietro le quinte", share: 1, purchaseShare: 0, thumb: "/demo/ad-4.png" },
      ] }],
    },
  ],
  ig: { followers: 4820, weeklyGrowth: 64, username: "boutique.aurora" },
};

export const DEMO_PROFILES: Record<string, DemoProfile> = { giolia: GIOLIA, aurora: AURORA };

export function demoProfile(key: string | null | undefined): DemoProfile | null {
  return key ? DEMO_PROFILES[key] ?? null : null;
}

/** Sunday più recente strettamente prima di `today` (= fine dell'ultima settimana completa). */
const anchorEnd = (today: string) => { let d = addDays(today, -1); while (isoWeekday(d) !== 7) d = addDays(d, -1); return d; };

function weekFor(p: DemoProfile, date: string, today: string): Week {
  const end = anchorEnd(today);
  const idx = Math.floor((diffDays(date, addDays(end, -6))) / 7); // 0 = ultima settimana completa
  if (idx >= 1) { const w = p.weeks.at(-1)!; return { impr: w.impr * 1.04, clicks: w.clicks * 1.04, spend: w.spend * 1.03, pf: w.pf }; }
  const i = p.weeks.length - 1 + idx;
  if (i >= 0) return p.weeks[i]!;
  const first = p.weeks[0]!; const k = -i;
  return { impr: first.impr * (1 + 0.02 * k), clicks: first.clicks * (1 + 0.02 * k), spend: first.spend * (1 + 0.015 * k), pf: first.pf };
}

const DAY_W = [0.15, 0.14, 0.13, 0.13, 0.14, 0.16, 0.15];
const wobble = (seed: string) => { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Distribuisce un totale settimanale sui 7 giorni mantenendo l'esatta somma sull'intera settimana. */
function dayShare(total: number, date: string, integer: boolean): number {
  const wd = isoWeekday(date) - 1;
  const parts = DAY_W.map((w) => (integer ? Math.floor(total * w) : r2(total * w)));
  if (wd !== 6) return parts[wd]!;
  const rest = parts.slice(0, 6).reduce((a, b) => a + b, 0);
  return integer ? Math.round(total) - rest : r2(total - rest);
}

export function demoAdRows(p: DemoProfile, since: string, until: string, today: string): AdRow[] {
  const rows: AdRow[] = [];
  for (const date of eachDay(since, until)) {
    if (date >= today) continue;
    const w = weekFor(p, date, today);
    for (const c of p.camps) {
      const impr = w.impr * c.imprShare, clicks = w.clicks * c.clickShare, spend = w.spend * c.spendShare;
      const purchasesWeek = c.purchasesPerEuro > 0 ? Math.round(spend * c.purchasesPerEuro * w.pf) : 0;
      const valueWeek = purchasesWeek * c.valuePerPurchase;
      const followsWeek = c.followsPerEuro ? Math.round(spend * c.followsPerEuro) : 0;
      for (const s of c.adsets) for (const a of s.ads) {
        const day = (tot: number, int: boolean) => dayShare(tot, date, int);
        const impressions = day(Math.round(impr * a.share), true);
        const adClicks = day(Math.round(clicks * a.share), true);
        const adSpend = day(r2(spend * a.share), false);
        const purchases = Math.round(purchasesWeek * a.purchaseShare);
        const purchasesDay = purchases > 0 ? day(purchases, true) : 0;
        const value = purchasesDay > 0 ? r2(purchasesDay * (valueWeek / Math.max(1, purchasesWeek)) * (c.purchasesPerEuro ? 1 : 0)) : 0;
        rows.push({
          date, campaignId: c.id, campaignName: c.name, objective: c.objective,
          adsetId: s.id, adsetName: s.name, adId: a.id, adName: a.name,
          spend: adSpend, impressions, clicks: adClicks, linkClicks: Math.round(adClicks * 0.82),
          purchases: purchasesDay, purchaseValue: value,
          follows: followsWeek ? day(Math.round(followsWeek * a.share), true) : 0,
        });
      }
    }
  }
  return rows;
}

export function demoReach(p: DemoProfile, rows: AdRow[], level: "account" | "campaign" | "adset", since: string, until: string): Map<string, ReachInfo> {
  const n = diffDays(until, since) + 1;
  const scale = Math.pow(n / 7, 0.55);
  const out = new Map<string, ReachInfo>();
  const groups = new Map<string, number>();
  const freqOf = new Map<string, number>();
  for (const r of rows) {
    const key = level === "account" ? "account" : level === "campaign" ? r.campaignId : r.adsetId;
    groups.set(key, (groups.get(key) ?? 0) + r.impressions);
    const camp = p.camps.find((c) => c.id === r.campaignId);
    freqOf.set(key, level === "account" ? p.accountFreq7 : camp?.freqBase ?? 3);
  }
  for (const [k, impr] of groups) {
    const f = 1 + (freqOf.get(k)! - 1) * scale;
    out.set(k, { reach: Math.round(impr / f), frequency: f });
  }
  return out;
}

export const demoAdsetGoals = (p: DemoProfile) => new Map(p.camps.filter((c) => c.goals).map((c) => [c.id, c.goals!]));
export const demoThumbs = (p: DemoProfile) => new Map(p.camps.flatMap((c) => c.adsets.flatMap((s) => s.ads.map((a) => [a.id, a.thumb] as const))));

// ───── Instagram demo ─────
export function demoIgProfile(p: DemoProfile) {
  if (p.ig === "unavailable") {
    throw new MetaError("permissions", "Permessi mancanti: il token non ha il permesso instagram_manage_insights per questo account Instagram, oppure l'account non è un profilo professionale collegato.", 10);
  }
  return p.ig;
}

export function demoIgFollowers(p: DemoProfile, date: string, today: string): number {
  const ig = demoIgProfile(p);
  const weeksBack = diffDays(today, date) / 7;
  return Math.round(ig.followers - ig.weeklyGrowth * weeksBack);
}

export function demoIgTotals(p: DemoProfile, since: string, until: string): IgTotals {
  demoIgProfile(p);
  const n = diffDays(until, since) + 1;
  const k = n / 7;
  return {
    views: Math.round(18400 * k * (0.9 + 0.2 * wobble(since))), reach: Math.round(6200 * Math.pow(k, 0.8)),
    accounts_engaged: Math.round(540 * k), total_interactions: Math.round(1180 * k), profile_links_taps: Math.round(86 * k),
    follows: Math.round(78 * k), unfollows: Math.round(14 * k),
  };
}

export function demoIgMedia(p: DemoProfile, since: string, until: string): IgMedia[] {
  demoIgProfile(p);
  const out: IgMedia[] = [];
  for (const d of eachDay(since, until)) {
    const h = wobble(p.key + d);
    if (h < 0.42) {
      const reel = h < 0.18;
      out.push({
        id: `demo_m_${d}`, timestamp: `${d}T10:30:00Z`, type: reel ? "reel" : "post", permalink: null, thumbnail: null,
        reach: Math.round((reel ? 2600 : 1250) * (0.7 + h * 2)), saved: Math.round((reel ? 48 : 21) * (0.6 + h * 2)),
        interactions: Math.round((reel ? 210 : 96) * (0.6 + h * 2)), views: Math.round((reel ? 5400 : 1900) * (0.7 + h * 2)),
      });
    }
  }
  return out;
}
