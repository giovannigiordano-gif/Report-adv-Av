# DECISIONS — scelte tecniche e di design (prese in autonomia)

## Nota sulla richiesta
Il messaggio di istruzioni si interrompeva a metà della sezione *INVIO AUTOMATICO* ("…orario (Europ…"). Ho dedotto il resto:
orario in **Europe/Rome**, più schedulazioni per cliente, **periodo coperto** scelto per ogni schedulazione
(ultimi 7 giorni · settimana precedente lun–dom · ultimi 30 giorni · mese precedente), destinatari personalizzabili (vuoto = quelli del cliente),
coach in copia, pausa/riattiva, prossimo/ultimo invio visibili, nuovi tentativi automatici. Se mancava qualcosa, è un'aggiunta semplice a `schedules`.

## Stack e infrastruttura
- **Next.js 16.5 (App Router) + React 19 + TypeScript strict + Tailwind 4.** I componenti "shadcn-style" sono scritti a mano (CVA + tailwind-merge) senza Radix: meno dipendenze, nessun look da template. I `<select>` sono nativi stilizzati (migliori su mobile).
- **Postgres + Drizzle.** Driver `pg` (Neon via Marketplace imposta `DATABASE_URL`/`POSTGRES_URL`). **Senza `DATABASE_URL` si usa PGlite** (Postgres in WASM, in memoria): è il "modo demo" per sviluppo, test automatici e primo deploy senza DB. Le migrazioni girano in `npm run build` e, per sicurezza, anche al primo avvio di ogni istanza (idempotenti).
- **Auth:** bcryptjs (cost 12; puro JS, nessun binario nativo su Vercel), sessioni opache a 256 bit salvate come SHA-256 in DB, cookie `httpOnly`/`secure`/`sameSite=lax`, scadenza 14 giorni, rate-limit login per IP+email, reset password = invalidazione delle sessioni. `proxy.ts` è solo un gate leggero; la verifica vera è nel DAL e nelle route.
- **Primo admin:** da `ADMIN_EMAIL`/`ADMIN_PASSWORD` al primo avvio. In produzione, senza queste variabili nessun admin viene creato (e il login lo segnala): niente password di default.
- **Token Meta:** AES-256-GCM (`SETTINGS_ENCRYPTION_KEY`), fallback `META_ACCESS_TOKEN`. In produzione la chiave di cifratura è obbligatoria.
- **PDF:** `@react-pdf/renderer` lato server, grafici disegnati in SVG. Font **Nudge** (convertito da woff2 a ttf perché react-pdf non legge woff2) e **Inter** (statici 400–800) in `assets/fonts`. Il PDF usa Inter e non Helvetica: stesso fallback del sito ma con cifre tabellari e glifi garantiti (€, –, ↑, ↓).
- **PDF su Blob/DB:** con `BLOB_READ_WRITE_TOKEN` i PDF vanno su Vercel Blob (accesso pubblico con suffisso casuale, ma l'URL **non viene mai esposto**: il download passa da una route autenticata e filtrata per coach); senza, restano nel DB (bytea).
- **Cron:** `vercel.json` esegue `/api/cron/dispatch` ogni 15 minuti (richiede piano **Pro**: il piano Hobby ammette solo cron giornalieri; su Hobby si può chiamare l'endpoint da un cron esterno con `Authorization: Bearer $CRON_SECRET`). Il job reclama ogni schedulazione con un UPDATE condizionato su `next_run_at` (compare-and-set): più invocazioni concorrenti non duplicano l'invio. Se un invio fallisce: nuovo tentativo dopo 30 minuti, massimo 2, poi si riprogramma alla prossima occorrenza. I run in ritardo calcolano il periodo dal giorno *programmato*, non da quello effettivo. `CRON_SECRET` è obbligatorio in produzione.

## Dati e KPI
- **Formato italiano deterministico** (`lib/format.ts`, non dipende dalla ICU del server): `32.114`, `€ 282,52`, `4,46%`, `3,03x`. Date: `30 novembre – 6 dicembre 2026`.
- **"Ultimi 7/30 giorni"** = giorni chiusi, fino a *ieri* (oggi è incompleto). "Mese corrente" = dal 1° a ieri.
- **Periodo precedente** = pari durata, adiacente. Variazione colorata per significato (vedi KPI_MAPPING.md); sotto lo 0,5% = "stabile".
- **Acquisti:** si usa un solo `action_type` per priorità (`purchase` → `omni_purchase` → …), mai la somma. ROAS/CPA mostrano "—" se non ci sono acquisti (mai `0,0x`). Click = `clicks` (tutti i click) come nel report originale.
- **Cache Meta in DB** (`cache_entries`): dati giornalieri per inserzione; un giorno è definitivo quando è stato scaricato ≥ 3 giorni dopo la sua fine, altrimenti si riscarica se più vecchio di 30 minuti (ultimi 3 giorni sempre freschi). Reach/frequenza (non additivi) in cache per periodo (definitivi se chiusi, altrimenti 1 h). In caso di errore Meta si serve la cache. Retry con backoff esponenziale + jitter su rate limit/errori transitori; errori tradotti in italiano (token scaduto/revocato, permessi mancanti, rate limit, account disattivato…).
- **Instagram:** rilevamento automatico in 3 passi (pagine promosse → IG associati all'ad account → IG del Business proprietario); un solo candidato = collegato con foto/username da confermare, 0 o >1 = selettore manuale con tutti gli IG accessibili; sempre modificabile. `impressions` è deprecata → `views`. I follower a inizio periodo si ricostruiscono dalla variazione giornaliera (solo ultimi 30 giorni) + snapshot giornalieri; se impossibile → "Dato non disponibile" con motivo.
- **"Costo per follower"** compare solo se esiste una campagna con obiettivo follower/profilo.
- **Top 3 inserzioni:** per valore acquisti, o per click se non ci sono acquisti. Miniature da `creative.thumbnail_url` (480 px), scaricate lato server e incorporate nel PDF (con segnaposto se non disponibili).
- **Valuta:** assunta EUR.

## Analisi AI
- Modello da `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Prompt di sistema in italiano: ≤ 250 parole, 3–5 punti con numeri + 2–3 azioni, **divieto di citare numeri non presenti nei dati**, regole sul segno delle variazioni (CPC/CPM/CPA ↑ = peggio).
- **Controllo anti-invenzione:** ogni numero della risposta è verificato contro il JSON inviato (tolleranza di arrotondamento); se non torna si riprova una volta, poi si usa l'analisi automatica a regole. Senza `ANTHROPIC_API_KEY` si usa lo stesso fallback (segnalato come "Automatica").
- Salvata per (cliente, periodo); modificabile a mano; PDF e invio usano il testo salvato (se manca viene generata).

## Dashboard / PDF
- Colori delle variazioni sempre per significato. Nomi lunghi vanno a capo (mai troncati). Numero di campagne, gruppi e inserzioni mostrati separati.
- Il PDF è composto da pagine esplicite (copertina, panoramica, andamento, campagne, top inserzioni, Instagram, analisi, contatti): nessuna pagina vuota, "Pagina X di Y" corretto. I test automatici (`tests/pdf.test.ts`) rendono il PDF e verificano pagine non vuote, numerazione, formato italiano, assenza di testi interni/finti.
- Titolo: "Report Performance Meta Ads & Instagram"; sottotitolo dinamico (settimanale/mensile/personalizzato). Footer "Documento riservato a <Cliente>". Contatti: coach di riferimento + agenzia (`Info@abbigliamentovincente.com` – `353 489 0235`).
- **Branding:** navy `#013570` confermato dal CSS Elementor del sito; gli altri valori sono quelli forniti. Il logo originale è già in versione "per sfondo scuro" (lettere bianche): ne ho derivato la versione per sfondo chiaro (lettere navy). Design token definiti una volta in `src/design/tokens.ts` → generano `src/styles/tokens.css` (CSS variables, `npm run tokens`) → tema Tailwind (`@theme`) → PDF (import diretto).
- ⚠️ Il font Nudge scaricato dal sito ha nome interno *"VC Nudge Trial"*: se è una versione di prova, verificare la licenza per uso commerciale.
- La skill `frontend-design` non era disponibile in questa sessione: ho curato il design a mano (palette, tipografia Nudge/Inter, componenti custom).

## Sicurezza / permessi
- Il filtro per coach è nel DAL (`lib/dal.ts`): ogni query riceve l'`Actor` e applica `clients.coach_id = actor.id AND active` (admin: nessun filtro). Cliente non accessibile ⇒ **404**. Le route API usano `apiActor()` + DAL; le route Meta sono solo admin (403). Test: `tests/access.test.ts` (DAL) e `tests/api-access.test.ts` (route).
- Cliente disattivato = sparisce per i coach; coach disattivato = non può più accedere.

## Dati demo
`SEED_DEMO` (automatico senza DB) crea 2 coach e 2 clienti: **Giolia Project Account** (riproduce esattamente i numeri del report di esempio per la settimana completa più recente; Instagram "non disponibile per permessi" per mostrare il caso) e **Boutique Aurora** (Instagram completo e campagna follower). I dati sono ancorati alla data odierna. Password demo dei coach: `DEMO_COACH_PASSWORD` (in dev `demo1234`).

## Deploy
Non ho potuto pubblicare su Vercel: nella sessione non c'è un `VERCEL_TOKEN` (né accesso al tuo account). Tutto è pronto per l'import/`scripts/deploy.sh`; vedi README.
