import Image from "next/image";
import Link from "next/link";
import { Plus, ChevronRight } from "lucide-react";
import { ClientList, ExcludeForm } from "@/components/client-list";
import { SyncClientsButton } from "@/components/sync-clients";
import { autoSyncIfDue } from "@/lib/services/client-sync";
import { requireActor } from "@/lib/auth";
import { listClients } from "@/lib/dal";
import { computePerformance } from "@/lib/performance";
import { resolvePreset, todayInRome, formatRange } from "@/lib/dates";
import { Badge, buttonClass, Card, PageHeader } from "@/components/ui";
import { DeltaBadge } from "@/components/delta";
import { KPI } from "@/lib/kpi/definitions";
import { formatInt } from "@/lib/format";
import { ClientAvatar } from "@/components/client-avatar";
import { Reveal } from "@/components/motion/reveal";
import { OrbLeave } from "@/components/orb-screen";
import { Sparkline } from "@/components/motion/sparkline";
import { AnimatedValue } from "@/components/motion/animated-value";

export const metadata = { title: "Clienti" };
export const maxDuration = 60;

/** Oltre questa soglia la dashboard mostra un elenco compatto: i KPI di centinaia di clienti non si caricano in una sola pagina. */
const KPI_CARDS_MAX = 12;

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const initial = { q: sp.q ?? "", coach: sp.coach ?? "", ig: sp.ig === "yes" || sp.ig === "no" ? sp.ig : "", ads: sp.ads === "yes" || sp.ads === "no" ? sp.ads : "", sort: ["az", "za", "new"].includes(sp.sort ?? "") ? sp.sort! : "az" };
  const actor = await requireActor();
  const isAdmin = actor.role === "admin";
  if (isAdmin) await autoSyncIfDue();
  const all = await listClients(actor, { includeInactive: isAdmin });
  const clients = all.filter((c) => c.active);
  const excluded = all.filter((c) => !c.active);
  const period = resolvePreset("last_7", todayInRome());
  const compact = clients.length > KPI_CARDS_MAX;
  const data = compact ? [] : await Promise.all(clients.map((c) => computePerformance(c, period).catch(() => null)));
  const rows = clients.map((c) => ({ id: c.id, name: c.name, logo: c.logoData, coach: c.coach?.name ?? null, ig: c.igUsername, hasAds: !!c.adAccountId, created: c.createdAt ? new Date(c.createdAt).getTime() : 0 }));
  const cards: Record<string, React.ReactNode> = {};
  clients.forEach((c, i) => {
            const d = data[i];
            const a = d?.ads;
            cards[c.id] = (
              <Reveal delay={i * 80}><Link href={`/clients/${c.id}`} className="group block ring-focus rounded-2xl">
                <Card data-fx data-tilt className="fx tilt lift relative h-full overflow-hidden p-5 group-hover:border-sky/60">
                  <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal via-azure to-gold opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  <div className="flex items-start gap-3">
                    <ClientAvatar name={c.name} logo={c.logoData} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-2xl text-navy leading-tight truncate">{c.name}</h3>
                      <p className="text-xs text-mist truncate">{c.coach ? `Coach: ${c.coach.name}` : "Nessun coach assegnato"}{c.igUsername ? ` · @${c.igUsername}` : ""}</p>
                    </div>
                    <ChevronRight className="size-5 text-mist transition duration-300 group-hover:translate-x-1 group-hover:text-navy" />
                  </div>
                  {a?.available ? (
                    <div className="mt-5 grid grid-cols-[1.35fr_1fr_1fr] gap-3">
                      {[["spend", a.totals.spend], ["clicks", a.totals.clicks], ["roas", a.totals.roas]].map(([k, v]) => {
                        const def = KPI[k as string]!;
                        return (
                          <div key={k as string}>
                            <p className="eyebrow">{def.label}</p>
                            <p className="whitespace-nowrap font-display text-[1.55rem] leading-tight text-navy"><AnimatedValue value={v == null ? "—" : def.fmt(v as number)} /></p>
                            <DeltaBadge delta={a.deltas[k as string]} label="" />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-5 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning"><b>Dato non disponibile.</b> {a?.reason ?? "Impossibile calcolare i KPI."}</p>
                  )}
                  {a?.available ? <div className="mt-4 flex items-end justify-between gap-3 border-t border-line-soft pt-3"><div><p className="eyebrow !text-[0.58rem]">Spesa giornaliera</p></div><Sparkline values={a.daily.map((p) => p.spend)} width={150} height={34} /></div> : null}
                  <div className="mt-3 flex items-center gap-2 text-[11px] text-mist">
                    {a?.available ? <span>{formatInt(a.campaignCount)} campagne · {formatInt(a.adsetCount)} gruppi</span> : null}
                    {a?.source === "demo" ? <Badge tone="gold">Dati demo</Badge> : null}
                    {!c.active ? <Badge tone="bad">Disattivato</Badge> : null}
                  </div>
                </Card>
              </Link>{isAdmin ? <div className="mt-1 flex justify-end"><ExcludeForm id={c.id} active label="Escludi" /></div> : null}</Reveal>
            );
  });
  return (
    <>
      <OrbLeave />
      <PageHeader
        title={isAdmin ? "Tutti i clienti" : "I tuoi clienti"}
        subtitle={<>{compact ? `${clients.length} clienti` : <>Ultimi 7 giorni · {formatRange(period.since, period.until)}</>}</>}
        actions={isAdmin ? <div className="flex flex-wrap items-start gap-2"><SyncClientsButton /><Link href="/clients/new" className={buttonClass("gold")}><Plus className="size-4" />Nuovo cliente</Link></div> : null}
      />
      {clients.length === 0 ? (
        <Card className="p-8 text-center sm:p-10">
          <Image src="/art/rail.webp" alt="" aria-hidden width={760} height={719} unoptimized className="mx-auto mb-3 h-auto w-56 sm:w-64" />
          <p className="font-display text-2xl text-navy">Nessun cliente da mostrare</p>
          <p className="mt-2 text-sm text-slate">{isAdmin ? "I clienti vengono importati da Meta all'apertura della dashboard (serve il token in Impostazioni). Puoi anche premere «Sincronizza da Meta»." : "Non hai ancora clienti assegnati. Contatta l'amministratore."}</p>
        </Card>
      ) : (
        <ClientList isAdmin={isAdmin} initial={initial} rows={rows} cards={compact ? undefined : cards} />
      )}
      {isAdmin && excluded.length > 0 ? (
        <details className="mt-8 rounded-2xl border border-line bg-white p-4">
          <summary className="cursor-pointer select-none text-sm font-semibold text-slate">Clienti esclusi ({excluded.length}): non compaiono ai coach e non vengono reimportati</summary>
          <ul className="mt-3 divide-y divide-line-soft">
            {excluded.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-sm text-ink">{c.name}</span>
                <ExcludeForm id={c.id} active={false} label="Ripristina" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
