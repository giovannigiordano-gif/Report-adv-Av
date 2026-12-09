/**
 * DATA ACCESS LAYER — tutte le query passano di qui e ricevono l'Actor.
 * Il coach vede SOLO i clienti a lui assegnati: il filtro è applicato lato server in ogni query.
 */
import { and, desc, eq, inArray, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { analyses, clients, reports, schedules, users, type Client } from "@/db/schema";
import { HttpError, type Actor } from "./auth";

const SYSTEM_ID = "00000000-0000-0000-0000-000000000000";

export const clientScope = (a: Actor): SQL | undefined =>
  a.role === "admin" ? undefined : and(eq(clients.coachId, a.id), eq(clients.active, true));

export type ClientWithCoach = Client & { coach: { id: string; name: string; email: string; phone: string | null } | null };

export async function listClients(a: Actor, opts: { includeInactive?: boolean } = {}): Promise<ClientWithCoach[]> {
  const db = await getDb();
  const rows = await db
    .select({ c: clients, coach: { id: users.id, name: users.name, email: users.email, phone: users.phone } })
    .from(clients)
    .leftJoin(users, eq(users.id, clients.coachId))
    .where(and(clientScope(a), a.role === "admin" && !opts.includeInactive ? eq(clients.active, true) : undefined))
    .orderBy(clients.name);
  return rows.map((r) => ({ ...r.c, coach: r.coach?.id ? r.coach : null }));
}

export async function getClient(a: Actor, id: string): Promise<ClientWithCoach | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db
    .select({ c: clients, coach: { id: users.id, name: users.name, email: users.email, phone: users.phone } })
    .from(clients)
    .leftJoin(users, eq(users.id, clients.coachId))
    .where(and(eq(clients.id, id), clientScope(a)))
    .limit(1);
  return r ? { ...r.c, coach: r.coach?.id ? r.coach : null } : null;
}

export async function requireClient(a: Actor, id: string): Promise<ClientWithCoach> {
  const c = await getClient(a, id);
  if (!c) throw new HttpError(404, "Cliente non trovato");
  return c;
}

export async function accessibleClientIds(a: Actor): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select({ id: clients.id }).from(clients).where(clientScope(a));
  return rows.map((r) => r.id);
}

export async function listSchedules(a: Actor, clientId?: string) {
  const db = await getDb();
  const rows = await db
    .select({ s: schedules, clientName: clients.name })
    .from(schedules)
    .innerJoin(clients, eq(clients.id, schedules.clientId))
    .where(and(clientScope(a), clientId ? eq(schedules.clientId, clientId) : undefined))
    .orderBy(clients.name, schedules.name);
  return rows.map((r) => ({ ...r.s, clientName: r.clientName }));
}

export async function getSchedule(a: Actor, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db
    .select({ s: schedules, clientName: clients.name })
    .from(schedules)
    .innerJoin(clients, eq(clients.id, schedules.clientId))
    .where(and(eq(schedules.id, id), clientScope(a)))
    .limit(1);
  return r ? { ...r.s, clientName: r.clientName } : null;
}

const reportCols = {
  id: reports.id, clientId: reports.clientId, scheduleId: reports.scheduleId, since: reports.since, until: reports.until,
  filename: reports.filename, status: reports.status, trigger: reports.trigger, recipients: reports.recipients,
  sentAt: reports.sentAt, error: reports.error, createdAt: reports.createdAt, hasPdf: reports.filename,
};

export async function listReports(a: Actor, opts: { clientId?: string; limit?: number } = {}) {
  const db = await getDb();
  const rows = await db
    .select({ ...reportCols, clientName: clients.name })
    .from(reports)
    .innerJoin(clients, eq(clients.id, reports.clientId))
    .where(and(clientScope(a), opts.clientId ? eq(reports.clientId, opts.clientId) : undefined))
    .orderBy(desc(reports.createdAt))
    .limit(opts.limit ?? 200);
  return rows;
}

export async function getReport(a: Actor, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db
    .select({ r: reports, clientName: clients.name })
    .from(reports)
    .innerJoin(clients, eq(clients.id, reports.clientId))
    .where(and(eq(reports.id, id), clientScope(a)))
    .limit(1);
  return r ? { ...r.r, clientName: r.clientName } : null;
}

export async function getAnalysis(a: Actor, clientId: string, since: string, until: string) {
  const c = await getClient(a, clientId);
  if (!c) return null;
  const db = await getDb();
  const [r] = await db.select().from(analyses)
    .where(and(eq(analyses.clientId, clientId), eq(analyses.since, since), eq(analyses.until, until))).limit(1);
  return r ?? null;
}

export async function saveAnalysis(a: Actor, clientId: string, since: string, until: string, text: string, source: "ai" | "template" | "manual") {
  await requireClient(a, clientId);
  const db = await getDb();
  const by = a.id === SYSTEM_ID ? null : a.id;
  await db.insert(analyses).values({ clientId, since, until, text, source, updatedBy: by })
    .onConflictDoUpdate({ target: [analyses.clientId, analyses.since, analyses.until], set: { text, source, updatedBy: by, updatedAt: new Date() } });
}

export async function listCoaches(a: Actor) {
  if (a.role !== "admin") throw new HttpError(403, "Solo admin");
  const db = await getDb();
  return db.select({ id: users.id, name: users.name, email: users.email, phone: users.phone, role: users.role, active: users.active })
    .from(users).where(inArray(users.role, ["coach"])).orderBy(users.name);
}
