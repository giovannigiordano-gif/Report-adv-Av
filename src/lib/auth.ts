import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users, type User } from "@/db/schema";
import { randomToken, sha256 } from "./crypto";
import { ensureReady } from "./bootstrap";

export const SESSION_COOKIE = "av_session";
const SESSION_DAYS = 14;

export type Actor = { id: string; role: "admin" | "coach"; name: string; email: string; phone: string | null };

const rounds = () => (process.env.NODE_ENV === "test" || process.env.VITEST ? 4 : 12);
export const hashPassword = (pw: string) => bcrypt.hash(pw, rounds());
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 8) return "La password deve avere almeno 8 caratteri.";
  return null;
}

const toActor = (u: User): Actor => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone });

export async function createSession(userId: string) {
  const db = await getDb();
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(sessions).values({ id: sha256(token), userId, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

/** Risolve l'utente dal token di sessione (usato anche dai test). */
export async function actorFromToken(token: string | undefined): Promise<Actor | null> {
  if (!token) return null;
  await ensureReady();
  const db = await getDb();
  const [row] = await db
    .select({ u: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)))
    .limit(1);
  return row ? toActor(row.u) : null;
}

export async function getActor(): Promise<Actor | null> {
  const jar = await cookies();
  return actorFromToken(jar.get(SESSION_COOKIE)?.value);
}

export async function requireActor(): Promise<Actor> {
  const a = await getActor();
  if (!a) redirect("/login");
  return a;
}

export async function requireAdmin(): Promise<Actor> {
  const a = await requireActor();
  if (a.role !== "admin") redirect("/");
  return a;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Per le route API: 401 se non autenticato. */
export async function apiActor(): Promise<Actor> {
  const a = await getActor();
  if (!a) throw new HttpError(401, "Non autenticato");
  return a;
}

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: e instanceof Error ? e.message : "Errore interno" }, { status: 500 });
}

// Rate limit semplice (per istanza) contro il brute-force sul login.
const attempts = new Map<string, { n: number; first: number }>();
export function loginThrottled(key: string): boolean {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.first > 15 * 60_000) { attempts.set(key, { n: 1, first: now }); return false; }
  a.n += 1;
  return a.n > 8;
}
export const loginSucceeded = (key: string) => attempts.delete(key);
