/** Costanti/etichette client-safe (nessun import di DB). */
export const PERIOD_KIND_LABELS = {
  last_7_days: "Ultimi 7 giorni",
  previous_week: "Settimana precedente (lun–dom)",
  last_30_days: "Ultimi 30 giorni",
  previous_month: "Mese precedente",
} as const;

export const describeSchedule = (s: { frequency: "weekly" | "monthly" | "every_n_days"; weekday: number | null; dayOfMonth: number | null; everyNDays: number | null; timeOfDay: string }) => {
  const days = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
  const f = s.frequency === "weekly" ? `ogni ${days[(s.weekday ?? 1) - 1]}` : s.frequency === "monthly" ? `il giorno ${s.dayOfMonth} di ogni mese` : `ogni ${s.everyNDays} giorni`;
  return `${f} alle ${s.timeOfDay} (ora di Roma)`;
};

export const fmtDateTime = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d) : "—";
