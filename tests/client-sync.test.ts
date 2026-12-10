import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { clients, settings } from "@/db/schema";
import { freshDb, mkClient } from "./helpers";

const accounts = [
  { id: "act_111", accountId: "111", name: "Boutique Aurora", status: 1 },
  { id: "act_222", accountId: "222", name: "Negozio Chiuso", status: 2 },
  { id: "act_333", accountId: "333", name: "", status: 1 },
];
vi.mock("@/lib/meta/ads", () => ({ listAdAccounts: vi.fn(async () => accounts) }));

import { syncClientsFromMeta } from "@/lib/services/client-sync";

beforeEach(async () => {
  const db = await freshDb();
  await db.delete(clients);
  await db.delete(settings);
});

describe("importazione clienti da Meta", () => {
  it("importa tutti gli account, anche non attivi, con nome dell'account e senza coach", async () => {
    const r = await syncClientsFromMeta("tok");
    expect(r).toEqual({ created: 3, total: 3 });
    const db = await getDb();
    const rows = await db.select().from(clients).orderBy(clients.adAccountId);
    expect(rows.map((c) => c.name)).toEqual(["Boutique Aurora", "Negozio Chiuso", "333"]); // nome vuoto → ID account
    expect(rows.every((c) => c.active && c.coachId === null)).toBe(true);
  });

  it("non duplica e non sovrascrive: un cliente escluso resta escluso", async () => {
    await syncClientsFromMeta("tok");
    const db = await getDb();
    await db.update(clients).set({ active: false, name: "Rinominato" }).where(eq(clients.adAccountId, "act_111"));
    const r = await syncClientsFromMeta("tok");
    expect(r).toEqual({ created: 0, total: 3 });
    const [c] = await db.select().from(clients).where(eq(clients.adAccountId, "act_111"));
    expect(c).toMatchObject({ active: false, name: "Rinominato" });
    expect((await db.select().from(clients)).length).toBe(3);
  });

  it("non tocca i clienti già creati a mano con lo stesso account", async () => {
    await mkClient("Aurora (manuale)", null, { adAccountId: "act_111" });
    const r = await syncClientsFromMeta("tok");
    expect(r.created).toBe(2);
    const db = await getDb();
    expect((await db.select().from(clients).where(eq(clients.adAccountId, "act_111"))).length).toBe(1);
  });
});
