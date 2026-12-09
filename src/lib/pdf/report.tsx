import React from "react";
import { Circle, Document, Image, Page, Path, Svg, Text, View, Link } from "@react-pdf/renderer";
import { colors as C } from "@/design/tokens";
import { parseAnalysis } from "@/lib/analysis";
import { addDays, formatDateLong, formatRange, periodSubtitle } from "@/lib/dates";
import { formatCompact, formatEuro, formatInt, formatNumber, formatPercent, formatRoas } from "@/lib/format";
import { computeDelta, deltaFor, KPI } from "@/lib/kpi/definitions";
import type { PerformanceData } from "@/lib/performance";
import { AGENCY } from "@/lib/agency";
import { BarChart, DeltaTag, Eyebrow, KpiCard, LineChart, Metric, MiniBars, Pill, SectionTitle, Thumb, Unavailable, sentimentColor } from "./ui";

export type PdfAssets = {
  logoDark: Buffer; logoLight: Buffer; markLight: Buffer;
  clientLogo: Buffer | null;
  thumbs: Record<string, Buffer | null>; // adId → jpg
};

const W = 523; // larghezza utile A4 con margini 36
const font = { fontFamily: "Inter" } as const;

function PageShell({ data, children }: { data: PerformanceData; children: React.ReactNode }) {
  return (
    <Page size="A4" style={{ ...font, paddingTop: 66, paddingBottom: 56, paddingHorizontal: 36, backgroundColor: C.white, color: C.ink }}>
      <View fixed style={{ position: "absolute", top: 24, left: 36, right: 36, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 8, borderBottomWidth: 0.7, borderBottomColor: C.line }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 4, height: 14, backgroundColor: C.gold, borderRadius: 2, marginRight: 7 }} />
          <Text style={{ fontFamily: "Nudge", fontSize: 11, letterSpacing: 0.5, color: C.navy }}>{data.client.name}</Text>
        </View>
        <Text style={{ ...font, fontSize: 7.5, color: C.mist }}>{formatRange(data.period.since, data.period.until)}</Text>
      </View>
      {children}
      <View fixed style={{ position: "absolute", bottom: 22, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 7, borderTopWidth: 0.7, borderTopColor: C.line }}>
        <Text style={{ ...font, fontSize: 7, color: C.mist }}>Abbigliamento Vincente · Documento riservato a {data.client.name}</Text>
        <Text style={{ ...font, fontSize: 7.5, fontWeight: 600, color: C.slate }} render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
      </View>
    </Page>
  );
}

const PageTitle = ({ title, sub }: { title: string; sub: string }) => (
  <View style={{ marginBottom: 4 }}>
    <Text style={{ fontFamily: "Nudge", fontSize: 25, letterSpacing: 0.6, color: C.navy }}>{title}</Text>
    <Text style={{ ...font, fontSize: 8.5, color: C.mist, marginTop: 2 }}>{sub}</Text>
  </View>
);

const Row = ({ children, gap = 8, mt = 0 }: { children: React.ReactNode; gap?: number; mt?: number }) => (
  <View style={{ flexDirection: "row", gap, marginTop: mt }}>{children}</View>
);

