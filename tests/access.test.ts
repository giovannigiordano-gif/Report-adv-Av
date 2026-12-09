import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { reports, schedules } from "@/db/schema";
import type { Actor } from "@/lib/auth";
import { accessibleClientIds, getAnalysis, getClient, getReport, getSchedule, listClients, listReports, listSchedules, requireClient, saveAnalysis, listCoaches } from "@/lib/dal";
import { freshDb, mkClient, mkUser } from "./helpers";

let admin: Actor, coachA: Actor, coachB: Actor;
let cA: string, cB: string, cOrphan: string, cInactive: string;
let repA: string, repB: string, schA: string, schB: string;

const toActor = (u: { id: string; role: "admin" | "coach"; name: string; email: string; phone: string | null }): Actor => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone });

beforeAll(async () => {
  await freshDb();
  admin = toActor(await mkUser("admin", "a@x.it"));
  const a = await mkUser("coach", "ca@x.it"), b = await mkUser("coach", "cb@x.it");
  coachA = toActor(a); coachB = toActor(b);
  cA = (await mkClient("Cliente A", a.id)).id;
  cB = (await mkClient("Cliente B", b.id)).id;
  cOrphan = (await mkClient("Senza coach", null)).id;
  cInactive = (await mkClient("Disattivato A", a.id, { active: false })).id;
  const db = await getDb();
  const [ra] = await db.insert(reports).values({ clientId: cA, since: "2026-11-30", until: "2026-12-06", filename: "a.pdf" }).returning();
  const [rb] = await db.insert(reports).values({ clientId: cB, since: "2026-11-30", until: "2026-12-06", filename: "b.pdf" }).returning();
  repA = ra!.id; repB = rb!.id;
  const [sa] = await db.insert(schedules).values({ clientId: cA, name: "sa", frequency: "weekly", weekday: 1 }).returning();
  const [sb] = await db.insert(schedules).values({ clientId: cB, name: "sb", frequency: "weekly", weekday: 1 }).returning();
  schA = sa!.id; schB = sb!.id;
});

describe("il Sales Coach vede SOLO i clienti assegnati", () => {
  it("listClients", async () => {
    expect((await listClients(coachA)).map((c) => c.name)).toEqual(["Cliente A"]);
    expect((await listClients(coachB)).map((c) => c.name)).toEqual(["Cliente B"]);
  });
  it("admin vede tutti (attivi)", async () => {
    expect((await listClients(admin)).map((c) => c.name).sort()).toEqual(["Cliente A", "Cliente B", "Senza coach"]);
    expect((await listClients(admin, { includeInactive: true })).length).toBe(4);
  });
  it("getClient: 404 su cliente altrui, orfano o disattivato", async () => {
    expect(await getClient(coachA, cA)).not.toBeNull();
    expect(await getClient(coachA, cB)).toBeNull();
    expect(await getClient(coachA, cOrphan)).toBeNull();
    expect(await getClient(coachA, cInactive)).toBeNull();
    await expect(requireClient(coachA, cB)).rejects.toMatchObject({ status: 404 });
    expect(await getClient(coachA, "not-a-uuid")).toBeNull();
    expect(await getClient(admin, cB)).not.toBeNull();
  });
  it("accessibleClientIds", async () => {
    expect(await accessibleClientIds(coachA)).toEqual([cA]);
  });
  it("storico report", async () => {
    expect((await listReports(coachA)).map((r) => r.id)).toEqual([repA]);
    expect(await listReports(coachA, { clientId: cB })).toEqual([]);
    expect(await getReport(coachA, repB)).toBeNull();
    expect(await getReport(coachA, repA)).not.toBeNull();
    expect((await listReports(admin)).length).toBe(2);
  });
  it("schedulazioni", async () => {
    expect((await listSchedules(coachA)).map((s) => s.id)).toEqual([schA]);
    expect(await listSchedules(coachA, cB)).toEqual([]);
    expect(await getSchedule(coachA, schB)).toBeNull();
    expect(await getSchedule(admin, schB)).not.toBeNull();
  });
  it("analisi: lettura e scrittura bloccate su clienti altrui", async () => {
    await expect(saveAnalysis(coachA, cB, "2026-11-30", "2026-12-06", "x", "manual")).rejects.toMatchObject({ status: 404 });
    await saveAnalysis(coachA, cA, "2026-11-30", "2026-12-06", "ok", "manual");
    expect((await getAnalysis(coachA, cA, "2026-11-30", "2026-12-06"))?.text).toBe("ok");
    expect(await getAnalysis(coachB, cA, "2026-11-30", "2026-12-06")).toBeNull();
  });
  it("lista coach solo per admin", async () => {
    await expect(listCoaches(coachA)).rejects.toMatchObject({ status: 403 });
    expect((await listCoaches(admin)).length).toBe(2);
  });
  it("riassegnando il coach cambia l'accesso", async () => {
    const db = await getDb();
    const { clients } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    await db.update(clients).set({ coachId: coachB.id }).where(eq(clients.id, cA));
    expect(await getClient(coachA, cA)).toBeNull();
    expect(await getClient(coachB, cA)).not.toBeNull();
    await db.update(clients).set({ coachId: coachA.id }).where(eq(clients.id, cA));
  });
});
