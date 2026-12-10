"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginSucceeded, loginThrottled } from "@/lib/auth";
import { checkGuidaPassword, GUIDA_COOKIE, guidaToken } from "@/lib/guida/access";

export type GuidaState = { error?: string };

export async function guidaLoginAction(_: GuidaState, form: FormData): Promise<GuidaState> {
  const password = String(form.get("password") ?? "").trim();
  if (!password) return { error: "Inserisci la password." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `guida:${ip}`;
  if (loginThrottled(key)) return { error: "Troppi tentativi. Riprova tra qualche minuto." };
  if (!(await checkGuidaPassword(password))) return { error: "Password non corretta." };
  loginSucceeded(key);
  (await cookies()).set(GUIDA_COOKIE, guidaToken(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/guida", maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/guida");
}

export async function guidaLogoutAction() {
  (await cookies()).delete({ name: GUIDA_COOKIE, path: "/guida" });
  redirect("/guida");
}
