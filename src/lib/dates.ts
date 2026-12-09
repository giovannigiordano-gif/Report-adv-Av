/** Utilità di date su stringhe "YYYY-MM-DD" (fuso Europe/Rome). Nessuna dipendenza dal fuso del server. */
export const TZ = "Europe/Rome";

export const MONTHS_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export const MONTHS_SHORT_IT = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export const WEEKDAYS_IT = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];

const pad = (n: number) => String(n).padStart(2, "0");
export const isDateStr = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
const toUTC = (s: string) => new Date(s + "T00:00:00Z");
const fromUTC = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

export function todayInRome(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parts; // en-CA → YYYY-MM-DD
}

export const addDays = (s: string, n: number) => { const d = toUTC(s); d.setUTCDate(d.getUTCDate() + n); return fromUTC(d); };
export const diffDays = (a: string, b: string) => Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86400_000);
/** Giorni inclusi nell'intervallo. */
export const daysInRange = (since: string, until: string) => diffDays(until, since) + 1;
/** 1 = lunedì … 7 = domenica */
export const isoWeekday = (s: string) => { const d = toUTC(s).getUTCDay(); return d === 0 ? 7 : d; };
export const startOfMonth = (s: string) => s.slice(0, 8) + "01";
export const endOfMonth = (s: string) => { const d = toUTC(s); return fromUTC(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))); };
export const lastDayOfMonthNum = (year: number, month1: number) => new Date(Date.UTC(year, month1, 0)).getUTCDate();
export const parts = (s: string) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) });

export function eachDay(since: string, until: string): string[] {
  const out: string[] = [];
  for (let d = since; d <= until; d = addDays(d, 1)) out.push(d);
  return out;
}

export type Period = { since: string; until: string };
export type PeriodPreset = "last_7" | "last_30" | "this_month" | "last_month" | "custom";

export const PRESET_LABELS: Record<PeriodPreset, string> = {
  last_7: "Ultimi 7 giorni",
  last_30: "Ultimi 30 giorni",
  this_month: "Mese corrente",
  last_month: "Mese precedente",
  custom: "Intervallo personalizzato",
};

/** Ultimo giorno "chiuso" = ieri. */
export const lastClosedDay = (today: string) => addDays(today, -1);

export function resolvePreset(preset: PeriodPreset, today: string, custom?: Partial<Period>): Period {
  const end = lastClosedDay(today);
  switch (preset) {
    case "last_7": return { since: addDays(end, -6), until: end };
    case "last_30": return { since: addDays(end, -29), until: end };
    case "this_month": {
      const since = startOfMonth(today);
      return { since, until: end < since ? today : end };
    }
    case "last_month": {
      const prev = addDays(startOfMonth(today), -1);
      return { since: startOfMonth(prev), until: prev };
    }
    case "custom": {
      const since = custom?.since && isDateStr(custom.since) ? custom.since : addDays(end, -6);
      let until = custom?.until && isDateStr(custom.until) ? custom.until : end;
      if (until < since) until = since;
      if (until > today) until = today;
      return { since: since > until ? until : since, until };
    }
  }
}

/** Periodo precedente di pari durata, immediatamente prima. */
export function previousPeriod(p: Period): Period {
  const n = daysInRange(p.since, p.until);
  return { since: addDays(p.since, -n), until: addDays(p.since, -1) };
}

export function parsePeriodParams(sp: { periodo?: string; da?: string; a?: string }, today: string): { preset: PeriodPreset; period: Period } {
  const preset = (["last_7", "last_30", "this_month", "last_month", "custom"] as const).find((p) => p === sp.periodo) ?? "last_7";
  return { preset, period: resolvePreset(preset, today, { since: sp.da, until: sp.a }) };
}

/** "30 novembre – 6 dicembre 2026", "1 – 7 dicembre 2026", "30 dicembre 2026 – 5 gennaio 2027", "6 dicembre 2026". */
export function formatRange(since: string, until: string): string {
  const a = parts(since), b = parts(until);
  if (since === until) return `${a.d} ${MONTHS_IT[a.m - 1]} ${a.y}`;
  if (a.y === b.y && a.m === b.m) return `${a.d} – ${b.d} ${MONTHS_IT[b.m - 1]} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${MONTHS_IT[a.m - 1]} – ${b.d} ${MONTHS_IT[b.m - 1]} ${b.y}`;
  return `${a.d} ${MONTHS_IT[a.m - 1]} ${a.y} – ${b.d} ${MONTHS_IT[b.m - 1]} ${b.y}`;
}

export function formatDateLong(s: string): string { const p = parts(s); return `${p.d} ${MONTHS_IT[p.m - 1]} ${p.y}`; }
export function formatDateShort(s: string): string { const p = parts(s); return `${p.d} ${MONTHS_SHORT_IT[p.m - 1]}`; }
export function formatDateNumeric(s: string): string { const p = parts(s); return `${pad(p.d)}/${pad(p.m)}/${p.y}`; }

export type ReportKind = "weekly" | "monthly" | "custom";
export function reportKind(p: Period): ReportKind {
  const n = daysInRange(p.since, p.until);
  if (n === 7) return "weekly";
  if (p.since === startOfMonth(p.since) && p.until === endOfMonth(p.since)) return "monthly";
  return "custom";
}

/** Sottotitolo dinamico per copertina/intestazioni. */
export function periodSubtitle(p: Period): string {
  const n = daysInRange(p.since, p.until);
  const kind = reportKind(p);
  const label = kind === "weekly" ? "Report settimanale" : kind === "monthly" ? "Report mensile" : "Report personalizzato";
  return `${label} · ${formatRange(p.since, p.until)} · ${n} ${n === 1 ? "giorno" : "giorni"}`;
}

/** Istante UTC corrispondente a una data+ora locale Europe/Rome. */
export function romeLocalToUtc(date: string, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const { y, m: mo, d } = parts(date);
  const guess = Date.UTC(y, mo - 1, d, h ?? 0, m ?? 0);
  // offset di Roma in quell'istante (1h inverno / 2h estate), cercato iterando
  for (const off of [1, 2]) {
    const t = guess - off * 3600_000;
    const back = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t));
    const g = (k: string) => back.find((x) => x.type === k)?.value ?? "";
    if (`${g("year")}-${g("month")}-${g("day")}` === date && +g("hour") === (h ?? 0) && +g("minute") === (m ?? 0)) return new Date(t);
  }
  return new Date(guess - 3600_000);
}

export function romeDateOf(instant: Date): string { return todayInRome(instant); }
