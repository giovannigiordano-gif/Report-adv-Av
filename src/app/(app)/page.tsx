import Link from "next/link";
import { Plus, ChevronRight } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { listClients } from "@/lib/dal";
import { computePerformance } from "@/lib/performance";
import { resolvePreset, todayInRome, formatRange } from "@/lib/dates";
import { Badge, buttonClass, Card, PageHeader } from "@/components/ui";
import { DeltaBadge } from "@/components/delta";
import { KPI } from "@/lib/kpi/definitions";
import { formatInt } from "@/lib/format";
import { ClientAvatar } from "@/components/client-avatar";

export const metadata = { title: "Clienti" };

export default async function Home() {
  const actor = await requireActor();
  const clients = await listClients(actor);
  const period = resolvePreset("last_7", todayInRome());
  const data = await Promise.all(clients.map((c) => computePerformance(c, period).catch(() => null)));
  return (
    <>
      <PageHeader
        title={actor.role === "admin" ? "Tutti i clienti" : "I tuoi clienti"}
        subtitle={<>Ultimi 7 giorni · {formatRange(period.since, period.until)}</>}
        actions={actor.role === "admin" ? <Link href="/clients/new" className={buttonClass("gold")}><Plus className="size-4" />Nuovo cliente</Link> : null}
      />
      {clients.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-display text-2xl text-navy">Nessun cliente da mostrare</p>
          <p className="mt-2 text-sm text-slate">{actor.role === "admin" ? "Crea il primo cliente collegando account pubblicitario e Instagram." : "Non hai ancora clienti assegnati. Contatta l'amministratore."}</p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {clients.map((c, i) => {
            const d = data[i];
            const a = d?.ads;
            return (
              <Link key={c.id} href={`/clients/${c.id}`} className="group">
                <Card className="p-5 h-full transition group-hover:shadow-lg group-hover:-translate-y-0.5 group-hover:border-sky">
                  <div className="flex items-start gap-3">
                    <ClientAvatar name={c.name} logo={c.logoData} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-2xl text-navy leading-tight truncate">{c.name}</h3>
                      <p className="text-xs text-mist truncate">{c.coach ? `Coach: ${c.coach.name}` : "Nessun coach assegnato"}{c.igUsername ? ` · @${c.igUsername}` : ""}</p>
                    </div>
                    <ChevronRight className="size-5 text-mist group-hover:text-navy transition" />
                  </div>
                  {a?.available ? (
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      {[["spend", a.totals.spend], ["clicks", a.totals.clicks], ["roas", a.totals.roas]].map(([k, v]) => {
                        const def = KPI[k as string]!;
                        return (
                          <div key={k as string}>
                            <p className="eyebrow">{def.label}</p>
                            <p className="font-display text-2xl text-navy tabular">{v == null ? "—" : def.fmt(v as number)}</p>
                            <DeltaBadge delta={a.deltas[k as string]} label="" />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-5 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning"><b>Dato non disponibile.</b> {a?.reason ?? "Impossibile calcolare i KPI."}</p>
                  )}
                  <div className="mt-4 flex items-center gap-2 text-[11px] text-mist">
                    {a?.available ? <span>{formatInt(a.campaignCount)} campagne · {formatInt(a.adsetCount)} gruppi</span> : null}
                    {a?.source === "demo" ? <Badge tone="gold">Dati demo</Badge> : null}
                    {!c.active ? <Badge tone="bad">Disattivato</Badge> : null}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
