# Abbigliamento Vincente — Performance Hub

Web app per monitorare i KPI delle campagne **Meta Ads** e dei profili **Instagram** dei clienti dell'agenzia, con analisi AI e report PDF brandizzato (download manuale + invio automatico schedulato).

- Next.js 16 · TypeScript strict · Tailwind 4 · Drizzle + Postgres (Neon) · Recharts · @react-pdf/renderer · Anthropic SDK · Resend · Vercel Blob · Vercel Cron
- Documenti: [`DECISIONS.md`](DECISIONS.md) (scelte) · [`KPI_MAPPING.md`](KPI_MAPPING.md) (campo Meta, formula e confronto di ogni KPI)

## Avvio locale (senza nessuna chiave: dati demo)
```bash
npm install
npm run dev            # http://localhost:3000
# login admin:  admin@demo.local / demo1234   ·  coach: marco.rossi@abbigliamentovincente.com / demo1234
```
Senza `DATABASE_URL` parte un Postgres in memoria (PGlite) con 2 clienti demo. Per un PDF di esempio: `npx tsx scripts/pdf-sample.ts giolia ./tmp`.

## Test
```bash
npm test      # 50 test: formati/date/KPI, permessi coach (DAL + API), analisi AI, schedulazioni/cron, PDF (pagine non vuote, numerazione)
```

## Deploy su Vercel
1. **Importa il repo** su Vercel (Framework: Next.js) — oppure da terminale: `VERCEL_TOKEN=… ./scripts/deploy.sh`.
2. **Storage → Marketplace → Neon (Postgres)**: crea il DB e collegalo al progetto (imposta `DATABASE_URL`/`POSTGRES_URL`). **Storage → Blob**: imposta `BLOB_READ_WRITE_TOKEN`.
3. **Environment variables** (vedi `.env.example`): `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SETTINGS_ENCRYPTION_KEY`, `CRON_SECRET`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` (dominio verificato su Resend), opzionale `META_ACCESS_TOKEN` (oppure inseriscilo da *Impostazioni → Test connessione*).
4. Redeploy. Al primo avvio vengono applicate le migrazioni e creato il primo admin.
5. Il cron `*/15 * * * *` (`vercel.json`) richiede il piano **Pro**; su Hobby chiama `/api/cron/dispatch` da uno scheduler esterno con `Authorization: Bearer $CRON_SECRET`.
6. Per i dati reali: *Impostazioni* → incolla il token System User → **Test connessione**; poi *Nuovo cliente* → scegli l'account pubblicitario (l'Instagram viene rilevato in automatico).
   Senza `SEED_DEMO=true` i clienti demo non vengono creati su un DB reale.

## Struttura
```
src/design/tokens.ts      design token (unica fonte) → styles/tokens.css → Tailwind @theme → PDF
src/lib/meta/*            Graph API v26 (ads, instagram, errori, retry), demo data
src/lib/kpi/*             calcolo KPI, variazioni (sentiment), trend
src/lib/performance.ts    orchestrazione + cache; src/lib/dal.ts = accesso dati filtrato per coach
src/lib/pdf/*             documento PDF; src/lib/analysis.ts = AI + verifica numeri
src/lib/services/*        report, invio, schedulazioni (cron)
src/app/(app)/*           dashboard; src/app/api/*  route handlers
```
