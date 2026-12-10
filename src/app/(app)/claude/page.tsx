import { headers } from "next/headers";
import { Unplug } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { disconnectClaudeAction } from "@/app/actions/claude";
import { listConnections, originFromHeaders } from "@/lib/claude/oauth";
import { Badge, buttonClass, Card, Notice, PageHeader } from "@/components/ui";
import { CopyField } from "@/components/copy-field";

export const metadata = { title: "Collega Claude" };
export const dynamic = "force-dynamic";

const fmt = (d: Date) => new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome" }).format(d);

export default async function ClaudePage({ searchParams }: { searchParams: Promise<{ errore?: string }> }) {
  const actor = await requireActor();
  const conns = await listConnections(actor.id);
  const url = `${originFromHeaders(await headers())}/api/mcp`;
  const sp = await searchParams;
  const steps: [string, React.ReactNode][] = [
    ["Apri i connettori di Claude", <>In Claude (claude.ai o app) vai su <b>Personalizza → Connettori → Aggiungi → Aggiungi connettore personalizzato</b>.</>],
    ["Incolla questo indirizzo", <div className="mt-2"><CopyField value={url} label="Indirizzo del connettore" /></div>],
    ["Accedi e autorizza", <>Claude ti porta qui: entra con le tue credenziali del Performance Hub e premi <b>Autorizza</b>.</>],
    ["Usalo in chat", <>Chiedi, per esempio: <i>«Com&apos;è andato il mio cliente X nell&apos;ultimo mese?»</i>. Claude legge i dati dei tuoi clienti con il tuo abbonamento.</>],
  ];
  return (
    <>
      <PageHeader title="Collega il tuo Claude" subtitle="Usi il tuo account Claude: la piattaforma non vede mai la tua password né il tuo abbonamento." actions={<Badge tone={conns.length ? "good" : "neutral"}>{conns.length ? "Claude collegato" : "Non collegato"}</Badge>} />
      {sp.errore ? <div className="mb-4"><Notice tone="bad" title="Richiesta non valida">Il collegamento non è andato a buon fine. Riprova ad aggiungere il connettore da Claude.</Notice></div> : null}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-2xl text-navy">Come si collega</h2>
          <ol className="mt-4 space-y-4">
            {steps.map(([title, body], i) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-navy font-display text-sm text-gold">{i + 1}</span>
                <div className="min-w-0 flex-1 text-sm text-slate"><p className="font-semibold text-ink">{title}</p>{body}</div>
              </li>
            ))}
          </ol>
          <p className="mt-5 rounded-xl bg-cream-soft px-4 py-3 text-xs text-slate">Serve un piano Claude <b>Pro o Max</b>. Con Team o Enterprise il connettore lo aggiunge il Proprietario dell&apos;organizzazione. Claude legge solo i tuoi clienti e può salvare soltanto il testo delle analisi dei report.</p>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="text-2xl text-navy">Collegamenti attivi</h2>
          {conns.length === 0 ? (
            <p className="mt-3 text-sm text-slate">Nessun Claude collegato. Quando autorizzi il connettore compare qui.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line-soft">
              {conns.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 text-sm"><p className="font-semibold text-ink">Claude</p><p className="text-xs text-mist">Collegato il {fmt(c.createdAt)}{c.lastUsedAt ? ` · usato il ${fmt(c.lastUsedAt)}` : " · mai usato"}</p></div>
                  <form action={disconnectClaudeAction}><input type="hidden" name="id" value={c.id} /><button className={buttonClass("outline", "sm", "hover:text-negative")}><Unplug className="size-3.5" />Scollega</button></form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
