import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import path from "node:path";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __avDb: Promise<Db> | undefined;
  // eslint-disable-next-line no-var
  var __avReady: Promise<void> | undefined;
}

export const migrationsFolder = () => path.join(process.cwd(), "drizzle");

export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || undefined;
}

/** True quando non c'è un Postgres reale configurato: si usa PGlite (demo / sviluppo / test). */
export const isEphemeralDb = () => !databaseUrl();

async function create(): Promise<Db> {
  const url = databaseUrl();
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
    });
    return drizzlePg(pool, { schema });
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const dir = process.env.PGLITE_DIR; // es. .data/pglite per lo sviluppo locale
  const client = dir ? new PGlite(dir) : new PGlite();
  return drizzle(client, { schema }) as unknown as Db;
}

export function getDb(): Promise<Db> {
  if (!globalThis.__avDb) globalThis.__avDb = create();
  return globalThis.__avDb;
}

export async function runMigrations(db?: Db) {
  const d = db ?? (await getDb());
  if (isEphemeralDb()) {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(d as never, { migrationsFolder: migrationsFolder() });
  } else {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(d, { migrationsFolder: migrationsFolder() });
  }
}

export { schema };
