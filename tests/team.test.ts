import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { freshDb, mkUser } from "./helpers";
import { getDb } from "@/db";
import { sessions, users, type User } from "@/db/schema";
import { verifyPassword, type Actor } from "@/lib/auth";
import { changeOwnPassword, createUser, listTeam, resetUserPassword, updateUser } from "@/lib/services/team";
import { createAuthCode, listConnections, registerClient } from "@/lib/claude/oauth";
import { POST as token } from "@/app/api/oauth/token/route";
import { createHash } from "node:crypto";

const actorOf = (u: User): Actor => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone });
let seq = 0;
const email = (p: string) => `${p}${++seq}@x.it`;
const get = async (id: string) => (await (await getDb()).select().from(users).where(eq(users.id, id)))[0]!;

let admin: User, admin2: User, coach: User, coach2: User;
beforeAll(async () => { await freshDb(); });
beforeEach(async () => {
  const db = await getDb();
  await db.delete(sessions);
  await db.delete(users);
  admin = await mkUser("admin", email("a"), "Admin Uno");
  admin2 = await mkUser("admin", email("a"), "Admin Due");
  coach = await mkUser("coach", email("c"), "Coach Uno");
  coach2 = await mkUser("coach", email("c"), "Coach Due");
});

describe("permessi: un coach non può gestire nessuno", () => {
  it("non può creare utenti", async () => {
    const r = await createUser(actorOf(coach), { name: "Nuovo", email: email("n"), role: "admin", password: "password123" });
    expect(r.error).toMatch(/amministratori/);
  });
  it("non può reimpostare la password di altri (né di un admin)", async () => {
    const before = (await get(admin.id)).passwordHash;
    expect((await resetUserPassword(actorOf(coach), admin.id, "hackerato123")).error).toBeTruthy();
    expect((await resetUserPassword(actorOf(coach), coach2.id, "hackerato123")).error).toBeTruthy();
    expect((await get(admin.id)).passwordHash).toBe(before);
  });
  it("non può cambiare ruolo o stato, nemmeno il proprio", async () => {
    const r1 = await updateUser(actorOf(coach), coach.id, { name: coach.name, email: coach.email, role: "admin", active: true });
    expect(r1.error).toBeTruthy();
    expect((await get(coach.id)).role).toBe("coach");
    expect((await updateUser(actorOf(coach), admin.id, { name: "x", email: admin.email, role: "coach", active: false })).error).toBeTruthy();
    expect((await get(admin.id)).active).toBe(true);
  });
  it("non vede l'elenco del team", async () => {
    expect(await listTeam(actorOf(coach))).toEqual([]);
    expect((await listTeam(actorOf(admin))).length).toBe(4);
  });
});

