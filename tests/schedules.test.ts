import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { reports, schedules } from "@/db/schema";

const sendMock = vi.fn(async () => undefined);
vi.mock("@/lib/email", async (orig) => ({ ...(await orig<typeof import("@/lib/email")>()), sendReportEmail: (...a: unknown[]) => sendMock(...(a as [])) }));

import { computeNextRun, dispatchDueSchedules, resolveSchedulePeriod, validateSchedule, describeSchedule } from "@/lib/services/schedules";
import { freshDb, mkClient, mkUser } from "./helpers";

const base = { weekday: null, dayOfMonth: null, everyNDays: null, anchorDate: null, timeOfDay: "09:00" } as const;

describe("calcolo prossima esecuzione (Europe/Rome)", () => {
  it("settimanale: lunedì 09:00", () => {
    // mer 9 dic 2026 → prossimo lunedì 14 dic 09:00 Roma = 08:00Z
    expect(computeNextRun({ ...base, frequency: "weekly", weekday: 1 }, new Date("2026-12-09T10:00:00Z")).toISOString()).toBe("2026-12-14T08:00:00.000Z");
  });
  it("settimanale: stesso giorno ma orario già passato → settimana dopo; non ancora passato → oggi", () => {
    expect(computeNextRun({ ...base, frequency: "weekly", weekday: 1 }, new Date("2026-12-07T09:00:00Z")).toISOString()).toBe("2026-12-14T08:00:00.000Z");
    expect(computeNextRun({ ...base, frequency: "weekly", weekday: 1 }, new Date("2026-12-07T06:00:00Z")).toISOString()).toBe("2026-12-07T08:00:00.000Z");
  });
  it("mensile: giorno 31 in un mese corto → ultimo giorno", () => {
    expect(computeNextRun({ ...base, frequency: "monthly", dayOfMonth: 31 }, new Date("2027-02-10T00:00:00Z")).toISOString()).toBe("2027-02-28T08:00:00.000Z");
  });
  it("ogni N giorni dall'ancora", () => {
    const s = { ...base, frequency: "every_n_days" as const, everyNDays: 3, anchorDate: "2026-12-01" };
    expect(computeNextRun(s, new Date("2026-12-02T00:00:00Z")).toISOString()).toBe("2026-12-04T08:00:00.000Z");
  });
  it("ora legale: 09:00 d'estate = 07:00Z", () => {
    expect(computeNextRun({ ...base, frequency: "weekly", weekday: 1 }, new Date("2027-07-01T00:00:00Z")).toISOString()).toBe("2027-07-05T07:00:00.000Z");
  });
  it("validazione e descrizione", () => {
    expect(validateSchedule({ ...base, frequency: "weekly" })).toMatch(/giorno della settimana/);
    expect(validateSchedule({ ...base, frequency: "weekly", weekday: 1, timeOfDay: "25:00" })).toMatch(/Orario/);
    expect(describeSchedule({ ...base, frequency: "weekly", weekday: 1 })).toBe("ogni lunedì alle 09:00 (ora di Roma)");
  });
});

describe("periodo del report", () => {
  it("settimana precedente lun–dom", () => {
    expect(resolveSchedulePeriod("previous_week", "2026-12-07")).toEqual({ since: "2026-11-30", until: "2026-12-06" });
    expect(resolveSchedulePeriod("previous_week", "2026-12-09")).toEqual({ since: "2026-11-30", until: "2026-12-06" });
  });
  it("mese precedente / ultimi 7 / 30", () => {
    expect(resolveSchedulePeriod("previous_month", "2026-12-01")).toEqual({ since: "2026-11-01", until: "2026-11-30" });
    expect(resolveSchedulePeriod("last_7_days", "2026-12-09")).toEqual({ since: "2026-12-02", until: "2026-12-08" });
    expect(resolveSchedulePeriod("last_30_days", "2026-12-09")).toEqual({ since: "2026-11-09", until: "2026-12-08" });
  });
});

describe("dispatch automatico", () => {
  let clientId: string; let schedId: string;
  beforeAll(async () => {
    await freshDb();
    const coach = await mkUser("coach", "coach@x.it", "Marco Rossi");
    clientId = (await mkClient("Giolia Project Account", coach.id, { recipients: ["cliente@example.com"] })).id;
    const db = await getDb();
    const [s] = await db.insert(schedules).values({ clientId, name: "Settimanale", frequency: "weekly", weekday: 1, timeOfDay: "09:00", periodKind: "previous_week", nextRunAt: new Date("2026-12-07T08:00:00Z"), generateAnalysis: true }).returning();
    schedId = s!.id;
  });

  it("invia una sola volta anche con esecuzioni concorrenti, poi riprogramma", async () => {
    const now = new Date("2026-12-07T08:05:00Z");
    const [a, b] = await Promise.all([dispatchDueSchedules(now), dispatchDueSchedules(now)]);
    const all = [...a, ...b];
    expect(all.filter((r) => r.status === "sent")).toHaveLength(1);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const call = (sendMock.mock.calls as unknown as [Record<string, unknown>][])[0]![0]!;
    expect(call.since).toBe("2026-11-30"); expect(call.until).toBe("2026-12-06");
    expect(call.to).toEqual(["cliente@example.com"]); expect(call.filename).toBe("Report_Giolia_Project_Account_2026-11-30_2026-12-06.pdf");
    expect((call.pdf as Buffer).subarray(0, 4).toString()).toBe("%PDF");
    const db = await getDb();
    const [s] = await db.select().from(schedules).where(eq(schedules.id, schedId));
    expect(s!.lastStatus).toBe("sent");
    expect(s!.nextRunAt!.toISOString()).toBe("2026-12-14T08:00:00.000Z");
    const reps = await db.select().from(reports).where(eq(reports.clientId, clientId));
    expect(reps).toHaveLength(1); expect(reps[0]!.status).toBe("sent"); expect(reps[0]!.trigger).toBe("schedule");
  }, 90000);

  it("in caso di errore: stato failed, nuovo tentativo dopo 30 minuti", async () => {
    sendMock.mockRejectedValueOnce(new Error("Resend giù"));
    const db = await getDb();
    await db.update(schedules).set({ nextRunAt: new Date("2026-12-14T08:00:00Z") }).where(eq(schedules.id, schedId));
    const now = new Date("2026-12-14T08:01:00Z");
    const r = await dispatchDueSchedules(now);
    expect(r[0]!.status).toBe("failed");
    const [s] = await db.select().from(schedules).where(eq(schedules.id, schedId));
    expect(s!.lastStatus).toBe("failed"); expect(s!.retryCount).toBe(1);
    expect(s!.nextRunAt!.toISOString()).toBe("2026-12-14T08:31:00.000Z");
    const failed = (await db.select().from(reports).where(eq(reports.clientId, clientId))).filter((x) => x.status === "failed");
    expect(failed[0]!.error).toMatch(/Resend giù/);
  }, 90000);
});
