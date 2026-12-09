/** Formattazione italiana deterministica (non dipende dalla ICU del server): 32.114 · € 282,52 · 4,46% */
function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatNumber(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return "—";
  const neg = n < 0 && Math.abs(n) >= 0.5 * Math.pow(10, -decimals);
  const fixed = Math.abs(n).toFixed(decimals);
  const [i = "0", f] = fixed.split(".");
  return (neg ? "-" : "") + group(i) + (f ? "," + f : "");
}

export const formatInt = (n: number) => formatNumber(Math.round(n), 0);
export const formatEuro = (n: number, decimals = 2) => `€ ${formatNumber(n, decimals)}`;
export const formatPercent = (n: number, decimals = 2) => `${formatNumber(n, decimals)}%`;
export const formatRoas = (n: number) => `${formatNumber(n, 2)}x`;
export const formatFrequency = (n: number) => formatNumber(n, 2);

/** +29,3% / -9,3% */
export function formatDeltaPct(pct: number): string {
  const s = formatNumber(Math.abs(pct), 1);
  return `${pct > 0.049 ? "+" : pct < -0.049 ? "-" : ""}${s}%`;
}

/** Compatta per assi dei grafici: 32.114 → "32k", 1.200.000 → "1,2 M". */
export function formatCompact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${formatNumber(n / 1_000_000, 1)} M`;
  if (a >= 10_000) return `${formatNumber(n / 1000, 0)}k`;
  if (a >= 1000) return formatInt(n);
  return formatNumber(n, a < 10 && !Number.isInteger(n) ? 1 : 0);
}
