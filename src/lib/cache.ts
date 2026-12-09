import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { cacheEntries } from "@/db/schema";
import { addDays } from "./dates";

type Entry<T> = { value: T; fetchedAt: Date };

export async function cacheGet<T>(key: string): Promise<Entry<T> | null> {
  const db = await getDb();
  const [r] = await db.select().from(cacheEntries).where(eq(cacheEntries.key, key)).limit(1);
  return r ? { value: r.value as T, fetchedAt: r.fetchedAt } : null;
}

export async function cacheGetMany<T>(keys: string[]): Promise<Map<string, Entry<T>>> {
  const out = new Map<string, Entry<T>>();
  if (!keys.length) return out;
  const db = await getDb();
  for (let i = 0; i < keys.length; i += 200) {
    const rows = await db.select().from(cacheEntries).where(inArray(cacheEntries.key, keys.slice(i, i + 200)));
    for (const r of rows) out.set(r.key, { value: r.value as T, fetchedAt: r.fetchedAt });
  }
  return out;
}

export async function cacheSet(key: string, value: unknown, now = new Date()) {
  const db = await getDb();
  await db.insert(cacheEntries).values({ key, value: value as never, fetchedAt: now })
    .onConflictDoUpdate({ target: cacheEntries.key, set: { value: value as never, fetchedAt: now } });
}

/** Un periodo è "chiuso" quando termina da più di 3 giorni: i dati Meta sono ormai stabili. */
export const CLOSED_AFTER_DAYS = 3;
export const isClosedPeriod = (until: string, today: string) => until <= addDays(today, -(CLOSED_AFTER_DAYS + 1));

/**
 * Un giorno in cache è valido se è stato scaricato dopo che si è "chiuso" (≥ 3 giorni dopo la sua fine),
 * oppure se è stato scaricato da meno di `ttlMs` (gli ultimi 3 giorni vengono sempre riscaricati).
 */
export function dayEntryFresh(date: string, fetchedAt: Date, now: Date, ttlMs: number): boolean {
  const finalAfter = Date.parse(addDays(date, 1 + CLOSED_AFTER_DAYS) + "T00:00:00Z");
  if (fetchedAt.getTime() >= finalAfter) return true;
  return now.getTime() - fetchedAt.getTime() < ttlMs;
}

export async function cachedWithTtl<T>(key: string, ttlMs: number | "forever", fetcher: () => Promise<T>, now = new Date()): Promise<T> {
  const hit = await cacheGet<T>(key);
  if (hit && (ttlMs === "forever" || now.getTime() - hit.fetchedAt.getTime() < ttlMs)) return hit.value;
  try {
    const value = await fetcher();
    await cacheSet(key, value, now);
    return value;
  } catch (e) {
    if (hit) return hit.value; // in caso di errore Meta meglio il dato in cache che nulla
    throw e;
  }
}
