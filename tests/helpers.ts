import { eq } from "drizzle-orm";
import { getDb, runMigrations } from "@/db";
import { clients, users } from "@/db/schema";
import { hashPassword } from "@/lib/auth";

export async function freshDb() {
  const db = await getDb();
  await runMigrations(db);
  return db;
}

export async function mkUser(role: "admin" | "coach", email: string, name = email) {
  const db = await getDb();
  const [u] = await db.insert(users).values({ email, name, role, passwordHash: await hashPassword("password123") }).returning();
  return u!;
}

export async function mkClient(name: string, coachId: string | null, extra: Partial<typeof clients.$inferInsert> = {}) {
  const db = await getDb();
  const [c] = await db.insert(clients).values({ name, coachId, adAccountId: "demo_x", demoProfile: "giolia", ...extra }).returning();
  return c!;
}
export { eq };
