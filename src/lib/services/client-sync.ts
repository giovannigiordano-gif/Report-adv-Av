/**
 * Importazione automatica dei clienti dagli account pubblicitari Meta.
 * - Ogni ad account visibile al token diventa un cliente (nome = nome dell'account, nessun coach).
 * - "Escludere" un cliente = disattivarlo (active=false): resta nel DB, quindi non viene reimportato.
 * - Un ad account già presente (attivo o escluso) non viene mai duplicato né sovrascritto.
 */
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { clients, type Client } from "@/db/schema";
import { cachedWithTtl } from "@/lib/cache";
import { listAdAccounts } from "@/lib/meta/ads";
import { discoverInstagram } from "@/lib/meta/instagram";
import { getMetaToken, getSetting, setSetting } from "@/lib/settings";

const SYNCED_AT = "clients_synced_at";
const CLAIM_AT = "clients_sync_claim";
export const SYNC_EVERY_MS = 6 * 3600_000;
const CLAIM_MS = 3 * 60_000;

export type SyncResult = { created: number; total: number };

export async function syncClientsFromMeta(token: string): Promise<SyncResult> {
  const accounts = await listAdAccounts(token);
  const db = await getDb();
  const known = new Set((await db.select({ a: clients.adAccountId }).from(clients)).map((r) => r.a).filter(Boolean));
  const fresh = accounts.filter((a) => !known.has(a.id));
  for (let i = 0; i < fresh.length; i += 100) {
    await db.insert(clients).values(fresh.slice(i, i + 100).map((a) => ({
      name: a.name?.trim() || a.accountId, adAccountId: a.id, adAccountName: a.name || null,
    })));
  }
  await setSetting(SYNCED_AT, new Date().toISOString());
  return { created: fresh.length, total: accounts.length };
}

/** Sincronizzazione "pigra" all'apertura della dashboard admin: al massimo una ogni 6 ore, mai bloccante in caso di errore. */
export async function autoSyncIfDue(budgetMs = 40_000): Promise<void> {
  try {
    const { token } = await getMetaToken();
    if (!token) return;
    const now = Date.now();
    const last = Date.parse((await getSetting(SYNCED_AT)) ?? "");
    if (Number.isFinite(last) && now - last < SYNC_EVERY_MS) return;
    const claim = Date.parse((await getSetting(CLAIM_AT)) ?? "");
    if (Number.isFinite(claim) && now - claim < CLAIM_MS) return; // un'altra richiesta sta già sincronizzando
    await setSetting(CLAIM_AT, new Date(now).toISOString());
    await Promise.race([syncClientsFromMeta(token), new Promise((r) => setTimeout(r, budgetMs))]);
  } catch (e) {
    console.error("[client-sync] sincronizzazione automatica non riuscita:", e instanceof Error ? e.message : e);
  }
}

/** Alla prima apertura di un cliente senza Instagram prova a collegarlo da solo (solo se il candidato è uno). */
export async function autoLinkInstagram<T extends Client>(client: T): Promise<T> {
  if (client.igUserId || client.demoProfile || !client.adAccountId || client.adAccountId.startsWith("demo_")) return client;
  try {
    const { token } = await getMetaToken();
    if (!token) return client;
    const acct = client.adAccountId;
    const found = await Promise.race([
      cachedWithTtl(`igauto:${acct}`, 12 * 3600_000, async () => (await discoverInstagram(token, acct, { skipAll: true })).auto),
      new Promise<null>((r) => setTimeout(() => r(null), 20_000)),
    ]);
    if (!found) return client;
    const db = await getDb();
    await db.update(clients).set({ igUserId: found.id, igUsername: found.username, igPictureUrl: found.pictureUrl, updatedAt: new Date() }).where(eq(clients.id, client.id));
    return { ...client, igUserId: found.id, igUsername: found.username, igPictureUrl: found.pictureUrl };
  } catch {
    return client;
  }
}
