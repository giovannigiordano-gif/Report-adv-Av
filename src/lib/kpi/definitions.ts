import type { Delta, Sentiment, Totals } from "./types";
import { formatEuro, formatFrequency, formatInt, formatPercent, formatRoas } from "../format";

/** Cosa significa "meglio" per ogni KPI: guida il colore delle variazioni. */
export type GoodDirection = "up" | "down" | "neutral";

export type KpiDef = {
  key: keyof Totals;
  label: string;
  long: string;
  good: GoodDirection;
  fmt: (v: number) => string;
};

export const KPI: Record<string, KpiDef> = {
  spend: { key: "spend", label: "Spesa", long: "Importo speso", good: "neutral", fmt: (v) => formatEuro(v) },
  reach: { key: "reach", label: "Copertura", long: "Persone raggiunte", good: "up", fmt: formatInt },
  impressions: { key: "impressions", label: "Impressioni", long: "Visualizzazioni totali", good: "up", fmt: formatInt },
  frequency: { key: "frequency", label: "Frequenza", long: "Passaggi medi per persona", good: "neutral", fmt: formatFrequency },
  clicks: { key: "clicks", label: "Click", long: "Click totali", good: "up", fmt: formatInt },
  ctr: { key: "ctr", label: "CTR", long: "Click-through rate", good: "up", fmt: (v) => formatPercent(v) },
  cpc: { key: "cpc", label: "CPC", long: "Costo per click", good: "down", fmt: (v) => formatEuro(v) },
  cpm: { key: "cpm", label: "CPM", long: "Costo per mille impressioni", good: "down", fmt: (v) => formatEuro(v) },
  purchases: { key: "purchases", label: "Acquisti", long: "Acquisti", good: "up", fmt: formatInt },
  purchaseValue: { key: "purchaseValue", label: "Valore acquisti", long: "Valore acquisti", good: "up", fmt: (v) => formatEuro(v) },
  cpa: { key: "cpa", label: "CPA", long: "Costo per acquisto", good: "down", fmt: (v) => formatEuro(v) },
  roas: { key: "roas", label: "ROAS", long: "Ritorno sulla spesa pubblicitaria", good: "up", fmt: formatRoas },
};

const FLAT_THRESHOLD_PCT = 0.5;

export function computeDelta(cur: number | null, prev: number | null, good: GoodDirection): Delta | null {
  if (cur == null || prev == null) return null;
  const abs = cur - prev;
  if (prev === 0) {
    if (cur === 0) return { pct: 0, abs, direction: "flat", sentiment: "neutral" };
    return { pct: null, abs, direction: cur > 0 ? "up" : "down", sentiment: good === "neutral" ? "neutral" : good === "up" ? "good" : "bad" };
  }
  const pct = (abs / Math.abs(prev)) * 100;
  if (Math.abs(pct) < FLAT_THRESHOLD_PCT) return { pct, abs, direction: "flat", sentiment: "neutral" };
  const direction = pct > 0 ? "up" : "down";
  const sentiment: Sentiment = good === "neutral" ? "neutral" : direction === good ? "good" : "bad";
  return { pct, abs, direction, sentiment };
}

export function deltaFor(key: string, cur: number | null, prev: number | null): Delta | null {
  const def = KPI[key];
  return computeDelta(cur, prev, def?.good ?? "neutral");
}
