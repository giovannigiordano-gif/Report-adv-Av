import { and, eq, isNotNull, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { schedules, type Schedule } from "@/db/schema";
import { addDays, diffDays, endOfMonth, isoWeekday, lastDayOfMonthNum, parts, previousPeriod, romeDateOf, romeLocalToUtc, startOfMonth, type Period } from "../dates";
import { buildReport, deliverReport, SYSTEM_ACTOR, touchSchedule } from "./reports";
import { getClient } from "../dal";

export type ScheduleInput = Pick<Schedule, "frequency" | "weekday" | "dayOfMonth" | "everyNDays" | "anchorDate" | "timeOfDay">;

export function validateSchedule(s: Partial<ScheduleInput>): string | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.timeOfDay ?? "")) return "Orario non valido (usa HH:MM).";
  if (s.frequency === "weekly" && !(s.weekday && s.weekday >= 1 && s.weekday <= 7)) return "Scegli il giorno della settimana.";
  if (s.frequency === "monthly" && !(s.dayOfMonth && s.dayOfMonth >= 1 && s.dayOfMonth <= 31)) return "Scegli il giorno del mese (1-31).";
  if (s.frequency === "every_n_days" && !(s.everyNDays && s.everyNDays >= 1 && s.everyNDays <= 365)) return "Inserisci ogni quanti giorni (1-365).";
  return null;
}

/** Prossima esecuzione STRETTAMENTE successiva a `after`, calcolata nel fuso Europe/Rome. */
export function computeNextRun(s: ScheduleInput, after: Date): Date {
  const startDay = romeDateOf(after);
  for (let i = 0; i < 800; i++) {
    const day = addDays(startDay, i);
    let match = false;
    if (s.frequency === "weekly") match = isoWeekday(day) === s.weekday;
    else if (s.frequency === "monthly") {
      const p = parts(day);
      match = p.d === Math.min(s.dayOfMonth!, lastDayOfMonthNum(p.y, p.m));
    } else {
      const anchor = s.anchorDate ?? startDay;
      const n = diffDays(day, anchor);
      match = n >= 0 && n % s.everyNDays! === 0;
    }
    if (!match) continue;
    const at = romeLocalToUtc(day, s.timeOfDay);
    if (at.getTime() > after.getTime()) return at;
  }
  throw new Error("Impossibile calcolare la prossima esecuzione");
}

export { PERIOD_KIND_LABELS, describeSchedule } from "../schedule-labels";

/** Periodo del report per una schedulazione eseguita nel giorno (Roma) `runDate`. */
export function resolveSchedulePeriod(kind: Schedule["periodKind"], runDate: string): Period {
  const end = addDays(runDate, -1);
  switch (kind) {
    case "last_7_days": return { since: addDays(end, -6), until: end };
    case "last_30_days": return { since: addDays(end, -29), until: end };
    case "previous_week": { const mon = addDays(runDate, -(isoWeekday(runDate) - 1) - 7); return { since: mon, until: addDays(mon, 6) }; }
    case "previous_month": { const prev = addDays(startOfMonth(runDate), -1); return { since: startOfMonth(prev), until: endOfMonth(prev) }; }
  }
}

const MAX_RETRIES = 2;
const RETRY_MINUTES = 30;

export type DispatchResult = { id: string; client: string; status: "sent" | "failed" | "skipped"; error?: string };

/**
 * Esegue le schedulazioni scadute. Ogni schedulazione viene "reclamata" con un UPDATE condizionato su
 * next_run_at (compare-and-set): anche con più invocazioni concorrenti del cron un report parte una sola volta.
 */
export async function dispatchDueSchedules(now = new Date(), limit = 10): Promise<DispatchResult[]> {
  const db = await getDb();
  const due = await db.select().from(schedules)
    .where(and(eq(schedules.active, true), isNotNull(schedules.nextRunAt), lte(schedules.nextRunAt, now))).limit(limit);
  const results: DispatchResult[] = [];
  for (const s of due) {
    const slot = s.nextRunAt!;
    const [claimed] = await db.update(schedules)
      .set({ nextRunAt: computeNextRun(s, now), lastRunAt: now })
      .where(and(eq(schedules.id, s.id), eq(schedules.nextRunAt, slot))).returning();
    if (!claimed) { results.push({ id: s.id, client: s.clientId, status: "skipped" }); continue; }
    const client = await getClient(SYSTEM_ACTOR, s.clientId);
    if (!client || !client.active) { await touchSchedule(s.id, { lastStatus: "skipped", lastError: "Cliente disattivato o eliminato" }); results.push({ id: s.id, client: s.clientId, status: "skipped" }); continue; }
    try {
      const period = resolveSchedulePeriod(s.periodKind, romeDateOf(slot));
      const to = s.recipients.length ? s.recipients : client.recipients;
      const { report } = await buildReport(SYSTEM_ACTOR, s.clientId, period, { trigger: "schedule", scheduleId: s.id, recipients: to, generateAnalysis: s.generateAnalysis });
      await deliverReport(SYSTEM_ACTOR, report.id, { to, ccCoach: s.ccCoach });
      await touchSchedule(s.id, { lastStatus: "sent", lastError: null, retryCount: 0 });
      results.push({ id: s.id, client: client.name, status: "sent" });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Errore sconosciuto";
      const retry = s.retryCount < MAX_RETRIES;
      await touchSchedule(s.id, {
        lastStatus: "failed", lastError: msg, retryCount: retry ? s.retryCount + 1 : 0,
        nextRunAt: retry ? new Date(now.getTime() + RETRY_MINUTES * 60_000) : computeNextRun(s, now),
      });
      results.push({ id: s.id, client: client.name, status: "failed", error: msg });
    }
  }
  return results;
}
