import { databaseUrl, getDb, runMigrations } from "../src/db";

async function main() {
  if (!databaseUrl()) {
    console.log("[migrate] DATABASE_URL assente: salto (verrà usato il DB demo in memoria).");
    return;
  }
  const db = await getDb();
  await runMigrations(db);
  console.log("[migrate] migrazioni applicate.");
  process.exit(0);
}
main().catch((e) => { console.error("[migrate] errore", e); process.exit(1); });
