import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, CalendarClock } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { getAnalysis, getClient, listClients } from "@/lib/dal";
import { autoLinkInstagram } from "@/lib/services/client-sync";
import { computePerformance, type PerformanceData } from "@/lib/performance";
import { formatRange, parsePeriodParams, periodSubtitle, todayInRome, addDays } from "@/lib/dates";
import { formatEuro, formatInt, formatNumber, formatPercent, formatRoas } from "@/lib/format";
import { computeDelta, KPI } from "@/lib/kpi/definitions";
import { Badge, buttonClass, Card, Notice, SectionTitle } from "@/components/ui";
import { DeltaBadge } from "@/components/delta";
import { Kpi } from "@/components/kpi-card";
import { SectionNav } from "@/components/section-nav";
import { Reveal } from "@/components/motion/reveal";
import { Sparkline } from "@/components/motion/sparkline";
import { ClientAvatar } from "@/components/client-avatar";
import { OrbLeave } from "@/components/orb-screen";
import { PeriodSelector } from "@/components/period-selector";
import { DailyBars, MiniBars, TrendArea } from "@/components/charts";
import { AnalysisBox } from "@/components/analysis-box";
import { ReportActions } from "@/components/send-now";
import { CampaignAutopilot } from "@/components/campaign-autopilot";
import { listConnections } from "@/lib/claude/oauth";
import type { Delta } from "@/lib/kpi/types";
/* eslint-disable @next/next/no-img-element */

export const maxDuration = 60;

