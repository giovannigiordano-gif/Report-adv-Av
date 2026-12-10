import { and, count, eq, isNull, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { claudeGrants, sessions, users, type User } from "@/db/schema";
import { hashPassword, validatePasswordStrength, verifyPassword, type Actor } from "@/lib/auth";
import { isEmail } from "@/lib/email";

/**
 * Gestione del team (admin e coach). I permessi si controllano QUI, oltre che nelle azioni:
 * solo un admin può creare utenti, cambiarne ruolo/stato o reimpostare le password altrui.
 * Un utente può cambiare solo la propria password, e solo conoscendo quella attuale.
 */
export type TeamResult = { error?: string; ok?: string };
export type Role = "admin" | "coach";

const DENIED: TeamResult = { error: "Operazione riservata agli amministratori." };
const isAdmin = (a: Actor) => a.role === "admin";
const roleOf = (v: unknown): Role | null => (v === "admin" || v === "coach" ? v : null);

type Profile = { name: string; email: string; phone?: string | null };
function cleanProfile(p: Profile): { value?: { name: string; email: string; phone: string | null }; error?: string } {
  const name = String(p.name ?? "").trim();
  const email = String(p.email ?? "").trim().toLowerCase();
  if (name.length < 2) return { error: "Inserisci il nome." };
  if (!isEmail(email)) return { error: "Email non valida." };
  const phone = String(p.phone ?? "").trim().slice(0, 40);
  return { value: { name, email, phone: phone || null } };
}

async function activeAdminsExcluding(id: string): Promise<number> {
  const db = await getDb();
  const [r] = await db.select({ n: count() }).from(users).where(and(eq(users.role, "admin"), eq(users.active, true), ne(users.id, id)));
  return Number(r?.n ?? 0);
}

/** Chiude le sessioni e i collegamenti Claude di un utente (disattivazione, reset password). */
async function cutAccess(userId: string, { claude }: { claude: boolean }) {
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.userId, userId));
  if (claude) await db.update(claudeGrants).set({ revokedAt: new Date() }).where(and(eq(claudeGrants.userId, userId), isNull(claudeGrants.revokedAt)));
}

export async function listTeam(actor: Actor): Promise<User[]> {
  if (!isAdmin(actor)) return [];
  const db = await getDb();
  return db.select().from(users).orderBy(users.role, users.name);
}

export async function createUser(actor: Actor, input: Profile & { role: unknown; password: string }): Promise<TeamResult> {
  if (!isAdmin(actor)) return DENIED;
  const role = roleOf(input.role);
  if (!role) return { error: "Scegli un ruolo." };
  const p = cleanProfile(input);
  if (!p.value) return { error: p.error };
  const weak = validatePasswordStrength(String(input.password ?? ""));
  if (weak) return { error: weak };
  const db = await getDb();
  const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.email, p.value.email)).limit(1);
  if (dup) return { error: "Esiste già un utente con questa email." };
  await db.insert(users).values({ ...p.value, role, passwordHash: await hashPassword(input.password) });
  return { ok: role === "admin" ? "Amministratore creato." : "Sales Coach creato." };
}

export async function updateUser(actor: Actor, id: string, input: Profile & { role: unknown; active: boolean }): Promise<TeamResult> {
  if (!isAdmin(actor)) return DENIED;
  const db = await getDb();
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return { error: "Utente non trovato." };
  const role = roleOf(input.role);
  if (!role) return { error: "Scegli un ruolo." };
  const p = cleanProfile(input);
  if (!p.value) return { error: p.error };
  const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.email, p.value.email)).limit(1);
  if (dup && dup.id !== id) return { error: "Esiste già un utente con questa email." };

  const losesAdmin = target.role === "admin" && target.active && (role !== "admin" || !input.active);
  if (losesAdmin) {
    if (id === actor.id) return { error: "Non puoi disattivare te stesso né toglierti il ruolo di amministratore." };
    if ((await activeAdminsExcluding(id)) < 1) return { error: "Deve restare almeno un amministratore attivo." };
  }
  await db.update(users).set({ ...p.value, role, active: input.active, updatedAt: new Date() }).where(eq(users.id, id));
  if (target.active && !input.active) await cutAccess(id, { claude: true });
  return { ok: "Salvato." };
}

export async function resetUserPassword(actor: Actor, id: string, password: string): Promise<TeamResult> {
  if (!isAdmin(actor)) return DENIED;
  const weak = validatePasswordStrength(String(password ?? ""));
  if (weak) return { error: weak };
  const db = await getDb();
  const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, id)).limit(1);
  if (!target) return { error: "Utente non trovato." };
  await db.update(users).set({ passwordHash: await hashPassword(password), updatedAt: new Date() }).where(eq(users.id, id));
  await cutAccess(id, { claude: false });
  return { ok: "Password aggiornata. Le sessioni attive sono state chiuse." };
}

/** Cambio password personale: serve la password attuale. Chiude tutte le sessioni (chi chiama ne apre una nuova). */
export async function changeOwnPassword(actor: Actor, current: string, next: string): Promise<TeamResult> {
  const weak = validatePasswordStrength(String(next ?? ""));
  if (weak) return { error: weak };
  const db = await getDb();
  const [me] = await db.select().from(users).where(eq(users.id, actor.id)).limit(1);
  if (!me || !me.active || !(await verifyPassword(String(current ?? ""), me.passwordHash))) return { error: "La password attuale non è corretta." };
  if (current === next) return { error: "La nuova password deve essere diversa da quella attuale." };
  await db.update(users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(users.id, actor.id));
  await cutAccess(actor.id, { claude: false });
  return { ok: "Password aggiornata." };
}
