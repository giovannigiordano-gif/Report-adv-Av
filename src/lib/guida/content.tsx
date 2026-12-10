import type { ReactNode } from "react";

/**
 * CONTENUTO DELLA GUIDA ONLINE (/guida).
 * Va aggiornato a ogni modifica visibile agli utenti: aggiungi una voce in NOVITA (la più recente in alto),
 * aggiorna le sezioni toccate e la data GUIDA_UPDATED. Si pubblica insieme al resto dell'app.
 */
export const GUIDA_UPDATED = "10 dicembre 2026";

export const NOVITA: { date: string; text: string }[] = [
  { date: "10 dic 2026", text: "Nuovo menu «Team» per gli amministratori: creano e gestiscono altri admin e coach, con protezioni (nessuno può disattivare se stesso e resta sempre almeno un admin)." },
  { date: "10 dic 2026", text: "«Il mio account»: ognuno cambia la propria password. Solo gli amministratori possono reimpostare quelle degli altri." },
  { date: "10 dic 2026", text: "Scheda cliente: «Genera con il mio Claude» scrive l'analisi discorsiva, leggera e in positivo, con il TUO abbonamento Claude (connettore) e la salva da sola: finisce nel report in automatico. Chi si era già collegato deve scollegare e ricollegare Claude per autorizzare il salvataggio." },
  { date: "10 dic 2026", text: "Elenco clienti con più filtri (coach, Instagram, account pubblicitario, ordinamento) e ricerca con suggerimenti." },
  { date: "10 dic 2026", text: "Collega il tuo Claude: ogni coach può usare il proprio abbonamento Claude per interrogare i dati dei propri clienti (sola lettura)." },
  { date: "10 dic 2026", text: "Icona «Claude collegato» in alto a destra e nuovo spazio «Autoconfigura campagne con Claude» nella scheda cliente (in arrivo)." },
  { date: "10 dic 2026", text: "Nuovi account per tutto il team: 5 Sales Coach e 3 amministratori." },
  { date: "10 dic 2026", text: "I clienti si importano da soli da Meta; con «Escludi» si tolgono dall'elenco. Aggiunta la ricerca e la scheda cliente è più veloce." },
  { date: "10 dic 2026", text: "Nuova grafica con animazioni di caricamento (orb) ed elementi 3D." },
];

export type Section = { id: string; title: string; adminOnly?: boolean; body: ReactNode };

const Steps = ({ items }: { items: ReactNode[] }) => (
  <ol className="mt-3 list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-royal">{items.map((s, i) => <li key={i}>{s}</li>)}</ol>
);
const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-gold">{items.map((s, i) => <li key={i}>{s}</li>)}</ul>
);