describe("admin: gestione di altri admin e coach", () => {
  it("crea admin e coach, rifiuta email doppie e ruoli inventati", async () => {
    const a = actorOf(admin);
    const e1 = email("n");
    expect((await createUser(a, { name: "Nuovo Admin", email: e1, role: "admin", password: "password123" })).ok).toMatch(/Amministratore/);
    const row = (await (await getDb()).select().from(users).where(eq(users.email, e1)))[0]!;
    expect(row.role).toBe("admin");
    expect(await verifyPassword("password123", row.passwordHash)).toBe(true);
    expect((await createUser(a, { name: "Dup", email: e1.toUpperCase(), role: "coach", password: "password123" })).error).toMatch(/già/);
    expect((await createUser(a, { name: "Boh", email: email("n"), role: "superuser", password: "password123" })).error).toBeTruthy();
    expect((await createUser(a, { name: "Corta", email: email("n"), role: "coach", password: "corta" })).error).toMatch(/8 caratteri/);
  });
  it("promuove un coach e declassa un altro admin", async () => {
    const a = actorOf(admin);
    expect((await updateUser(a, coach.id, { name: coach.name, email: coach.email, role: "admin", active: true })).ok).toBeTruthy();
    expect((await get(coach.id)).role).toBe("admin");
    expect((await updateUser(a, admin2.id, { name: admin2.name, email: admin2.email, role: "coach", active: true })).ok).toBeTruthy();
    expect((await get(admin2.id)).role).toBe("coach");
  });
  it("reimposta la password di un altro admin e ne chiude le sessioni", async () => {
    const db = await getDb();
    await db.insert(sessions).values({ id: "s-a2", userId: admin2.id, expiresAt: new Date(Date.now() + 1e6) });
    expect((await resetUserPassword(actorOf(admin), admin2.id, "nuovissima123")).ok).toBeTruthy();
    expect(await verifyPassword("nuovissima123", (await get(admin2.id)).passwordHash)).toBe(true);
    expect(await db.select().from(sessions).where(eq(sessions.userId, admin2.id))).toHaveLength(0);
  });
  it("disattivando un utente chiude sessioni e collegamento Claude", async () => {
    const db = await getDb();
    await db.insert(sessions).values({ id: "s-c1", userId: coach.id, expiresAt: new Date(Date.now() + 1e6) });
    const verifier = "v".repeat(60);
    const c = await registerClient({ redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] });
    const code = await createAuthCode({ clientId: c.client_id, userId: coach.id, redirectUri: "https://claude.ai/api/mcp/auth_callback", codeChallenge: createHash("sha256").update(verifier).digest("base64url") });
    const res = await token(new Request("https://hub.example.com/api/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: c.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_verifier: verifier }) }));
    expect(res.status).toBe(200);
    expect(await listConnections(coach.id)).toHaveLength(1);
    expect((await updateUser(actorOf(admin), coach.id, { name: coach.name, email: coach.email, role: "coach", active: false })).ok).toBeTruthy();
    expect(await db.select().from(sessions).where(eq(sessions.userId, coach.id))).toHaveLength(0);
    expect(await listConnections(coach.id)).toHaveLength(0);
  });
});

describe("protezioni", () => {
  it("un admin non può disattivarsi né declassarsi", async () => {
    const a = actorOf(admin);
    expect((await updateUser(a, admin.id, { name: admin.name, email: admin.email, role: "admin", active: false })).error).toMatch(/te stesso/);
    expect((await updateUser(a, admin.id, { name: admin.name, email: admin.email, role: "coach", active: true })).error).toMatch(/te stesso/);
    expect((await get(admin.id)).active).toBe(true);
  });
  it("deve restare almeno un admin attivo", async () => {
    const db = await getDb();
    await db.update(users).set({ active: false }).where(eq(users.id, admin2.id)); // admin è l'unico attivo
    // admin2 (inattivo) non può agire come ultimo scudo: simuliamo un secondo admin che prova a togliere l'unico rimasto
    const third = await mkUser("admin", email("a"), "Terzo");
    await db.update(users).set({ active: false }).where(eq(users.id, third.id));
    const r = await updateUser(actorOf(third), admin.id, { name: admin.name, email: admin.email, role: "coach", active: true });
    expect(r.error).toMatch(/almeno un amministratore/);
    expect((await get(admin.id)).role).toBe("admin");
  });
  it("modifica con email di un altro utente: rifiutata", async () => {
    expect((await updateUser(actorOf(admin), coach.id, { name: "Nome Valido", email: coach2.email, role: "coach", active: true })).error).toMatch(/già/);
  });
});

describe("cambio password personale", () => {
  it("serve la password attuale e vale solo per sé", async () => {
    const me = actorOf(coach);
    expect((await changeOwnPassword(me, "sbagliata", "nuovapassword1")).error).toMatch(/attuale/);
    expect((await changeOwnPassword(me, "password123", "corta")).error).toMatch(/8 caratteri/);
    expect((await changeOwnPassword(me, "password123", "password123")).error).toBeTruthy();
    expect((await changeOwnPassword(me, "password123", "nuovapassword1")).ok).toBeTruthy();
    expect(await verifyPassword("nuovapassword1", (await get(coach.id)).passwordHash)).toBe(true);
    expect(await verifyPassword("password123", (await get(coach2.id)).passwordHash)).toBe(true); // gli altri non cambiano
  });
});
