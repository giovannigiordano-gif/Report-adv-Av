"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { schedules } from "@/db/schema";
import { requireActor } from "@/lib/auth";
import { requireClient, getSchedule } from "@/lib/dal";
import { isEmail, parseEmails } from "@/lib/email";
import { todayInRome } from "@/lib/dates";
import { computeNextRun, validateSchedule } from "@/lib/services/schedules";
import { SYSTEM_ACTOR } from "@/lib/services/reports";
import type { FormState } from "./admin";

const KINDS = ["last_7_days", "previous_week", "last_30_days", "previous_month"] as const;

/** Crea o aggiorna una schedulazione. Il coach può farlo solo sui propri clienti (requireClient filtra per coach). */
export async function saveScheduleAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await requireActor();
  const clientId = String(form.get("clientId"));
  await requireClient(actor, clientId);
  const id = String(form.get("id") ?? "");
  if (id && !(await getSchedule(actor, id))) return { error: "Schedulazione non trovata." };
  const frequency = String(form.get("frequency")) as "weekly" | "monthly" | "every_n_days";
  if (!["weekly", "monthly", "every_n_days"].includes(frequency)) return { error: "Frequenza non valida." };
  const periodKind = String(form.get("periodKind")) as (typeof KINDS)[number];
  if (!KINDS.includes(periodKind)) return { error: "Periodo del report non valido." };
  const num = (k: string) => (form.get(k) ? Number(form.get(k)) : null);
  const spec = {
    frequency, weekday: frequency === "weekly" ? num("weekday") : null, dayOfMonth: frequency === "monthly" ? num("dayOfMonth") : null,
    everyNDays: frequency === "every_n_days" ? num("everyNDays") : null, anchorDate: frequency === "every_n_days" ? todayInRome() : null,
    timeOfDay: String(form.get("timeOfDay") ?? "09:00"),
  };
  const err = validateSchedule(spec);
  if (err) return { error: err };
  const recipients = parseEmails(String(form.get("recipients") ?? ""));
  const bad = recipients.find((e) => !isEmail(e));
  if (bad) return { error: `Email non valida: ${bad}` };
  const active = form.get("active") === "on";
  const db = await getDb();
  const values = {
    clientId, name: String(form.get("name") ?? "").trim() || "Invio automatico", ...spec, periodKind, recipients,
    ccCoach: form.get("ccCoach") === "on", generateAnalysis: form.get("generateAnalysis") === "on", active,
    nextRunAt: active ? computeNextRun(spec, new Date()) : null, retryCount: 0, lastError: null,
  };
  if (id) await db.update(schedules).set(values).where(eq(schedules.id, id));
  else await db.insert(schedules).values({ ...values, createdBy: actor.id === SYSTEM_ACTOR.id ? null : actor.id });
  revalidatePath(`/clients/${clientId}/schedules`); revalidatePath("/schedules");
  return { ok: "Schedulazione salvata." };
}

export async function toggleScheduleAction(form: FormData) {
  const actor = await requireActor();
  const s = await getSchedule(actor, String(form.get("id")));
  if (!s) return;
  const db = await getDb();
  const active = !s.active;
  await db.update(schedules).set({ active, nextRunAt: active ? computeNextRun(s, new Date()) : null }).where(eq(schedules.id, s.id));
  revalidatePath(`/clients/${s.clientId}/schedules`); revalidatePath("/schedules");
}

export async function deleteScheduleAction(form: FormData) {
  const actor = await requireActor();
  const s = await getSchedule(actor, String(form.get("id")));
  if (!s) return;
  const db = await getDb();
  await db.delete(schedules).where(eq(schedules.id, s.id));
  revalidatePath(`/clients/${s.clientId}/schedules`); revalidatePath("/schedules");
}
