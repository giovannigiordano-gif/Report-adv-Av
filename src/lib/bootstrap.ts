import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDb, isEphemeralDb, runMigrations } from "@/db";
import { users } from "@/db/schema";

/**
 * Migrazioni + primo admin (ADMIN_EMAIL / ADMIN_PASSWORD) + dati demo opzionali.
 * Eseguita una volta per istanza.
 */
export function ensureReady(): Promise<void> {
  if (!globalThis.__avReady) {
    globalThis.__avReady = (async () => {
      const db = await getDb();
      await runMigrations(db);
      await ensureFirstAdmin();
      if (process.env.SEED_DEMO === "true" || (isEphemeralDb() && process.env.SEED_DEMO !== "false")) {
        const { seedDemo } = await import("./demo-seed");
        await seedDemo();
      }
    })().catch((e) => { globalThis.__avReady = undefined; throw e; });
  }
  return globalThis.__avReady;
}

export async function ensureFirstAdmin() {
  const db = await getDb();
  const [anyAdmin] = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  if (anyAdmin) return;
  const dev = process.env.NODE_ENV !== "production";
  const email = (process.env.ADMIN_EMAIL || (dev ? "admin@demo.local" : "")).toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || (dev ? "demo1234" : "");
  if (!email || !password) {
    console.warn("[bootstrap] ADMIN_EMAIL / ADMIN_PASSWORD non configurate: nessun admin creato.");
    return;
  }
  const rounds = process.env.VITEST ? 4 : 12;
  await db.insert(users).values({
    email, name: process.env.ADMIN_NAME || "Amministratore", role: "admin",
    passwordHash: await bcrypt.hash(password, rounds),
  }).onConflictDoNothing();
  console.log(`[bootstrap] admin iniziale creato: ${email}`);
}

export async function adminConfigured() {
  const db = await getDb();
  const [a] = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  return !!a;
}
