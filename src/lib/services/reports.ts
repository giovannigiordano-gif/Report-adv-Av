import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { reports, schedules } from "@/db/schema";
import type { Actor } from "../auth";
import { HttpError } from "../auth";
import { generateAnalysis, type AnalysisStyle } from "../analysis";
import { getAnalysis, getReport, requireClient, saveAnalysis } from "../dal";
import { isEmail, sendReportEmail } from "../email";
import { computePerformance, type PerformanceData } from "../performance";
import { renderReportPdf, reportFilename } from "../pdf/render";
import { storePdf, loadPdf } from "../storage";
import { formatEuro, formatInt, formatRoas } from "../format";
import type { Period } from "../dates";

/** Attore interno per i job schedulati (cron): accesso admin, mai esposto a utenti. */
export const SYSTEM_ACTOR: Actor = { id: "00000000-0000-0000-0000-000000000000", role: "admin", name: "Sistema", email: "system@local", phone: null };

export async function ensureAnalysis(actor: Actor, clientId: string, period: Period, data: PerformanceData, opts: { regenerate?: boolean; style?: AnalysisStyle } = {}) {
  if (!opts.regenerate) {
    const saved = await getAnalysis(actor, clientId, period.since, period.until);
    if (saved) return { text: saved.text, source: saved.source as "ai" | "template" | "manual", warning: undefined as string | undefined };
  }
  const gen = await generateAnalysis(data, opts.style);
  await saveAnalysis(actor, clientId, period.since, period.until, gen.text, gen.source);
  return { text: gen.text, source: gen.source, warning: gen.warning };
}

export async function buildReport(actor: Actor, clientId: string, period: Period, opts: {
  trigger: "manual" | "schedule"; scheduleId?: string | null; recipients?: string[]; generateAnalysis?: boolean; analysisOverride?: string;
}) {
  const client = await requireClient(actor, clientId);
  const data = await computePerformance(client, period);
  let analysis: string;
  if (opts.analysisOverride != null) analysis = opts.analysisOverride;
  else if (opts.generateAnalysis === false) analysis = (await getAnalysis(actor, clientId, period.since, period.until))?.text ?? "";
  else analysis = (await ensureAnalysis(actor, clientId, period, data)).text;
  const pdf = await renderReportPdf(data, analysis || "Analisi non disponibile per questo periodo.");
  const filename = reportFilename(client.name, period.since, period.until);
  const stored = await storePdf(filename, pdf);
  const db = await getDb();
  const [row] = await db.insert(reports).values({
    clientId, scheduleId: opts.scheduleId ?? null, since: period.since, until: period.until, filename,
    pdfUrl: stored.pdfUrl, pdfData: stored.pdfData, analysis, trigger: opts.trigger, recipients: opts.recipients ?? [],
    createdBy: actor.id === SYSTEM_ACTOR.id ? null : actor.id,
  }).returning();
  return { report: row!, pdf, data, client };
}

function highlights(data: PerformanceData): string[] {
  const t = data.ads.totals; if (!data.ads.available) return [];
  const out = [`Investimento: ${formatEuro(t.spend)}`, `Click: ${formatInt(t.clicks)}`];
  if (t.purchases > 0 && t.roas != null) out.push(`Acquisti: ${formatInt(t.purchases)} · ROAS ${formatRoas(t.roas)}`);
  return out;
}

export async function deliverReport(actor: Actor, reportId: string, opts: { to?: string[]; ccCoach?: boolean }) {
  const rep = await getReport(actor, reportId);
  if (!rep) throw new HttpError(404, "Report non trovato");
  const client = await requireClient(actor, rep.clientId);
  const to = (opts.to?.length ? opts.to : client.recipients).filter(isEmail);
  const db = await getDb();
  const fail = async (msg: string) => { await db.update(reports).set({ status: "failed", error: msg, recipients: to }).where(eq(reports.id, rep.id)); throw new Error(msg); };
  if (!to.length) await fail("Nessun destinatario configurato per questo cliente.");
  const pdf = await loadPdf(rep);
  if (!pdf) return fail("PDF non trovato nello storage.");
  const data = await computePerformance(client, { since: rep.since, until: rep.until });
  const cc = opts.ccCoach !== false && client.coach?.email && !to.includes(client.coach.email) ? [client.coach.email] : [];
  try {
    await sendReportEmail({ to, cc, clientName: client.name, since: rep.since, until: rep.until, filename: rep.filename, pdf, coach: client.coach, highlights: highlights(data) });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Invio fallito");
  }
  await db.update(reports).set({ status: "sent", sentAt: new Date(), error: null, recipients: [...to, ...cc] }).where(eq(reports.id, rep.id));
  return { to, cc };
}

export async function generateAndSend(actor: Actor, clientId: string, period: Period, opts: { trigger: "manual" | "schedule"; scheduleId?: string | null; to?: string[]; ccCoach?: boolean; generateAnalysis?: boolean }) {
  const { report } = await buildReport(actor, clientId, period, { ...opts, recipients: opts.to });
  await deliverReport(actor, report.id, { to: opts.to, ccCoach: opts.ccCoach });
  return report.id;
}

export async function touchSchedule(id: string, patch: Partial<typeof schedules.$inferInsert>) {
  const db = await getDb();
  await db.update(schedules).set(patch).where(eq(schedules.id, id));
}