export function sections(appUrl: string): Section[] {
  return [
    {
      id: "accesso", title: "Come si accede",
      body: (<>
        <p>La piattaforma è qui: <a className="font-semibold text-royal underline-offset-2 hover:underline" href={appUrl}>{appUrl}</a></p>
        <Steps items={[
          <>Apri l&apos;indirizzo e inserisci <b>email</b> e <b>password</b> (i coach trovano le proprie in fondo a questa guida; gli admin le ricevono a parte). Al primo accesso cambia la password da <b>Il mio account</b>.</>,
          <>Dopo l&apos;accesso vedi i tuoi clienti. Per uscire usa il pulsante in basso nel menu (o l&apos;icona in alto sul telefono).</>,
          <>Se la password non funziona, chiedi a un amministratore di reimpostarla.</>,
        ]} />
        <p className="mt-3"><b>Due ruoli.</b> Il <b>Sales Coach</b> vede solo i clienti che gli sono assegnati. L&apos;<b>Amministratore</b> vede tutti i clienti e gestisce coach e impostazioni.</p>
      </>),
    },
    {
      id: "clienti", title: "L'elenco clienti",
      body: (<>
        <p>La pagina iniziale mostra i clienti con i numeri principali. I clienti arrivano <b>da soli da Meta</b>: ogni account pubblicitario diventa un cliente.</p>
        <List items={[
          <><b>Ricerca</b>: scrivi nome, coach o Instagram (anche senza accenti) e scegli un suggerimento dall&apos;elenco con il mouse o con le frecce e Invio.</>,
          <><b>Filtri</b>: restringi l&apos;elenco per <b>coach</b> (o «Nessun coach assegnato»), <b>Instagram</b> collegato o no, <b>account pubblicitario</b> collegato o no, e scegli l&apos;<b>ordinamento</b>. I filtri si possono combinare, restano nell&apos;indirizzo della pagina e «Azzera i filtri» li toglie tutti.</>,
          <><b>Escludi</b>: toglie il cliente dall&apos;elenco e non verrà reimportato. Lo trovi in «Clienti esclusi», da dove puoi <b>Ripristinarlo</b>.</>,
          <><b>Sincronizza da Meta</b> (admin): importa subito i nuovi account. Ogni 6 ore, all&apos;apertura della dashboard, parte anche da solo.</>,
          <><b>Assegnare un cliente a un coach</b> (admin): apri il cliente → Modifica → scegli il coach.</>,
        ]} />
      </>),
    },
    {
      id: "scheda", title: "La scheda cliente",
      body: (<>
        <p>Aprendo un cliente vedi l&apos;andamento delle campagne Meta Ads e di Instagram per il periodo scelto.</p>
        <List items={[
          <><b>Periodo</b>: ultimi 7 giorni, ultimi 30 giorni, mese corrente, mese precedente.</>,
          <><b>KPI e campagne</b>: spesa, risultati, costi e andamento di ogni campagna. Se l&apos;obiettivo è far crescere i follower, la campagna è indicata come tale.</>,
          <><b>Instagram</b>: si collega da solo quando c&apos;è un solo profilo possibile; altrimenti si sceglie da Modifica cliente.</>,
          <><b>Analisi</b>: premi <b>«Genera con il mio Claude»</b> (serve il tuo Claude collegato, vedi più sotto). Si apre Claude con la richiesta già scritta: premi invio se non parte da sola. Claude legge i dati dal connettore, scrive un commento leggero e in positivo con i soli numeri reali del periodo e lo salva qui: l'analisi compare da sola. Puoi poi correggerla a mano e salvarla: il testo salvato finisce nel PDF e nell'invio in automatico. Sotto «Altre versioni» trovi la versione automatica discorsiva e quella tecnica. Se non la generi, viene creata alla prima generazione del PDF.</>,
          <><b>Scarica PDF</b>: crea il report brandizzato del periodo. <b>Invia ora</b>: lo manda per email ai destinatari del cliente.</>,
        ]} />
        <p className="mt-3">La prima apertura può richiedere qualche secondo, perché i dati vengono letti da Meta in quel momento.</p>
      </>),
    },
    {
      id: "report", title: "Storico report e invii",
      body: (<>
        <List items={[
          <><b>Storico report</b>: tutti i PDF generati o inviati, con data, periodo, stato (Generato, In invio, Inviato, Invio fallito) e pulsante per riscaricarli.</>,
          <><b>Invii automatici</b>: dalla scheda cliente si può creare una schedulazione (giorno e ora, fuso Europe/Rome). <b>Al momento gli invii non partono da soli</b>: i report si scaricano a mano con «Scarica PDF».</>,
        ]} />
      </>),
    },
    {
      id: "claude", title: "Collegare il proprio Claude",
      body: (<>
        <p>Ogni coach può collegare il <b>proprio</b> account Claude e chiedere in chat, per esempio, <i>«Com&apos;è andato il cliente X nell&apos;ultimo mese?»</i>. Usa il tuo abbonamento: la piattaforma non vede mai la tua password di Claude, e Claude legge soltanto i dati dei tuoi clienti.</p>
        <Steps items={[
          <>In Claude (sito o app) vai su <b>Personalizza → Connettori → Aggiungi → Aggiungi connettore personalizzato</b>.</>,
          <>Incolla l&apos;indirizzo <code className="rounded bg-cream-soft px-1.5 py-0.5 text-[13px]">{appUrl}/api/mcp</code>.</>,
          <>Claude ti porta alla piattaforma: accedi con le tue credenziali e premi <b>Autorizza</b>.</>,
          <>Fatto: in alto a destra della piattaforma compare «Claude collegato». Per scollegarlo, apri la pagina <b>Claude</b> e premi «Scollega».</>,
        ]} />
        <p className="mt-3">Serve un piano Claude <b>Pro o Max</b>. Con Team o Enterprise il connettore lo aggiunge il Proprietario dell&apos;organizzazione. Claude legge solo i tuoi clienti e può salvare soltanto il testo delle analisi dei report: non modifica campagne, clienti o utenti. Con il tuo Claude collegato, il pulsante <b>«Genera con il mio Claude»</b> della scheda cliente scrive l&apos;analisi discorsiva con il tuo abbonamento. Lo spazio «Autoconfigura campagne con Claude» arriverà più avanti.</p>
      </>),
    },
    {
      id: "admin-team", title: "Gestire il team (admin e coach)", adminOnly: true,
      body: (<>
        <p>Dal menu <b>Team</b>, in due elenchi: Amministratori e Sales Coach.</p>
        <List items={[
          <><b>Nuovo utente</b>: nome, email (è il login), ruolo (Sales Coach o Amministratore), telefono (compare nel PDF) e password iniziale di almeno 8 caratteri.</>,
          <><b>Cambiare ruolo</b>: apri l&apos;utente e scegli il ruolo; puoi promuovere un coach o riportare un admin a coach.</>,
          <><b>Reimposta password</b>: vale per chiunque, admin compresi. Le sessioni aperte di quell&apos;utente vengono chiuse.</>,
          <><b>Disattiva</b>: togli la spunta «Account attivo»: l&apos;utente non può più entrare e il suo Claude viene scollegato.</>,
          <><b>Protezioni</b>: non puoi disattivare te stesso né toglierti il ruolo di admin, e deve restare sempre almeno un admin attivo.</>,
        ]} />
        <p className="mt-3"><b>I coach non possono</b> creare utenti, cambiare ruoli o reimpostare le password degli altri: possono cambiare solo la propria, da <b>Il mio account</b> (clic sul proprio nome nel menu, o sull&apos;icona persona in alto sul telefono).</p>
        <p className="mt-3">Le password mostrate in fondo a questa guida sono quelle <b>iniziali</b> dei coach: se ne reimposti una o un coach la cambia, la guida non si aggiorna da sola.</p>
      </>),
    },
    {
      id: "admin-impostazioni", title: "Impostazioni e collegamento a Meta", adminOnly: true,
      body: (<>
        <p>Dal menu <b>Impost.</b>:</p>
        <List items={[
          <><b>Stato integrazioni</b>: mostra se Meta, analisi AI, email e archivio PDF sono attivi.</>,
          <><b>Token Meta</b>: è la chiave con cui la piattaforma legge i dati da Meta. Per sostituirlo, incollalo nel campo e salva. <b>Quello attuale scade il 7 febbraio 2027</b>: va rinnovato prima di quella data, altrimenti i dati non si aggiornano.</>,
          <><b>Test connessione</b>: verifica il token e mostra quanti account pubblicitari e profili Instagram vede. Può richiedere fino a circa un minuto.</>,
          <><b>Mittente email</b>: nome e indirizzo con cui partono i report.</>,
        ]} />
      </>),
    },
    {
      id: "problemi", title: "Problemi frequenti",
      body: (<List items={[
        <><b>Non vedo un cliente.</b> Potrebbe essere escluso (guarda «Clienti esclusi») oppure non assegnato a te: chiedi a un admin.</>,
        <><b>I numeri sono a zero o non si caricano.</b> Controlla che il token Meta sia valido (Impostazioni → Test connessione) e riprova dopo qualche secondo.</>,
        <><b>Manca l&apos;Instagram.</b> Apri Modifica cliente e scegli il profilo giusto.</>,
        <><b>«Troppi tentativi».</b> Aspetta qualche minuto e riprova.</>,
        <><b>Claude non si collega.</b> Controlla di avere Pro o Max (o che il Proprietario abbia aggiunto il connettore) e di aver usato l&apos;indirizzo completo che finisce con /api/mcp.</>,
      ]} />),
    },
  ];
}