function Unavailable({ title, reason }: { title: string; reason: string }) {
  return <Notice tone="warn" title={`${title}: Dato non disponibile`}>{reason}</Notice>;
}

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string; da?: string; a?: string }> }) {
  const actor = await requireActor();
  const { id } = await params;
  const sp = await searchParams;
  const found = await getClient(actor, id);
  if (!found) notFound();
  const client = found;
  const igLinked = autoLinkInstagram(found); // collega da solo l'Instagram se è l'unico candidato, in parallelo ai dati Ads
  const today = todayInRome();
  const { preset, period } = parsePeriodParams(sp, today);
  const [clients, data, analysis, claudeConns] = await Promise.all([listClients(actor), computePerformance(client, period, { igClient: igLinked }), getAnalysis(actor, id, period.since, period.until), listConnections(actor.id).catch(() => [])]);
  const periodQuery = new URLSearchParams({ periodo: preset, ...(preset === "custom" ? { da: period.since, a: period.until } : {}) }).toString();
  const { ads, instagram: ig } = data;
  const t = ads.totals, d = ads.deltas;
  const trend4 = ads.trend.slice(-4);

  return (
    <div className="space-y-2">
      <OrbLeave />
      <header className="grain relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-navy to-navy-deep p-5 text-white shadow-[0_30px_60px_-30px_rgba(1,53,112,.8)] sm:p-8">
        <span aria-hidden className="absolute -right-16 -top-20 size-72 rounded-full bg-royal/50 blur-2xl" style={{ animation: "floaty 14s ease-in-out infinite" }} />
        <span aria-hidden className="absolute -bottom-24 left-1/3 size-64 rounded-full bg-azure/20 blur-3xl" style={{ animation: "drift 18s ease-in-out infinite" }} />
        
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <ClientAvatar name={client.name} logo={client.logoData} className="size-16 !rounded-2xl text-2xl ring-4 ring-white/10 sm:size-20" />
            <div className="min-w-0">
              <p className="eyebrow !text-gold">Performance cliente</p>
              <h1 className="mt-1.5 break-words text-4xl leading-[0.95] sm:text-5xl">{client.name}</h1>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-white/10 px-3 py-1 font-semibold backdrop-blur">{periodSubtitle(period)}</span>
                <span className="rounded-full bg-white/5 px-3 py-1 text-sky">vs {formatRange(data.previous.since, data.previous.until)}</span>
                {client.coach ? <span className="rounded-full bg-gold/15 px-3 py-1 font-semibold text-gold">Coach · {client.coach.name}</span> : null}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/clients/${id}/schedules`} className="shine inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"><CalendarClock className="size-4" />Invii automatici</Link>
            {actor.role === "admin" ? <Link href={`/clients/${id}/edit`} className="shine inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"><Pencil className="size-4" />Modifica</Link> : null}
          </div>
        </div>
      </header>
      <div className="h-4" />

      <PeriodSelector clientId={id} clients={clients.map((c) => ({ id: c.id, name: c.name }))} preset={preset} since={period.since} until={period.until} maxDate={today} />
      <div className="pt-4"><ReportActions clientId={id} periodQuery={periodQuery} recipients={client.recipients} coachEmail={client.coach?.email} /></div>
      <div className="pt-4"><CampaignAutopilot connected={claudeConns.length > 0} /></div>

      {ads.source === "demo" ? <div className="pt-2"><Notice tone="info" title="Dati demo">Questo cliente usa dati dimostrativi: collega un account pubblicitario reale dalla scheda cliente.</Notice></div> : null}

      <div className="pt-3"><SectionNav items={[{ id: "ads", label: "Investimento" }, { id: "vendite", label: "Vendite" }, { id: "andamento", label: "Andamento" }, { id: "campagne", label: "Campagne" }, { id: "creativita", label: "Creatività" }, { id: "instagram", label: "Instagram" }, { id: "analisi", label: "Analisi" }]} /></div>

      {/* ───────── META ADS ───────── */}
      <SectionTitle id="ads" n="01" sub="Quanto hai investito e quante persone hai raggiunto">Meta Ads · investimento e visibilità</SectionTitle>
      {!ads.available ? <Unavailable title="Meta Ads" reason={ads.reason ?? "Dati non recuperabili."} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Spesa totale" value={formatEuro(t.spend)} delta={d.spend} hint="Budget investito" spark={ads.daily.map((p) => p.spend)} />
            <Kpi delay={60} label="Copertura" value={t.reach != null ? formatInt(t.reach) : "—"} delta={d.reach} hint="Persone raggiunte" />
            <Kpi delay={120} label="Impressioni" value={formatInt(t.impressions)} delta={d.impressions} hint="Visualizzazioni totali" />
            <Kpi delay={180} label="Frequenza" value={t.frequency != null ? formatNumber(t.frequency, 2) : "—"} delta={d.frequency} hint="Passaggi medi per persona" />
          </div>
          <SectionTitle sub="Interesse generato dagli annunci e costo">Interazione e costi</SectionTitle>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Click totali" value={formatInt(t.clicks)} delta={d.clicks} spark={ads.daily.map((p) => p.clicks)} />
            <Kpi delay={60} label="CTR medio" value={t.ctr != null ? formatPercent(t.ctr) : "—"} delta={d.ctr} hint="Click ogni 100 visualizzazioni" />
            <Kpi delay={120} label="CPC" value={t.cpc != null ? formatEuro(t.cpc) : "—"} delta={d.cpc} hint="Costo per click" />
            <Kpi delay={180} label="CPM" value={t.cpm != null ? formatEuro(t.cpm) : "—"} delta={d.cpm} hint="Costo per 1.000 impressioni" />
          </div>
          <SectionTitle id="vendite" n="02" sub="Cosa hanno prodotto le campagne in vendite">Risultati di vendita</SectionTitle>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Acquisti" value={formatInt(t.purchases)} delta={d.purchases} hint={t.purchases === 0 ? "Nessun acquisto tracciato" : undefined} />
            <Kpi delay={60} label="Valore acquisti" value={t.purchases ? formatEuro(t.purchaseValue) : "—"} delta={d.purchaseValue} />
            <Kpi delay={120} label="Costo per acquisto (CPA)" value={t.cpa != null ? formatEuro(t.cpa) : "—"} delta={d.cpa} />
            <Kpi delay={180} label="ROAS" value={t.roas != null ? formatRoas(t.roas) : "—"} delta={d.roas} hint={t.roas != null ? `Ogni € 1 investito ne rende ${formatNumber(t.roas, 2)}` : "Nessun acquisto tracciato"} accent />
          </div>
          {ads.followerCampaign.exists ? (
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Costo per follower" value={ads.followerCampaign.costPerFollower != null ? formatEuro(ads.followerCampaign.costPerFollower) : "—"} hint={ads.followerCampaign.followers != null ? `${formatInt(ads.followerCampaign.followers)} follower dalle campagne profilo` : "Nessun follower attribuito alle campagne profilo"} />
            </div>
          ) : null}

          <SectionTitle id="andamento" n="03" sub="Ogni punto è una settimana di 7 giorni; l'ultimo coincide con la fine del periodo">Andamento impressioni · ultime 8 settimane</SectionTitle>
          <Card className="p-4"><TrendArea data={ads.trend.map((p) => ({ label: p.label, value: p.impressions }))} fmt="int" /></Card>

          <SectionTitle sub="Verde = variazione favorevole, rosso = sfavorevole (per CPC e CPM un aumento è un peggioramento)">Andamento ultime 4 settimane</SectionTitle>
          <div className="grid gap-3 md:grid-cols-3">
            {([["cpc", "CPC — costo per click", "euro"], ["ctr", "CTR — click-through rate", "pct"], ["cpm", "CPM — costo per mille", "euro"]] as const).map(([k, title, fmt]) => {
              const dl = computeDelta(trend4.at(-1)?.[k] ?? null, trend4[0]?.[k] ?? null, KPI[k]!.good);
              const hl = dl && dl.sentiment !== "neutral" ? (dl.sentiment === "good" ? "#16874F" : "#C93B3B") : "#1D39BB";
              return (
                <Card key={k} className="p-4">
                  <p className="eyebrow">{title}</p>
                  <p className="font-display text-3xl text-navy tabular mt-1">{t[k] != null ? KPI[k]!.fmt(t[k]!) : "—"}</p>
                  <DeltaBadge delta={dl} label="in 4 sett." />
                  <MiniBars data={trend4.map((p) => ({ label: p.label, value: p[k] }))} fmt={fmt} highlight={hl} />
                </Card>
              );
            })}
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Card className="p-4"><p className="eyebrow mb-2">Spesa giornaliera</p><DailyBars data={ads.daily.map((p) => ({ label: p.label, value: p.spend }))} fmt="euro0" height={190} /></Card>
            <Card className="p-4"><p className="eyebrow mb-2">Click giornalieri</p><DailyBars data={ads.daily.map((p) => ({ label: p.label, value: p.clicks }))} fmt="int" color="#2FA2F8" height={190} /></Card>
          </div>

          <SectionTitle id="campagne" n="04" sub={`${formatInt(ads.campaignCount)} ${ads.campaignCount === 1 ? "campagna" : "campagne"} · ${formatInt(ads.adsetCount)} ${ads.adsetCount === 1 ? "gruppo di inserzioni" : "gruppi di inserzioni"} · ${formatInt(ads.adCount)} ${ads.adCount === 1 ? "inserzione" : "inserzioni"}`}>Dettaglio campagne</SectionTitle>
          {ads.campaigns.length === 0 ? <Unavailable title="Campagne" reason="Nessuna campagna ha avuto spesa o impressioni nel periodo." /> : (
            <div className="space-y-3">
              {ads.campaigns.map((c) => (
                <Card key={c.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0"><h3 className="text-base font-bold text-navy font-sans tracking-normal break-words">{c.name}</h3>{c.isFollowerCampaign ? <p className="text-[11px] text-mist">Obiettivo: follower / visite al profilo</p> : null}</div>
                    {c.totals.roas != null ? <Badge tone="navy">ROAS {formatRoas(c.totals.roas)}</Badge> : <Badge>Nessun acquisto tracciato</Badge>}
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-7">
                    {([["Spesa", formatEuro(c.totals.spend)], ["Click", formatInt(c.totals.clicks)], ["CTR", c.totals.ctr != null ? formatPercent(c.totals.ctr) : "—"], ["CPC", c.totals.cpc != null ? formatEuro(c.totals.cpc) : "—"], ["Acquisti", formatInt(c.totals.purchases)], ["Valore", c.totals.purchases ? formatEuro(c.totals.purchaseValue) : "—"], ["CPA", c.totals.cpa != null ? formatEuro(c.totals.cpa) : "—"]] as const).map(([l, v]) => (
                      <div key={l}><dt className="eyebrow !text-[0.6rem]">{l}</dt><dd className="font-bold tabular text-ink">{v}</dd></div>
                    ))}
                  </dl>
                  <div className="mt-4 overflow-x-auto rounded-xl border border-line-soft">
                    <table className="w-full min-w-[560px] text-sm">
                      <thead className="bg-cream-soft text-left"><tr>{["Gruppo di inserzioni", "Spesa", "Click", "CPC", "Acquisti", "CPA", "ROAS"].map((h, i) => <th key={h} className={`px-3 py-2 eyebrow !text-[0.6rem] ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
                      <tbody>
                        {c.adsets.map((s) => (
                          <tr key={s.id} className="border-t border-line-soft align-top">
                            <td className="px-3 py-2 font-semibold break-words max-w-[280px]">{s.name}</td>
                            {[formatEuro(s.totals.spend), formatInt(s.totals.clicks), s.totals.cpc != null ? formatEuro(s.totals.cpc) : "—", s.totals.purchases ? formatInt(s.totals.purchases) : "—", s.totals.cpa != null ? formatEuro(s.totals.cpa) : "—", s.totals.roas != null ? formatRoas(s.totals.roas) : "—"].map((v, i) => <td key={i} className="px-3 py-2 text-right tabular">{v}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ))}
            </div>
          )}

          <SectionTitle id="creativita" n="05" sub={ads.topCriterion === "roas" ? "Classificate per valore degli acquisti generati" : "Classificate per click (nessun acquisto tracciato nel periodo)"}>Le 3 inserzioni migliori</SectionTitle>
          <div className="grid gap-3 md:grid-cols-3">
            {ads.topAds.map((a, i) => (
              <Card key={a.id} className="overflow-hidden">
                <div className="relative aspect-square bg-neutral-soft">
                  {a.thumbnailUrl ? <img src={a.thumbnailUrl} alt={`Creatività ${a.name}`} className="size-full object-cover" loading="lazy" /> : <div className="grid size-full place-items-center text-xs text-mist">Anteprima non disponibile</div>}
                  <span className="absolute left-3 top-3 grid size-7 place-items-center rounded-full bg-gold font-display text-navy">{i + 1}</span>
                </div>
                <div className="p-4">
                  <h3 className="font-sans text-sm font-bold text-navy tracking-normal break-words">{a.name}</h3>
                  <p className="text-[11px] text-mist break-words">{a.campaignName} · {a.adsetName}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2">
                    {([["Spesa", formatEuro(a.totals.spend)], ["Click", formatInt(a.totals.clicks)], ["CPC", a.totals.cpc != null ? formatEuro(a.totals.cpc) : "—"], ["Acquisti", a.totals.purchases ? formatInt(a.totals.purchases) : "—"], ["Valore", a.totals.purchases ? formatEuro(a.totals.purchaseValue) : "—"], ["ROAS", a.totals.roas != null ? formatRoas(a.totals.roas) : "—"]] as const).map(([l, v]) => (
                      <div key={l}><dt className="eyebrow !text-[0.58rem]">{l}</dt><dd className="text-sm font-bold tabular">{v}</dd></div>
                    ))}
                  </dl>
                </div>
              </Card>
            ))}
          </div>
          {ads.bestCpc ? (
            <Card className="mt-3 flex items-center gap-4 border-[#B8E2C8] bg-positive-soft p-4">
              {ads.bestCpc.thumbnailUrl ? <img src={ads.bestCpc.thumbnailUrl} alt="" className="size-16 rounded-lg object-cover" /> : null}
              <div><Badge tone="good">MIGLIOR CPC</Badge><p className="mt-1 font-bold text-ink break-words">{ads.bestCpc.name}</p>
                <p className="text-xs text-slate">CPC {formatEuro(ads.bestCpc.totals.cpc ?? 0)} · spesa {formatEuro(ads.bestCpc.totals.spend)} · {formatInt(ads.bestCpc.totals.clicks)} click</p></div>
            </Card>
          ) : null}
        </>
      )}

      {/* ───────── INSTAGRAM ───────── */}
      <InstagramSection data={data} />

      {/* ───────── ANALISI ───────── */}
      <SectionTitle id="analisi" n="07" sub="Scritta per il cliente finale · modificabile prima di scaricare o inviare">Analisi del periodo</SectionTitle>
      <AnalysisBox key={`${period.since}-${period.until}-${analysis?.updatedAt?.toString() ?? ""}`} clientId={id} clientName={client.name} periodQuery={periodQuery} since={period.since} until={period.until} initialText={analysis?.text ?? null} initialSource={analysis?.source ?? null} claudeConnected={claudeConns.length > 0} />
      <p className="pt-6 text-center text-[11px] text-mist">Dati: Meta Ads Manager · Instagram · aggiornati al {formatRange(addDays(today, 0), addDays(today, 0))}</p>
    </div>
  );
}

