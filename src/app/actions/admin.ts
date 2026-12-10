"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "@/db";
import { clients, users } from "@/db/schema";
import { hashPassword, requireAdmin, validatePasswordStrength } from "@/lib/auth";
import { isEmail, parseEmails } from "@/lib/email";
import { requireToken } from "@/lib/meta/provider";
import { syncClientsFromMeta } from "@/lib/services/client-sync";
import { deleteSetting, setSetting, SETTING_KEYS } from "@/lib/settings";

export type FormState = { error?: string; ok?: string };

const coachSchema = z.object({
  name: z.string().trim().min(2, "Inserisci il nome."),
  email: z.string().trim().toLowerCase().refine(isEmail, "Email non valida."),
  phone: z.string().trim().max(40).optional(),
});

export async function createCoachAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = coachSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const password = String(form.get("password") ?? "");
  const weak = validatePasswordStrength(password);
  if (weak) return { error: weak };
  const db = await getDb();
  const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (dup) return { error: "Esiste già un utente con questa email." };
  await db.insert(users).values({ ...parsed.data, phone: parsed.data.phone || null, role: "coach", passwordHash: await hashPassword(password) });
  revalidatePath("/admin/coaches");
  return { ok: "Sales Coach creato." };
}

export async function updateCoachAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(form.get("id"));
  const parsed = coachSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const db = await getDb();
  const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (dup && dup.id !== id) return { error: "Esiste già un utente con questa email." };
  await db.update(users).set({ ...parsed.data, phone: parsed.data.phone || null, active: form.get("active") === "on", updatedAt: new Date() }).where(eq(users.id, id));
  revalidatePath("/admin/coaches");
  return { ok: "Salvato." };
}

export async function resetCoachPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const password = String(form.get("password") ?? "");
  const weak = validatePasswordStrength(password);
  if (weak) return { error: weak };
  const db = await getDb();
  await db.update(users).set({ passwordHash: await hashPassword(password), updatedAt: new Date() }).where(eq(users.id, String(form.get("id"))));
  const { sessions } = await import("@/db/schema");
  await db.delete(sessions).where(eq(sessions.userId, String(form.get("id")))); // chiude le sessioni attive
  return { ok: "Password aggiornata. Le sessioni attive sono state chiuse." };
}

async function logoToDataUrl(file: File): Promise<string> {
  if (file.size > 2_000_000) throw new Error("Il logo supera i 2 MB.");
  const png = await sharp(Buffer.from(await file.arrayBuffer())).resize(400, 400, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

export async function saveClientAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Inserisci il nome del cliente." };
  const recipients = parseEmails(String(form.get("recipients") ?? ""));
  const bad = recipients.find((e) => !isEmail(e));
  if (bad) return { error: `Email destinatario non valida: ${bad}` };
  const adAccountId = String(form.get("adAccountId") ?? "").trim() || null;
  if (adAccountId && !/^(act_)?\d{5,20}$/.test(adAccountId) && !adAccountId.startsWith("demo_")) return { error: "ID account pubblicitario non valido (es. act_1234567890)." };
  const values = {
    name, adAccountId: adAccountId && !adAccountId.startsWith("demo_") && !adAccountId.startsWith("act_") ? `act_${adAccountId}` : adAccountId,
    adAccountName: String(form.get("adAccountName") ?? "").trim() || null,
    igUserId: String(form.get("igUserId") ?? "").trim() || null,
    igUsername: String(form.get("igUsername") ?? "").trim().replace(/^@/, "") || null,
    igPictureUrl: String(form.get("igPictureUrl") ?? "").trim() || null,
    coachId: String(form.get("coachId") ?? "") || null,
    recipients, active: id ? form.get("active") === "on" : true, updatedAt: new Date(),
  };
  const logo = form.get("logo");
  let logoData: string | null | undefined;
  try {
    if (logo instanceof File && logo.size > 0) logoData = await logoToDataUrl(logo);
    else if (form.get("removeLogo") === "on") logoData = null;
  } catch (e) { return { error: e instanceof Error ? e.message : "Logo non valido." }; }
  const db = await getDb();
  let target = id;
  if (id) {
    await db.update(clients).set({ ...values, ...(logoData !== undefined ? { logoData } : {}) }).where(eq(clients.id, id));
  } else {
    const [c] = await db.insert(clients).values({ ...values, logoData: logoData ?? null }).returning({ id: clients.id });
    target = c!.id;
  }
  revalidatePath("/", "layout");
  redirect(`/clients/${target}`);
}

/** Importa/aggiorna i clienti da tutti gli account pubblicitari visibili al token Meta. */
export async function syncClientsAction(): Promise<FormState> {
  await requireAdmin();
  try {
    const r = await syncClientsFromMeta(await requireToken());
    revalidatePath("/", "layout");
    return { ok: r.created ? `Importati ${r.created} nuovi clienti (${r.total} account pubblicitari in totale).` : `Nessun nuovo account: i ${r.total} account sono già tutti importati.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Sincronizzazione non riuscita." };
  }
}

/** Esclude (active=false) o ripristina (active=true) un cliente. L'escluso non compare ai coach e non viene reimportato. */
export async function setClientActiveAction(form: FormData): Promise<void> {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const db = await getDb();
  await db.update(clients).set({ active: form.get("active") === "true", updatedAt: new Date() }).where(eq(clients.id, id));
  revalidatePath("/", "layout");
}

export async function saveSettingsAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const token = String(form.get("metaToken") ?? "").trim();
  if (token) await setSetting(SETTING_KEYS.metaToken, token, true);
  if (form.get("removeToken") === "on") await deleteSetting(SETTING_KEYS.metaToken);
  const email = String(form.get("senderEmail") ?? "").trim();
  if (email && !isEmail(email)) return { error: "Email mittente non valida." };
  await setSetting(SETTING_KEYS.senderName, String(form.get("senderName") ?? "").trim() || "Abbigliamento Vincente");
  if (email) await setSetting(SETTING_KEYS.senderEmail, email);
  const replyTo = String(form.get("replyTo") ?? "").trim();
  if (replyTo && !isEmail(replyTo)) return { error: "Email di risposta non valida." };
  if (replyTo) await setSetting(SETTING_KEYS.replyTo, replyTo);
  revalidatePath("/admin/settings");
  return { ok: "Impostazioni salvate." };
}
