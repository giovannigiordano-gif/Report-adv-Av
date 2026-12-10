# HANDOFF — Performance Hub · Abbigliamento Vincente

Documento per l'agente che lavora **in locale** (con accesso al browser e al CLI dell'utente). L'app è completa e testata con dati demo: manca solo il **deploy su Vercel** e il collegamento ai servizi reali, che dall'ambiente cloud non era possibile (nessuna credenziale Vercel).

## Dove si trova il codice
- Repo: `giovannigiordano-gif/Report-adv-Av` — branch **`claude/av-performance-hub-hxmnyy`** (non c'è PR e non va aperta senza richiesta).
- Documenti da leggere prima: `README.md` (setup/env), `DECISIONS.md` (tutte le scelte), `KPI_MAPPING.md` (campo Meta, formula e confronto di ogni KPI), `.env.example`.

## Stato
- Next.js 16 (App Router) + TS strict + Tailwind 4 + Drizzle/Postgres + Recharts + @react-pdf/renderer + Anthropic SDK + Resend + Vercel Blob + Vercel Cron.
- `npx tsc --noEmit` pulito · `npx vitest run` → 6 file, 50 test passati · `npm run build` ok.
- Senza `DATABASE_URL` usa PGlite in memoria con 2 clienti demo (Giolia Project Account, Boutique Aurora). Login demo in sviluppo: `admin@demo.local` / `demo1234`, coach `marco.rossi@abbigliamentovincente.com` / `demo1234`.
- UI appena ridisegnata (design system v2: hero cliente, KPI animati, sparkline, nav a sezioni, skeleton, motion con `prefers-reduced-motion`).

## Cosa NON è stato verificato (nessuna chiave disponibile)
API reali Meta (Ads/Instagram), Claude (senza `ANTHROPIC_API_KEY` usa il testo automatico a regole), invio Resend, Vercel Blob, Neon e il deploy vero. Vanno provati dal vivo.

## Compiti, in ordine
1. **Setup locale**: `git fetch origin claude/av-performance-hub-hxmnyy && git checkout claude/av-performance-hub-hxmnyy && npm install && npm test && npm run dev`. Verifica che partano login e dashboard demo.
2. **Deploy su Vercel** (il compito principale):
   - Importa il repo (Framework: Next.js) o usa `vercel` CLI / `scripts/deploy.sh` con `VERCEL_TOKEN` creato dall'utente.
   - Collega **Neon** da Marketplace (imposta `DATABASE_URL`/`POSTGRES_URL`) e crea uno store **Blob** (`BLOB_READ_WRITE_TOKEN`).
   - Variabili obbligatorie in produzione: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SETTINGS_ENCRYPTION_KEY` (genera con `openssl rand -base64 32`), `CRON_SECRET` (idem). Poi `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`), `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` (dominio verificato su Resend). Opzionale `META_ACCESS_TOKEN` (alternativa: incollarlo in *Impostazioni*).
   - **Non committare mai segreti**; `.env*` è già in `.gitignore` tranne `.env.example`. Non incollare le chiavi in chat.
   - Il build esegue `tsx scripts/migrate.ts` (migrazioni Drizzle) poi `next build`; al primo avvio viene creato il primo admin da `ADMIN_EMAIL`/`ADMIN_PASSWORD`. In produzione non esiste password di default.
   - Per i dati demo su DB reale: `SEED_DEMO=true` (di norma NO).
3. **Cron**: `vercel.json` esegue `/api/cron/dispatch` ogni 15 minuti → richiede piano **Pro**. Su Hobby: cambiare in giornaliero oppure chiamare l'endpoint da uno scheduler esterno con `Authorization: Bearer $CRON_SECRET`.
4. **Collegamento reale a Meta**: *Impostazioni → token System User → Test connessione*. Permessi richiesti: `ads_read`, `business_management`, `instagram_basic`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`. Poi *Nuovo cliente* → scegli l'ad account (rilevamento Instagram automatico) e confronta i numeri con Ads Manager. API Graph v26.0.
5. **Smoke test in produzione** (con Playwright o a mano): login admin; creazione coach e cliente; coach vede SOLO i propri clienti; dashboard; *Genera con AI*; *Scarica PDF* (8 pagine, nessuna vuota, "Pagina X di Y"); *Invia ora* (richiede Resend); creare una schedulazione e sollevare il cron manualmente con `curl -H "Authorization: Bearer $CRON_SECRET" https://<dominio>/api/cron/dispatch`.
6. Se qualcosa non torna con i dati reali, correggere e documentare in `DECISIONS.md`.

## Trappole note
- Dopo `npm run build` ferma il vecchio `next start` (`pkill -f next-server`) o servirà chunk obsoleti (errori 500/ChunkLoadError).
- `typescript` è ^7 e `next` ^16: non fare downgrade.
- Il font **Nudge** del sito ha nome interno "VC Nudge Trial": chiedere all'utente se la licenza copre l'uso commerciale.
- La valuta è assunta EUR. L'"ultimo 7 giorni" = 7 giorni chiusi fino a ieri.
- Lo spec originale dell'utente era troncato a "orario (Europ…" nella parte sull'invio automatico: ho assunto Europe/Rome e deciso gli altri campi (vedi `DECISIONS.md`). Se l'utente ne ha di diversi, adeguare `schedules`.
- Commit: terminare i messaggi con le righe di attribuzione richieste dalla sessione, se presenti.

## Definizione di fatto
URL Vercel funzionante, login admin ok, migrazioni applicate, almeno un cliente reale con dati Meta corretti, PDF scaricabile, invio email di prova riuscito, cron verificato, nessun segreto nel repo. Riportare all'utente URL, cosa è stato provato e cosa no.
