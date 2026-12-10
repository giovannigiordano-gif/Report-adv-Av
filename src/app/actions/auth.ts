"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroySession, loginSucceeded, loginThrottled, verifyPassword } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";
import { safeNext } from "@/lib/claude/next-param";

export type LoginState = { error?: string };

export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Inserisci email e password." };
  await ensureReady();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `${ip}:${email}`;
  if (loginThrottled(key)) return { error: "Troppi tentativi. Riprova tra qualche minuto." };
  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  // confronto sempre eseguito per non rivelare se l'email esiste
  const ok = await verifyPassword(password, u?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  if (!u || !ok || !u.active) return { error: "Credenziali non valide o utente disattivato." };
  loginSucceeded(key);
  await createSession(u.id);
  redirect(safeNext(form.get("next")) ?? "/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
