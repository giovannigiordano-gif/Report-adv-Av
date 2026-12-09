import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { getDb } from "@/db";
import { clients, users } from "@/db/schema";

/** Dati demo: 2 Sales Coach e 2 clienti (uno con Instagram collegato, uno con Instagram non disponibile). */
export async function seedDemo() {
  const db = await getDb();
  const [existing] = await db.select({ id: clients.id }).from(clients).where(eq(clients.demoProfile, "giolia")).limit(1);
  if (existing) return;
  const pw = process.env.DEMO_COACH_PASSWORD || (process.env.NODE_ENV !== "production" ? "demo1234" : randomBytes(18).toString("base64url"));
  const hash = await bcrypt.hash(pw, process.env.VITEST ? 4 : 12);
  const mk = async (email: string, name: string, phone: string) => {
    await db.insert(users).values({ email, name, phone, role: "coach", passwordHash: hash }).onConflictDoNothing();
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return u!;
  };
  const marco = await mk("marco.rossi@abbigliamentovincente.com", "Marco Rossi", "+39 353 489 0235");
  const sara = await mk("sara.bianchi@abbigliamentovincente.com", "Sara Bianchi", "+39 353 489 0235");
  await db.insert(clients).values([
    { name: "Giolia Project Account", adAccountId: "demo_giolia", adAccountName: "Giolia Project Account", igUserId: "demo_ig_giolia", igUsername: "giolia.project", coachId: marco.id, recipients: ["cliente.giolia@example.com"], demoProfile: "giolia" },
    { name: "Boutique Aurora", adAccountId: "demo_aurora", adAccountName: "Boutique Aurora", igUserId: "demo_ig_aurora", igUsername: "boutique.aurora", coachId: sara.id, recipients: ["info@boutiqueaurora.example.com"], demoProfile: "aurora" },
  ]);
}