function InstagramSection({ data }: { data: PerformanceData }) {
  const ig = data.instagram;
  return (
    <>
      <SectionTitle id="instagram" n="06" sub={ig.username ? `@${ig.username}` : "Profilo Instagram"}>Instagram organico</SectionTitle>
      {!ig.available ? <Unavailable title="Instagram" reason={ig.reason ?? "Dati non recuperabili."} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {ig.followers?.start != null ? <Kpi label="Follower a inizio periodo" value={formatInt(ig.followers.start)} /> : <Unavailable title="Follower a inizio periodo" reason={ig.followers?.note ?? "Non fornito da Meta."} />}
            {ig.followers?.end != null ? <Kpi label="Follower a fine periodo" value={formatInt(ig.followers.end)} /> : <Unavailable title="Follower a fine periodo" reason="Non fornito da Meta." />}
            {ig.followers?.delta != null ? <Kpi label="Variazione follower" value={`${ig.followers.delta > 0 ? "+" : ""}${formatInt(ig.followers.delta)}`} accent /> : null}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
            {([["Visualizzazioni", "views"], ["Copertura account", "reach"], ["Interazioni", "total_interactions"], ["Account coinvolti", "accounts_engaged"], ["Tap sui link del profilo", "profile_links_taps"], ["Nuovi follower", "follows"]] as const).map(([label, k]) => {
              const v = ig.account?.totals[k];
              return v == null ? <Unavailable key={k} title={label} reason="Metrica non restituita da Meta per questo account." /> : <Kpi key={k} label={label} value={formatInt(v)} delta={ig.account?.deltas[k] ?? null} />;
            })}
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {([["Reel", ig.reels], ["Post statici", ig.posts]] as const).map(([title, c]) => (
              <Card key={title} className="p-4">
                <h3 className="font-display text-2xl text-navy">{title}</h3>
                <p className="text-xs text-mist">{c ? `${formatInt(c.count)} ${c.count === 1 ? "pubblicato" : "pubblicati"} nel periodo` : "Dato non disponibile"}</p>
                <dl className="mt-3 grid grid-cols-3 gap-3">
                  {([["Salvati", c?.saved], ["Interazioni", c?.interactions], ["Copertura", c?.reach]] as const).map(([l, v]) => <div key={l}><dt className="eyebrow !text-[0.6rem]">{l}</dt><dd className="font-bold tabular">{v == null ? <span className="text-xs font-medium text-warning">Dato non disponibile</span> : formatInt(v)}</dd></div>)}
                </dl>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