function Cover({ data, a }: { data: PerformanceData; a: PdfAssets }) {
  const coach = data.client.coach;
  return (
    <Page size="A4" style={{ backgroundColor: C.navy, ...font }}>
      <View style={{ position: "absolute", top: 0, left: 0, width: 595, height: 841 }}><Svg width={595} height={841}>
        <Circle cx={540} cy={90} r={190} fill={C.royal} fillOpacity={0.28} />
        <Circle cx={540} cy={90} r={120} fill={C.blue} fillOpacity={0.12} />
        <Circle cx={40} cy={790} r={150} fill={C.navyDeep} fillOpacity={0.9} />
        <Circle cx={470} cy={700} r={80} fill={C.sky} fillOpacity={0.1} />
        <Path d="M0 600 Q 300 540 595 610" stroke={C.gold} strokeWidth={1} fill="none" strokeOpacity={0.5} />
      </Svg></View>
      <View style={{ position: "absolute", top: 44, left: 48 }}>
        <Image src={{ data: a.logoDark, format: "png" }} style={{ width: 92, height: 85 }} />
      </View>
      <View style={{ position: "absolute", top: 300, left: 48, right: 48 }}>
        {a.clientLogo ? (
          <View style={{ width: 72, height: 72, borderRadius: 14, backgroundColor: C.white, alignItems: "center", justifyContent: "center", marginBottom: 22, padding: 8 }}>
            <Image src={{ data: a.clientLogo, format: "png" }} style={{ width: 56, height: 56, objectFit: "contain" }} />
          </View>
        ) : null}
        <Text style={{ ...font, fontWeight: 700, fontSize: 8.5, letterSpacing: 3, color: C.gold, textTransform: "uppercase" }}>Report Performance Meta Ads &amp; Instagram</Text>
        <Text style={{ fontFamily: "Nudge", fontSize: 54, lineHeight: 1.05, letterSpacing: 0.8, color: C.white, marginTop: 14 }}>{data.client.name}</Text>
        <View style={{ width: 54, height: 4, backgroundColor: C.gold, borderRadius: 2, marginTop: 20, marginBottom: 20 }} />
        <Text style={{ ...font, fontWeight: 700, fontSize: 18, color: C.white }}>{formatRange(data.period.since, data.period.until)}</Text>
        <Text style={{ ...font, fontSize: 10.5, color: C.sky, marginTop: 6 }}>{periodSubtitle(data.period)}</Text>
      </View>
      <View style={{ position: "absolute", bottom: 90, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
        <View>
          <Text style={{ ...font, fontWeight: 700, fontSize: 7, letterSpacing: 1.6, color: C.sky, textTransform: "uppercase" }}>Il tuo Sales Coach</Text>
          <Text style={{ fontFamily: "Nudge", fontSize: 17, letterSpacing: 0.5, color: C.white, marginTop: 4 }}>{coach?.name ?? "Abbigliamento Vincente"}</Text>
          <Text style={{ ...font, fontSize: 8.5, color: C.cream, marginTop: 3 }}>{coach?.email ?? AGENCY.email}{(coach?.phone ?? AGENCY.phone) ? `  ·  ${coach?.phone ?? AGENCY.phone}` : ""}</Text>
        </View>
      </View>
      <View style={{ position: "absolute", bottom: 30, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", paddingTop: 10, borderTopWidth: 0.7, borderTopColor: C.royal }}>
        <Text style={{ ...font, fontSize: 7.5, letterSpacing: 1, color: C.sky, textTransform: "uppercase" }}>Documento riservato a {data.client.name}</Text>
        <Text style={{ ...font, fontSize: 7.5, letterSpacing: 1, color: C.sky, textTransform: "uppercase" }}>Generato il {formatDateLong(data.generatedAt.slice(0, 10))}</Text>
      </View>
    </Page>
  );
}

function Overview({ data }: { data: PerformanceData }) {
  const { ads } = data;
  const t = ads.totals, d = ads.deltas;
  return (
    <PageShell data={data}>
      <PageTitle title="Panoramica Meta Ads" sub={`${formatRange(data.period.since, data.period.until)} · confronto con ${formatRange(data.previous.since, data.previous.until)}`} />
      {!ads.available ? (
        <View style={{ marginTop: 14 }}><Row><Unavailable label="Meta Ads" reason={ads.reason ?? "Dati non recuperabili in questo momento."} /></Row></View>
      ) : (
        <>
          <SectionTitle sub="Quanto hai investito e quante persone hai raggiunto">Investimento e visibilità</SectionTitle>
          <Row>
            <KpiCard label="Spesa totale" value={formatEuro(t.spend)} delta={d.spend} hint="Budget investito" />
            <KpiCard label="Copertura" value={t.reach != null ? formatInt(t.reach) : "—"} delta={d.reach} hint="Persone raggiunte" />
            <KpiCard label="Impressioni" value={formatInt(t.impressions)} delta={d.impressions} hint="Visualizzazioni totali" />
            <KpiCard label="Frequenza" value={t.frequency != null ? formatNumber(t.frequency, 2) : "—"} delta={d.frequency} hint="Passaggi medi per persona" />
          </Row>
          <SectionTitle sub="Quanto interesse hanno generato gli annunci e a che costo">Interazione e costi</SectionTitle>
          <Row>
            <KpiCard label="Click totali" value={formatInt(t.clicks)} delta={d.clicks} hint="Interazioni sugli annunci" />
            <KpiCard label="CTR medio" value={t.ctr != null ? formatPercent(t.ctr) : "—"} delta={d.ctr} hint="Click ogni 100 visualizzazioni" />
            <KpiCard label="CPC" value={t.cpc != null ? formatEuro(t.cpc) : "—"} delta={d.cpc} hint="Costo per click" />
            <KpiCard label="CPM" value={t.cpm != null ? formatEuro(t.cpm) : "—"} delta={d.cpm} hint="Costo per 1.000 visualizzazioni" />
          </Row>
          <SectionTitle sub="Cosa hanno prodotto le campagne in vendite">Risultati di vendita</SectionTitle>
          <Row>
            <KpiCard label="Acquisti" value={formatInt(t.purchases)} delta={d.purchases} hint={t.purchases === 0 ? "Nessun acquisto tracciato" : "Acquisti attribuiti agli annunci"} />
            <KpiCard label="Valore acquisti" value={t.purchases ? formatEuro(t.purchaseValue) : "—"} delta={d.purchaseValue} hint="Fatturato attribuito" />
            <KpiCard label="Costo per acquisto" value={t.cpa != null ? formatEuro(t.cpa) : "—"} delta={d.cpa} hint="CPA" />
            <KpiCard label="ROAS" value={t.roas != null ? formatRoas(t.roas) : "—"} delta={d.roas} hint={t.roas != null ? `Ogni € 1 investito ne rende ${formatNumber(t.roas, 2)}` : "Nessun acquisto tracciato"} accent />
          </Row>
          <SectionTitle sub="Ogni punto è una settimana di 7 giorni; l'ultimo punto è il periodo del report">Andamento impressioni · ultime 8 settimane</SectionTitle>
          <View wrap={false} style={{ padding: 8, borderRadius: 10, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
            <LineChart width={W - 18} height={165} points={ads.trend.map((p) => ({ label: p.label, value: p.impressions }))} />
          </View>
        </>
      )}
    </PageShell>
  );
}

function Trend({ data }: { data: PerformanceData }) {
  const { ads } = data;
  const t = ads.totals;
  const trend4 = ads.trend.slice(-4);
  const tight = ads.followerCampaign.exists;
  const delta4 = (k: "cpc" | "ctr" | "cpm") => computeDelta(trend4.at(-1)?.[k] ?? null, trend4[0]?.[k] ?? null, KPI[k]!.good);
  const mini = (k: "cpc" | "ctr" | "cpm", title: string, sub: string, fmt: (n: number) => string) => {
    const dl = delta4(k);
    const hl = dl && dl.sentiment !== "neutral" ? sentimentColor(dl.sentiment) : C.royal;
    return (
      <View wrap={false} style={{ flexGrow: 1, flexBasis: 0, padding: 10, borderRadius: 10, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
        <Eyebrow>{title}</Eyebrow>
        <Text style={{ ...font, fontSize: 6.8, color: C.mist, marginTop: 1 }}>{sub}</Text>
        <Text style={{ fontFamily: "Nudge", fontSize: 21, letterSpacing: 0.4, color: C.navy, marginTop: 5 }}>{t[k] == null ? "—" : fmt(t[k]!)}</Text>
        <DeltaTag delta={dl} label="in 4 sett." />
        <View style={{ marginTop: 8 }}>
          <MiniBars width={W / 3 - 28} height={tight ? 78 : 100} format={fmt} points={trend4.map((p) => ({ label: p.label, value: p[k] }))} highlight={hl} />
        </View>
      </View>
    );
  };
  return (
    <PageShell data={data}>
      <PageTitle title="Andamento nel tempo" sub={`Evoluzione fino al ${formatDateLong(data.period.until)}`} />
      {!ads.available ? <View style={{ marginTop: 14 }}><Row><Unavailable label="Andamento" reason={ads.reason ?? "Dati non disponibili."} /></Row></View> : (
        <>
          {ads.followerCampaign.exists ? <SectionTitle sub="Presente perché nel periodo è attiva una campagna con obiettivo follower / profilo">Campagne follower</SectionTitle> : null}
          {ads.followerCampaign.exists ? (
            <Row mt={0}>
              <KpiCard label="Costo per follower" value={ads.followerCampaign.costPerFollower != null ? formatEuro(ads.followerCampaign.costPerFollower) : "—"} hint={ads.followerCampaign.followers != null ? `${formatInt(ads.followerCampaign.followers)} nuovi follower dalle campagne profilo (spesa ${formatEuro(ads.followerCampaign.spend)})` : "Nessun follower attribuito alle campagne profilo nel periodo"} wide />
              <View style={{ flexGrow: 2, flexBasis: 0 }} />
            </Row>
          ) : null}
          <SectionTitle sub="Verde = variazione favorevole · Rosso = sfavorevole (per CPC e CPM un aumento è un peggioramento)">Andamento ultime 4 settimane</SectionTitle>
          <Row>
            {mini("cpc", "CPC — costo per click", "Meno è meglio", (n) => formatEuro(n))}
            {mini("ctr", "CTR — click-through rate", "Più è meglio", (n) => formatPercent(n))}
            {mini("cpm", "CPM — costo per mille", "Meno è meglio", (n) => formatEuro(n))}
          </Row>
          <SectionTitle sub={ads.daily.length > 14 ? "Spesa per giorno" : "Spesa giornaliera nel periodo, con il valore di ogni giorno"}>Investimento giornaliero</SectionTitle>
          <View wrap={false} style={{ padding: 8, borderRadius: 10, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
            <BarChart width={W - 18} height={tight ? 88 : 110} points={ads.daily.map((p) => ({ label: p.label, value: p.spend }))} format={(n) => formatEuro(n, 0)} showValues={ads.daily.length <= 14} />
          </View>
          <SectionTitle sub="Click totali per giorno">Click giornalieri</SectionTitle>
          <View wrap={false} style={{ padding: 8, borderRadius: 10, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
            <BarChart width={W - 18} height={tight ? 88 : 110} color={C.blue} points={ads.daily.map((p) => ({ label: p.label, value: p.clicks }))} format={(n) => formatInt(n)} showValues={ads.daily.length <= 14} />
          </View>
        </>
      )}
    </PageShell>
  );
}

function Campaigns({ data }: { data: PerformanceData }) {
  const { ads } = data;
  const plural = (n: number, s: string, p: string) => `${formatInt(n)} ${n === 1 ? s : p}`;
  const prevMap = ads.prevCampaigns as Record<string, import("@/lib/kpi/types").Totals>;
  return (
    <PageShell data={data}>
      <PageTitle title="Dettaglio campagne" sub={ads.available ? `${plural(ads.campaignCount, "campagna", "campagne")} · ${plural(ads.adsetCount, "gruppo di inserzioni", "gruppi di inserzioni")} · ${plural(ads.adCount, "inserzione", "inserzioni")}` : "Meta Ads"} />
      {!ads.available ? <View style={{ marginTop: 14 }}><Row><Unavailable label="Campagne" reason={ads.reason ?? "Dati non disponibili."} /></Row></View> : null}
      {ads.available && ads.campaigns.length === 0 ? <View style={{ marginTop: 14 }}><Row><Unavailable label="Campagne" reason="Nessuna campagna ha avuto spesa o impressioni nel periodo selezionato." /></Row></View> : null}
      {ads.campaigns.map((c) => {
        const roasDelta = deltaFor("roas", c.totals.roas, prevMap?.[c.id]?.roas ?? null);
        return (
          <View key={c.id} wrap={false} style={{ marginTop: 11, padding: 12, borderRadius: 12, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 9 }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ ...font, fontWeight: 700, fontSize: 11.5, color: C.navy }}>{c.name}</Text>
                {c.isFollowerCampaign ? <Text style={{ ...font, fontSize: 7, color: C.mist, marginTop: 2 }}>Obiettivo: follower / visite al profilo</Text> : null}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                {c.totals.roas != null ? <Pill bg={C.navy}>ROAS {formatRoas(c.totals.roas)}</Pill> : <Pill bg={C.neutralSoft} color={C.slate}>Nessun acquisto tracciato</Pill>}
                {c.totals.roas != null && roasDelta ? <View style={{ marginTop: 3 }}><DeltaTag delta={roasDelta} size={6.8} /></View> : null}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 6 }}>
              <Metric label="Spesa" value={formatEuro(c.totals.spend)} />
              <Metric label="Click" value={formatInt(c.totals.clicks)} />
              <Metric label="CTR" value={c.totals.ctr != null ? formatPercent(c.totals.ctr) : "—"} />
              <Metric label="CPC" value={c.totals.cpc != null ? formatEuro(c.totals.cpc) : "—"} />
              <Metric label="Acquisti" value={formatInt(c.totals.purchases)} />
              <Metric label="Valore" value={c.totals.purchases ? formatEuro(c.totals.purchaseValue) : "—"} />
              <Metric label="CPA" value={c.totals.cpa != null ? formatEuro(c.totals.cpa) : "—"} />
            </View>
            <View style={{ marginTop: 10, borderTopWidth: 0.7, borderTopColor: C.line }}>
              <View style={{ flexDirection: "row", paddingVertical: 5 }}>
                {["Gruppo di inserzioni", "Spesa", "Click", "CPC", "Acquisti", "CPA", "ROAS"].map((h, i) => (
                  <View key={h} style={{ flex: i === 0 ? 3.2 : 1 }}><Eyebrow style={{ fontSize: 6.2, textAlign: i === 0 ? "left" : "right" }}>{h}</Eyebrow></View>
                ))}
              </View>
              {c.adsets.map((s) => (
                <View key={s.id} wrap={false} style={{ flexDirection: "row", paddingVertical: 5, borderTopWidth: 0.5, borderTopColor: C.lineSoft, alignItems: "flex-start" }}>
                  <View style={{ flex: 3.2, paddingRight: 8 }}><Text style={{ ...font, fontWeight: 600, fontSize: 8.5, lineHeight: 1.3, color: C.ink }}>{s.name}</Text></View>
                  {[formatEuro(s.totals.spend), formatInt(s.totals.clicks), s.totals.cpc != null ? formatEuro(s.totals.cpc) : "—", s.totals.purchases ? formatInt(s.totals.purchases) : "—", s.totals.cpa != null ? formatEuro(s.totals.cpa) : "—", s.totals.roas != null ? formatRoas(s.totals.roas) : "—"].map((v, i) => (
                    <View key={i} style={{ flex: 1 }}><Text style={{ ...font, fontWeight: 600, fontSize: 8.5, color: C.ink, textAlign: "right" }}>{v}</Text></View>
                  ))}
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </PageShell>
  );
}

function TopAds({ data, a }: { data: PerformanceData; a: PdfAssets }) {
  const { ads } = data;
  const byRoas = ads.topCriterion === "roas";
  return (
    <PageShell data={data}>
      <PageTitle title="Le 3 inserzioni migliori" sub={byRoas ? "Classificate per valore degli acquisti generati" : "Classificate per click (nessun acquisto tracciato nel periodo)"} />
      {!ads.available || ads.topAds.length === 0 ? <View style={{ marginTop: 14 }}><Row><Unavailable label="Inserzioni" reason={ads.reason ?? "Nessuna inserzione attiva nel periodo."} /></Row></View> : null}
      {ads.topAds.map((ad, i) => (
        <View key={ad.id} wrap={false} style={{ flexDirection: "row", marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
          <Thumb src={a.thumbs[ad.id]} size={118} />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", marginRight: 8 }}>
                <Text style={{ fontFamily: "Nudge", fontSize: 11, color: C.navy }}>{i + 1}</Text>
              </View>
              <Text style={{ ...font, fontWeight: 700, fontSize: 11.5, color: C.navy, flex: 1 }}>{ad.name}</Text>
            </View>
            <Text style={{ ...font, fontSize: 7.5, color: C.mist, marginTop: 4, lineHeight: 1.35 }}>{ad.campaignName} · {ad.adsetName}</Text>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
              <Metric label="Spesa" value={formatEuro(ad.totals.spend)} />
              <Metric label="Click" value={formatInt(ad.totals.clicks)} />
              <Metric label="CPC" value={ad.totals.cpc != null ? formatEuro(ad.totals.cpc) : "—"} />
            </View>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 9 }}>
              <Metric label="Acquisti" value={ad.totals.purchases ? formatInt(ad.totals.purchases) : "—"} />
              <Metric label="Valore acquisti" value={ad.totals.purchases ? formatEuro(ad.totals.purchaseValue) : "—"} />
              <Metric label="ROAS" value={ad.totals.roas != null ? formatRoas(ad.totals.roas) : "—"} />
            </View>
          </View>
        </View>
      ))}
      {ads.bestCpc && !ads.topAds.some((x) => x.id === ads.bestCpc!.id) ? null : null}
      {ads.bestCpc ? (
        <>
          <SectionTitle sub="L'inserzione che ha portato click al costo più basso (almeno 20 click)">Creatività migliore per costo per click</SectionTitle>
          <View wrap={false} style={{ flexDirection: "row", padding: 12, borderRadius: 12, backgroundColor: C.positiveSoft, borderWidth: 1, borderColor: "#B8E2C8" }}>
            <Thumb src={a.thumbs[ads.bestCpc.id]} size={64} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ alignSelf: "flex-start", marginBottom: 5 }}><Pill bg={C.positive}>MIGLIOR CPC</Pill></View>
              <Text style={{ ...font, fontWeight: 700, fontSize: 10.5, color: C.ink }}>{ads.bestCpc.name}</Text>
              <View style={{ flexDirection: "row", gap: 6, marginTop: 7 }}>
                <Metric label="CPC" value={formatEuro(ads.bestCpc.totals.cpc ?? 0)} />
                <Metric label="Spesa" value={formatEuro(ads.bestCpc.totals.spend)} />
                <Metric label="Click" value={formatInt(ads.bestCpc.totals.clicks)} />
              </View>
            </View>
          </View>
        </>
      ) : null}
    </PageShell>
  );
}

function ContentCard({ title, c, prev }: { title: string; c?: import("@/lib/performance").Content; prev?: import("@/lib/performance").Content }) {
  const val = (v: number | null | undefined) => (v == null ? "n.d." : formatInt(v));
  return (
    <View wrap={false} style={{ flexGrow: 1, flexBasis: 0, padding: 12, borderRadius: 12, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
      <Text style={{ fontFamily: "Nudge", fontSize: 14, letterSpacing: 0.5, color: C.navy }}>{title}</Text>
      <Text style={{ ...font, fontSize: 7.5, color: C.mist, marginTop: 2, marginBottom: 9 }}>{c ? `${formatInt(c.count)} ${c.count === 1 ? "pubblicato" : "pubblicati"} nel periodo` : "Dato non disponibile"}</Text>
      {c && c.count === 0 ? <Text style={{ ...font, fontSize: 8, color: C.slate }}>Nessun contenuto pubblicato nel periodo.</Text> : (
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Metric label="Salvati" value={val(c?.saved)} /><Metric label="Interazioni" value={val(c?.interactions)} /><Metric label="Copertura" value={val(c?.reach)} />
        </View>
      )}
      {prev ? <Text style={{ ...font, fontSize: 6.8, color: C.mist, marginTop: 8 }}>Periodo precedente: {formatInt(prev.count)} {prev.count === 1 ? "pubblicato" : "pubblicati"}</Text> : null}
    </View>
  );
}

function Instagram({ data }: { data: PerformanceData }) {
  const ig = data.instagram;
  const handle = ig.username ? `@${ig.username}` : "Instagram";
  return (
    <PageShell data={data}>
      <PageTitle title="Instagram organico" sub={`${handle} · ${formatRange(data.period.since, data.period.until)}`} />
      {!ig.available ? (
        <>
          <View style={{ marginTop: 14 }}><Row><Unavailable label="Dati Instagram" reason={ig.reason ?? "Dati non recuperabili in questo momento."} /></Row></View>
          <View style={{ marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: C.creamSoft, borderWidth: 1, borderColor: C.lineSoft }}>
            <Eyebrow>Cosa fare</Eyebrow>
            <Text style={{ ...font, fontSize: 8.5, lineHeight: 1.5, color: C.slate, marginTop: 4 }}>
              {ig.reasonKind === "not_linked"
                ? "Collega l'account Instagram professionale del cliente dalla scheda cliente: il report mostrerà follower, copertura e contenuti pubblicati."
                : "Il tuo Sales Coach verificherà il collegamento tra l'account Instagram professionale e il Business Manager e i permessi del token (instagram_basic, instagram_manage_insights). Appena risolto, questa sezione si popolerà automaticamente."}
            </Text>
          </View>
        </>
      ) : (
        <>
          <SectionTitle sub="Fotografia del profilo a inizio e fine periodo">Andamento profilo</SectionTitle>
          <Row>
            {ig.followers?.start != null ? <KpiCard label="Follower a inizio periodo" value={formatInt(ig.followers.start)} hint={formatDateLong(addDays(data.period.since, -1))} /> : <Unavailable compact label="Follower a inizio periodo" reason={ig.followers?.note ?? "Dato non fornito da Meta per questo periodo."} />}
            {ig.followers?.end != null ? <KpiCard label="Follower a fine periodo" value={formatInt(ig.followers.end)} hint={formatDateLong(data.period.until)} /> : <Unavailable compact label="Follower a fine periodo" reason="Dato non fornito da Meta per questo periodo." />}
            {ig.followers?.delta != null ? <KpiCard label="Variazione follower" value={`${ig.followers.delta > 0 ? "+" : ""}${formatInt(ig.followers.delta)}`} accent hint="Crescita netta nel periodo" /> : <Unavailable compact label="Variazione follower" reason="Servono entrambi i valori di inizio e fine periodo." />}
          </Row>
          <SectionTitle sub="Quanto il profilo è stato visto e quanto ha coinvolto">Visibilità e coinvolgimento</SectionTitle>
          {(() => {
            const t = ig.account!.totals, dl = ig.account!.deltas;
            const cell = (label: string, v: number | null | undefined, delta: import("@/lib/kpi/types").Delta | null | undefined, hint: string) =>
              v == null ? <Unavailable key={label} compact label={label} reason="Metrica non restituita da Meta per questo account (richiede profilo professionale con permessi insights)." /> : <KpiCard key={label} label={label} value={formatInt(v)} delta={delta ?? null} hint={hint} />;
            return (
              <>
                <Row>{cell("Visualizzazioni", t.views, dl.views, "Contenuti visti")}{cell("Copertura account", t.reach, dl.reach, "Account unici raggiunti")}{cell("Interazioni", t.total_interactions, dl.total_interactions, "Like, commenti, salvati, condivisioni")}</Row>
                <Row mt={8}>{cell("Account coinvolti", t.accounts_engaged, dl.accounts_engaged, "Hanno interagito")}{cell("Tap sui link del profilo", t.profile_links_taps, dl.profile_links_taps, "Verso sito / contatti")}{cell("Nuovi follower", t.follows, dl.follows, "Da follow nel periodo")}</Row>
              </>
            );
          })()}
          {ig.account!.notes.length ? <Text style={{ ...font, fontSize: 7, color: C.mist, marginTop: 6 }}>{ig.account!.notes.join(" ")}</Text> : null}
          <SectionTitle sub="Contenuti pubblicati nel periodo">Andamento contenuti</SectionTitle>
          <Row><ContentCard title="Reel" c={ig.reels} prev={ig.prevReels} /><ContentCard title="Post statici" c={ig.posts} prev={ig.prevPosts} /></Row>
        </>
      )}
    </PageShell>
  );
}

function Analysis({ data, analysis }: { data: PerformanceData; analysis: string }) {
  const sections = parseAnalysis(analysis);
  return (
    <PageShell data={data}>
      <PageTitle title="Analisi del periodo" sub="A cura del tuo Sales Coach · cosa ha funzionato, cosa no e cosa fare ora" />
      {sections.map((s, si) => (
        <View key={si} style={{ marginTop: 16 }}>
          {s.heading ? <SectionTitle>{s.heading}</SectionTitle> : null}
          {s.items.map((it, i) => (
            <View key={i} wrap={false} style={{ flexDirection: "row", marginBottom: 9, padding: it.kind === "p" ? 0 : 11, borderRadius: 10, backgroundColor: it.kind === "p" ? undefined : s.heading?.toLowerCase().startsWith("azioni") ? C.navy : C.creamSoft, borderWidth: it.kind === "p" ? 0 : 1, borderColor: s.heading?.toLowerCase().startsWith("azioni") ? C.navy : C.lineSoft }}>
              {it.kind !== "p" ? (
                <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
                  <Text style={{ fontFamily: "Nudge", fontSize: 10, color: C.navy }}>{it.kind === "number" ? i + 1 : "•"}</Text>
                </View>
              ) : null}
              <Text style={{ ...font, flex: 1, fontSize: 9.5, lineHeight: 1.55, color: s.heading?.toLowerCase().startsWith("azioni") ? C.white : C.ink }}>{it.text}</Text>
            </View>
          ))}
        </View>
      ))}
    </PageShell>
  );
}

function Closing({ data, a }: { data: PerformanceData; a: PdfAssets }) {
  const coach = data.client.coach;
  return (
    <Page size="A4" style={{ backgroundColor: C.navy, ...font }}>
      <View style={{ position: "absolute", top: 0, left: 0, width: 595, height: 841 }}><Svg width={595} height={841}>
        <Circle cx={80} cy={90} r={170} fill={C.royal} fillOpacity={0.25} />
        <Circle cx={560} cy={780} r={200} fill={C.navyDeep} />
        <Circle cx={500} cy={700} r={70} fill={C.gold} fillOpacity={0.14} />
      </Svg></View>
      <View style={{ position: "absolute", top: 120, left: 56, right: 56 }}>
        <Image src={{ data: a.logoDark, format: "png" }} style={{ width: 84, height: 77 }} />
        <Text style={{ ...font, fontWeight: 700, fontSize: 8.5, letterSpacing: 3, color: C.gold, textTransform: "uppercase", marginTop: 40 }}>Il tuo referente</Text>
        <Text style={{ fontFamily: "Nudge", fontSize: 38, letterSpacing: 0.8, color: C.white, marginTop: 10 }}>{coach?.name ?? "Il team di Abbigliamento Vincente"}</Text>
        <Text style={{ ...font, fontSize: 11, color: C.sky, marginTop: 4 }}>Sales Coach · Abbigliamento Vincente</Text>
        <View style={{ width: 54, height: 4, backgroundColor: C.gold, borderRadius: 2, marginTop: 20, marginBottom: 24 }} />
        {coach ? (
          <View style={{ gap: 9 }}>
            <View><Eyebrow color={C.sky}>Email</Eyebrow><Text style={{ ...font, fontWeight: 600, fontSize: 13, color: C.white, marginTop: 2 }}>{coach.email}</Text></View>
            {coach.phone ? <View><Eyebrow color={C.sky}>Telefono</Eyebrow><Text style={{ ...font, fontWeight: 600, fontSize: 13, color: C.white, marginTop: 2 }}>{coach.phone}</Text></View> : null}
          </View>
        ) : <Text style={{ ...font, fontSize: 11, color: C.cream }}>Nessun Sales Coach assegnato: contatta direttamente l'agenzia.</Text>}
        <View style={{ marginTop: 44, paddingTop: 18, borderTopWidth: 0.7, borderTopColor: C.royal }}>
          <Eyebrow color={C.sky}>Contatti agenzia</Eyebrow>
          <Text style={{ ...font, fontWeight: 600, fontSize: 11.5, color: C.white, marginTop: 6 }}>{AGENCY.email}  ·  {AGENCY.phone}</Text>
          <Link src={AGENCY.website}><Text style={{ ...font, fontSize: 10, color: C.sky, marginTop: 3 }}>abbigliamentovincente.com</Text></Link>
          <Text style={{ fontFamily: "Nudge", fontSize: 15, letterSpacing: 0.5, color: C.gold, marginTop: 26 }}>N.1 in Italia nel marketing per negozi di abbigliamento</Text>
        </View>
      </View>
      <View style={{ position: "absolute", bottom: 30, left: 56, right: 56, paddingTop: 10, borderTopWidth: 0.7, borderTopColor: C.royal, flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ ...font, fontSize: 7, color: C.sky }}>Fonti dati: Meta Ads Manager · Instagram · Generato il {formatDateLong(data.generatedAt.slice(0, 10))}</Text>
        <Text style={{ ...font, fontSize: 7.5, fontWeight: 600, color: C.sky }} render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
      </View>
    </Page>
  );
}

export function ReportDocument({ data, analysis, assets }: { data: PerformanceData; analysis: string; assets: PdfAssets }) {
  return (
    <Document title={`Report ${data.client.name} ${formatRange(data.period.since, data.period.until)}`} author="Abbigliamento Vincente" subject="Report Performance Meta Ads & Instagram" creator="AV Performance Hub">
      <Cover data={data} a={assets} />
      <Overview data={data} />
      <Trend data={data} />
      <Campaigns data={data} />
      <TopAds data={data} a={assets} />
      <Instagram data={data} />
      <Analysis data={data} analysis={analysis} />
      <Closing data={data} a={assets} />
    </Document>
  );
}

export { formatCompact };
