import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

/**
 * Accesso alla guida online: una password condivisa, separata dal login della piattaforma.
 * - GUIDA_PASSWORD_HASH: hash bcrypt della password (la password in chiaro non è mai nel codice)
 * - GUIDA_CREDENTIALS: elenco JSON delle credenziali del team mostrate nella guida
 * Cambiando l'hash, tutti i cookie già emessi smettono di valere.
 */
export const GUIDA_COOKIE = "av_guida";

const hash = () => process.env.GUIDA_PASSWORD_HASH?.trim() ?? "";
export const guidaConfigured = () => hash().startsWith("$2");

/** Valore del cookie: derivato dall'hash, quindi non falsificabile senza conoscerlo. */
export const guidaToken = () => createHash("sha256").update(`av-guida:${hash()}`).digest("hex");

export async function checkGuidaPassword(password: string): Promise<boolean> {
  if (!guidaConfigured() || !password) return false;
  return bcrypt.compare(password, hash());
}

export async function hasGuidaAccess(): Promise<boolean> {
  if (!guidaConfigured()) return false;
  const got = (await cookies()).get(GUIDA_COOKIE)?.value ?? "";
  const want = guidaToken();
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export type TeamLogin = { name: string; role: "admin" | "coach"; email: string; password: string };

export function teamCredentials(): TeamLogin[] {
  try {
    const v = JSON.parse(process.env.GUIDA_CREDENTIALS ?? "[]") as TeamLogin[];
    // Solo i Sales Coach: le credenziali degli amministratori non devono mai comparire in una pagina visibile ai coach.
    return Array.isArray(v) ? v.filter((x) => x && x.role === "coach" && typeof x.email === "string" && typeof x.password === "string") : [];
  } catch {
    return [];
  }
}
