# Connettore Claude per ogni Sales Coach — progetto

Data: 2026-12-10 · Stato: approvato dall'utente in chat («Sì, procedi»)

## Intento
Ogni Sales Coach collega **il proprio account Claude** (con il suo abbonamento) al Performance Hub. Un'icona in alto a destra mostra se il suo Claude è collegato. Nella scheda cliente c'è uno spazio, per ora solo predisposto, per l'autoconfigurazione delle campagne Meta: funzionerà solo con Claude collegato.

## Perché così
Anthropic non permette alle app terze di offrire il login claude.ai né di usare i limiti dell'abbonamento (docs «Legal and compliance» di Claude Code). Resta lecito il contrario: la piattaforma espone un **server MCP remoto** e il coach lo aggiunge come *connettore personalizzato* nel proprio Claude (Pro/Max; su Team/Enterprise lo aggiunge l'Owner). Nessuna credenziale Claude passa da noi: è Claude che si autentica verso di noi con OAuth.

## Approcci valutati
1. **Chiave API Anthropic per coach**: semplice, ma è pagamento a consumo, non l'abbonamento. Scartata dall'utente.
2. **Linked billing (Claude Platform OAuth)**: richiede organizzazioni Console, identity provider OIDC, beta. Non è l'abbonamento. Scartata.
3. **Connettore MCP remoto con OAuth (scelta)**: usa l'abbonamento del coach, regolare, nessuna dipendenza esterna.

## Obiettivi
- OAuth 2.1 per MCP: metadati (RFC 9728 e 8414), registrazione dinamica del client (RFC 7591), authorization code + PKCE S256, token di accesso a 1 ora e refresh a 90 giorni con rotazione.
- Endpoint MCP `POST /api/mcp` (JSON-RPC, trasporto HTTP stateless) con strumenti **di sola lettura**: `list_clients`, `get_client_performance`. Il coach vede solo i clienti assegnati (stesso `Actor`/DAL dell'app).
- Icona di stato in alto a destra (desktop e mobile) → pagina `/claude` con indirizzo del connettore da copiare, passi, elenco collegamenti e «Scollega» (revoca).
- Scheda cliente: card «Autoconfigura campagne con Claude», disabilitata e marcata «Prossimamente»; rimanda a `/claude` se non collegato.

## Non-obiettivi
- Creare o modificare campagne (serve token Meta con `ads_management`): lavoro successivo.
- Usare l'abbonamento dal nostro server o salvare credenziali claude.ai.
- Sapere se l'abbonamento del coach è attivo: «collegato» = autorizzazione OAuth valida.

## Vincoli e rischi
- Claude contatta il server dai propri server: il dominio di produzione deve essere raggiungibile pubblicamente (Deployment Protection di Vercel non deve bloccarlo).
- Redirect URI ammessi: `https://claude.ai/api/mcp/auth_callback`, `https://claude.com/api/mcp/auth_callback`, loopback `localhost`/`127.0.0.1` (Claude Code).
- Token salvati solo come hash SHA-256; codici monouso con scadenza 10 minuti.
- Il login in `/oauth/authorize` usa la sessione esistente; senza sessione si passa dal login e si torna all'autorizzazione.
- Non testabile da qui con un account Claude reale: la verifica end-to-end resta al coach/utente.

## Lasciato al builder
Forma esatta dei payload degli strumenti, testi e grafica delle schermate.
