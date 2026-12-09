import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { decrypt, encrypt } from "./crypto";

export const SETTING_KEYS = {
  metaToken: "meta_access_token",
  senderName: "email_sender_name",
  senderEmail: "email_sender_address",
  replyTo: "email_reply_to",
} as const;

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  if (!row) return null;
  try { return row.encrypted ? decrypt(row.value) : row.value; } catch { return null; }
}

export async function setSetting(key: string, value: string, secret = false) {
  const db = await getDb();
  const stored = secret ? encrypt(value) : value;
  await db.insert(settings).values({ key, value: stored, encrypted: secret })
    .onConflictDoUpdate({ target: settings.key, set: { value: stored, encrypted: secret, updatedAt: new Date() } });
}

export async function deleteSetting(key: string) {
  const db = await getDb();
  await db.delete(settings).where(eq(settings.key, key));
}

/** Token Meta: DB cifrato → fallback META_ACCESS_TOKEN. */
export async function getMetaToken(): Promise<{ token: string | null; source: "db" | "env" | null }> {
  const fromDb = await getSetting(SETTING_KEYS.metaToken);
  if (fromDb) return { token: fromDb, source: "db" };
  if (process.env.META_ACCESS_TOKEN) return { token: process.env.META_ACCESS_TOKEN, source: "env" };
  return { token: null, source: null };
}

export async function getSender() {
  const name = (await getSetting(SETTING_KEYS.senderName)) || process.env.EMAIL_FROM_NAME || "Abbigliamento Vincente";
  const email = (await getSetting(SETTING_KEYS.senderEmail)) || process.env.EMAIL_FROM_ADDRESS || "onboarding@resend.dev";
  const replyTo = (await getSetting(SETTING_KEYS.replyTo)) || process.env.EMAIL_REPLY_TO || "Info@abbigliamentovincente.com";
  return { name, email, replyTo, from: `${name} <${email}>` };
}
