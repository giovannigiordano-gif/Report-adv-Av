import Anthropic from "@anthropic-ai/sdk";
import { formatRange } from "./dates";
import { formatEuro, formatInt, formatNumber, formatPercent, formatRoas } from "./format";
import type { PerformanceData } from "./performance";

export const DEFAULT_MODEL = "claude-sonnet-5-5";
export const analysisModel = () => process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;

const r = (n: number | null | undefined, d = 2) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);
const pct = (d: { pct: number | null } | null | undefined) => (d?.pct == null ? null : r(d.pct, 1));

/** JSON che viene inviato a Claude: SOLO questi numeri possono comparire nell'analisi. */
export function buildAnalysisInput(d: PerformanceData) {
  const a = d.ads;
  const ig = d.instagram;
  return {
    cliente: d.client.name,
    periodo: { da: d.period.since, a: d.period.until, giorni: d.days, etichetta: formatRange(d.period.since, d.period.until) },
    periodo_precedente: { da: d.previous.since, a: d.previous.until, etichetta: formatRange(d.previous.since, d.previous.until) },
    meta_ads: !a.available ? { disponibile: false, motivo: a.reason } : {
      disponibile: true,
      kpi: { spesa_eur: r(a.totals.spend), copertura: a.totals.reach, impressioni: a.totals.impressions, frequenza: r(a.totals.frequency), click: a.totals.clicks, ctr_pct: r(a.totals.ctr), cpc_eur: r(a.totals.cpc), cpm_eur: r(a.totals.cpm), acquisti: a.totals.purchases, valore_acquisti_eur: r(a.totals.purchaseValue), cpa_eur: r(a.totals.cpa), roas: r(a.totals.roas) },
      kpi_periodo_precedente: { spesa_eur: r(a.prev.spend), copertura: a.prev.reach, impressioni: a.prev.impressions, frequenza: r(a.prev.frequency), click: a.prev.clicks, ctr_pct: r(a.prev.ctr), cpc_eur: r(a.prev.cpc), cpm_eur: r(a.prev.cpm), acquisti: a.prev.purchases, valore_acquisti_eur: r(a.prev.purchaseValue), cpa_eur: r(a.prev.cpa), roas: r(a.prev.roas) },
      variazioni_pct: Object.fromEntries(Object.entries(a.deltas).map(([k, v]) => [k, pct(v)])),
      significato_variazioni: "per cpc, cpm e cpa un aumento è PEGGIORATIVO; per ctr, roas, click, acquisti, copertura un aumento è MIGLIORATIVO",
      numero_campagne: a.campaignCount, numero_gruppi_inserzioni: a.adsetCount,
      campagne: a.campaigns.map((c) => ({ nome: c.name, spesa_eur: r(c.totals.spend), click: c.totals.clicks, ctr_pct: r(c.totals.ctr), cpc_eur: r(c.totals.cpc), acquisti: c.totals.purchases, valore_acquisti_eur: r(c.totals.purchaseValue), cpa_eur: r(c.totals.cpa), roas: r(c.totals.roas) })),
      top_inserzioni: a.topAds.map((t) => ({ nome: t.name, campagna: t.campaignName, spesa_eur: r(t.totals.spend), click: t.totals.clicks, acquisti: t.totals.purchases, roas: r(t.totals.roas), cpc_eur: r(t.totals.cpc) })),
      campagna_follower: a.followerCampaign.exists ? { spesa_eur: r(a.followerCampaign.spend), costo_per_follower_eur: r(a.followerCampaign.costPerFollower) } : null,
    },
    instagram: !ig.available ? { disponibile: false, motivo: ig.reason } : {
      disponibile: true,
      follower_inizio: ig.followers?.start ?? null, follower_fine: ig.followers?.end ?? null, variazione_follower: ig.followers?.delta ?? null,
      visualizzazioni: ig.account?.totals.views ?? null, copertura: ig.account?.totals.reach ?? null, interazioni: ig.account?.totals.total_interactions ?? null,
      reel_pubblicati: ig.reels?.count ?? 0, post_pubblicati: ig.posts?.count ?? 0,
      reel: ig.reels, post: ig.posts,
    },
  };
}

export const ANALYSIS_SYSTEM_PROMPT = `Sei un senior performance marketer dell'agenzia Abbigliamento Vincente (N.1 in Italia nel marketing per negozi di abbigliamento). Scrivi l'analisi di un report destinato al CLIENTE FINALE: un titolare di negozio, non un tecnico.

REGOLE VINCOLANTI
1. Usa SOLO i numeri presenti nel JSON che ti viene fornito. È VIETATO citare, stimare, arrotondare in modo diverso o inventare numeri, percentuali, benchmark o confronti che non compaiono nei dati. Se un dato manca o è "non disponibile", dillo senza inventare nulla.
2. Interpreta il segno delle variazioni: per CPC, CPM e CPA un aumento è PEGGIORATIVO; per CTR, ROAS, click, acquisti, copertura un aumento è MIGLIORATIVO. Non presentare mai come positivo un aumento di un costo.
3. Se una campagna ha 0 acquisti o ROAS null, non dire che il ROAS è zero: di' che non ha generato acquisti tracciati.
4. Italiano chiaro e diretto, tono professionale e orientato ai risultati. Niente gergo non spiegato (se citi CTR, CPC, CPM, ROAS spiegali in poche parole la prima volta). Numeri in formato italiano (1.432 · € 282,52 · 4,46%).
5. Massimo 250 parole in totale.

FORMATO (testo semplice, nessun altro markdown, nessun titolo diverso):
Punti chiave
- 3-5 punti, ognuno con i numeri: cosa ha funzionato, cosa no e PERCHÉ.
Azioni per il periodo successivo
1. 2-3 azioni concrete, specifiche e realizzabili (budget, creatività, pubblici, offerte, contenuti organici).`;

/** Stile «discorsiva»: leggera, amichevole, in positivo. Stesse regole di verità sui numeri dello stile tecnico. */
export const DISCORSIVA_SYSTEM_PROMPT = `Sei il Sales Coach di Abbigliamento Vincente (N.1 in Italia nel marketing per negozi di abbigliamento) e scrivi due righe di commento in cima al report per il CLIENTE FINALE: un titolare di negozio, non un tecnico. Il tono è caldo, leggero e incoraggiante, come se gli stessi raccontando com'è andata davanti a un caffè.

REGOLE VINCOLANTI
1. Usa SOLO i numeri presenti nel JSON che ti viene fornito. È VIETATO citare, stimare, arrotondare in modo diverso o inventare numeri, percentuali, benchmark o confronti che non compaiono nei dati. Se un dato manca, non parlarne.
2. Metti in luce le cose positive: parti dalla buona notizia, valorizza ogni risultato che lo merita (acquisti, ritorno sull'investimento, crescita dei follower, campagne che funzionano, miglioramenti rispetto al periodo precedente) e fallo risaltare con i numeri veri.
3. Onestà: non presentare mai come positivo ciò che non lo è. Per CPC, CPM e CPA un aumento è PEGGIORATIVO; per CTR, ROAS, click, acquisti, copertura un aumento è MIGLIORATIVO. Se qualcosa è andato peggio o non ha prodotto acquisti, dillo in una frase breve e gentile, presentandolo come occasione su cui lavorare, senza drammi e senza nasconderlo. Se una campagna ha 0 acquisti o ROAS null, di' che non ha generato acquisti tracciati, non che il ROAS è zero.
4. Italiano semplice e parlato, dando del tu. Niente gergo: se citi una sigla (CTR, CPC, ROAS) spiegala in poche parole. Numeri in formato italiano (1.432 · € 282,52 · 4,46%).
5. Massimo 180 parole.

FORMATO: testo semplice in 3 o 4 paragrafi brevi, senza elenchi puntati, senza titoli, senza markdown. Chiudi con una frase sul prossimo passo, concreta e propositiva.`;

export type AnalysisStyle = "standard" | "discorsiva";
export type AnalysisResult = { text: string; source: "ai" | "template"; warning?: string };

// ───── verifica che i numeri citati esistano nei dati ─────
function collectNumbers(v: unknown, acc: Set<number>) {
  if (typeof v === "number" && Number.isFinite(v)) { acc.add(v); acc.add(Math.abs(v)); acc.add(Math.round(Math.abs(v))); acc.add(r(Math.abs(v), 1)!); acc.add(r(Math.abs(v), 2)!); }
  else if (typeof v === "string") { for (const m of v.match(/\d+/g) ?? []) acc.add(Number(m)); }
  else if (Array.isArray(v)) v.forEach((x) => collectNumbers(x, acc));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => collectNumbers(x, acc));
}

export function parseItalianNumbers(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)) {
    out.push(Number(m[0].replace(/\./g, "").replace(",", ".")));
  }
  return out;
}

/** Restituisce i numeri citati che non compaiono nel JSON di input (tolleranza di arrotondamento). */
export function findUnsupportedNumbers(text: string, input: unknown): number[] {
  const allowed = new Set<number>();
  collectNumbers(input, allowed);
  const ok = (n: number) => {
    if (n <= 10) return true; // conteggi banali ("3 campagne", "2 azioni")
    if (n >= 2020 && n <= 2035) return true; // anni
    for (const a of allowed) { if (a === n || Math.abs(a - n) <= Math.max(0.011, Math.abs(a) * 0.006)) return true; }
    return false;
  };
  // le righe numerate "1." "2." non contano
  const cleaned = text.replace(/^\s*\d+\.\s/gm, "");
  return [...new Set(parseItalianNumbers(cleaned).filter((n) => !ok(n)))];
}

export function templateAnalysis(d: PerformanceData): string {
  const a = d.ads;
  const label = formatRange(d.period.since, d.period.until);
  if (!a.available) {
    return `Punti chiave\n- Per il periodo ${label} i dati delle campagne Meta Ads non sono al momento disponibili: ${a.reason ?? "collegamento non riuscito"}.\n\nAzioni per il periodo successivo\n1. Verificare il collegamento dell'account pubblicitario con il Sales Coach di riferimento e rigenerare il report.`;
  }
  const t = a.totals, pts: string[] = [];
  const dl = a.deltas;
  const dir = (k: string, good: "up" | "down") => { const x = dl[k]; return !x || x.pct == null || x.direction === "flat" ? null : x; };
  pts.push(`Hai investito ${formatEuro(t.spend)} raggiungendo ${t.reach ? formatInt(t.reach) + " persone" : formatInt(t.impressions) + " visualizzazioni"}, con ${formatInt(t.clicks)} click e un CTR del ${formatPercent(t.ctr ?? 0)}.`);
  if (t.purchases > 0 && t.roas != null) pts.push(`Le campagne hanno generato ${formatInt(t.purchases)} acquisti per ${formatEuro(t.purchaseValue)}: ogni euro investito ne ha restituiti ${formatNumber(t.roas, 2)} (ROAS ${formatRoas(t.roas)}), con un costo per acquisto di ${formatEuro(t.cpa ?? 0)}.`);
  const best = [...a.campaigns].filter((c) => c.totals.roas != null).sort((x, y) => y.totals.roas! - x.totals.roas!)[0];
  if (best) pts.push(`La campagna migliore è "${best.name}": ROAS ${formatRoas(best.totals.roas!)} con ${formatInt(best.totals.purchases)} acquisti.`);
  const noSales = a.campaigns.filter((c) => c.totals.purchases === 0 && c.totals.spend > 0 && !c.isFollowerCampaign);
  if (noSales.length) pts.push(`${noSales.map((c) => `"${c.name}"`).join(", ")} ha portato traffico (${formatInt(noSales.reduce((s, c) => s + c.totals.clicks, 0))} click) ma nessun acquisto tracciato: serve a far conoscere il negozio, non a vendere direttamente.`);
  const cpc = dir("cpc", "down");
  if (cpc) pts.push(`Il costo per click è ${cpc.direction === "up" ? "salito" : "sceso"} del ${formatNumber(Math.abs(cpc.pct!), 1)}% rispetto al periodo precedente: ${cpc.direction === "up" ? "un segnale da tenere sotto controllo" : "un segnale positivo"}.`);
  const actions: string[] = [];
  if (best && noSales.length) actions.push(`Spostare una quota del budget dal traffico verso "${best.name}", la campagna che converte meglio.`);
  else if (best) actions.push(`Aumentare gradualmente il budget su "${best.name}", la campagna che converte meglio, monitorando il ROAS.`);
  if (t.frequency && t.frequency >= 3) actions.push(`La frequenza è ${formatNumber(t.frequency, 2)}: rinnovare le creatività per evitare che il pubblico si stanchi.`);
  actions.push("Testare una nuova creatività (video o carosello) sulla campagna più performante e confrontarla con quella attuale.");
  actions.push("Coordinare le offerte in negozio con le campagne, per trasformare i click in visite e acquisti.");
  return `Punti chiave\n${pts.slice(0, 5).map((p) => `- ${p}`).join("\n")}\n\nAzioni per il periodo successivo\n${actions.slice(0, 3).map((x, i) => `${i + 1}. ${x}`).join("\n")}`;
}

/** Versione automatica dello stile discorsivo (senza AI): parte dalle buone notizie, con soli numeri reali. */
export function discorsivaTemplate(d: PerformanceData): string {
  const a = d.ads, ig = d.instagram;
  const label = formatRange(d.period.since, d.period.until);
  const par: string[] = [];
  if (!a.available) {
    par.push(`Ciao! Per il periodo ${label} i dati delle campagne non sono ancora disponibili: appena si sistema il collegamento ti mandiamo il quadro completo.`);
  } else {
    const t = a.totals;
    if (t.purchases > 0 && t.roas != null) par.push(`Bella notizia: nel periodo ${label} le tue campagne hanno portato ${formatInt(t.purchases)} acquisti per ${formatEuro(t.purchaseValue)}. In pratica, ogni euro investito ne ha riportati ${formatNumber(t.roas, 2)}!`);
    else par.push(`Nel periodo ${label} hai investito ${formatEuro(t.spend)} e le tue inserzioni sono state viste ${formatInt(t.impressions)} volte, con ${formatInt(t.clicks)} persone che hanno cliccato per scoprire di più: tanta attenzione sul tuo negozio.`);
    const best = [...a.campaigns].filter((c) => c.totals.roas != null && c.totals.purchases > 0).sort((x, y) => y.totals.roas! - x.totals.roas!)[0];
    if (best) par.push(`La stella del periodo è la campagna "${best.name}": ${formatInt(best.totals.purchases)} acquisti con un ritorno di ${formatRoas(best.totals.roas!)}. È la strada giusta su cui spingere.`);
    const up = Object.entries(a.deltas).find(([k, v]) => ["clicks", "purchases", "reach", "ctr", "roas"].includes(k) && v?.pct != null && v.direction === "up");
    if (up && up[1]?.pct != null) par.push(`E c'è di più: rispetto al periodo precedente stai crescendo, con un +${formatNumber(Math.abs(up[1].pct), 1)}% su ${({ clicks: "click", purchases: "acquisti", reach: "copertura", ctr: "interesse verso le inserzioni (CTR)", roas: "ritorno sull'investimento (ROAS)" } as Record<string, string>)[up[0]]}.`);
  }
  if (ig.available && ig.followers?.delta != null && ig.followers.delta > 0) par.push(`Anche su Instagram si respira aria buona: ${formatInt(ig.followers.delta)} nuovi follower nel periodo.`);
  par.push("Il prossimo passo? Continuiamo a spingere ciò che funziona e proviamo una nuova creatività per far salire ancora i risultati. Ne parliamo insieme!");
  return par.join("\n\n");
}

export async function generateAnalysis(d: PerformanceData, style: AnalysisStyle = "standard"): Promise<AnalysisResult> {
  const input = buildAnalysisInput(d);
  const fallback = () => (style === "discorsiva" ? discorsivaTemplate(d) : templateAnalysis(d));
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { text: fallback(), source: "template", warning: "Claude non è ancora collegato alla piattaforma (manca la chiave API): usata una versione automatica." };
  const client = new Anthropic({ apiKey });
  const call = async (extra?: string) => {
    const res = await client.messages.create({
      model: analysisModel(), max_tokens: 900,
      system: style === "discorsiva" ? DISCORSIVA_SYSTEM_PROMPT : ANALYSIS_SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Dati del periodo in JSON:\n${JSON.stringify(input)}${extra ? "\n\n" + extra : ""}\n\nScrivi l'analisi.` }],
    });
    return res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
  };
  try {
    let text = await call();
    let bad = findUnsupportedNumbers(text, input);
    if (bad.length) {
      text = await call(`ATTENZIONE: la bozza precedente citava numeri non presenti nei dati (${bad.join(", ")}). Riscrivi usando esclusivamente numeri del JSON.`);
      bad = findUnsupportedNumbers(text, input);
    }
    if (bad.length) return { text: fallback(), source: "template", warning: `L'analisi AI conteneva numeri non verificabili (${bad.join(", ")}): usata la versione automatica.` };
    return { text, source: "ai" };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "errore sconosciuto";
    return { text: fallback(), source: "template", warning: `Analisi AI non disponibile (${msg}): usata la versione automatica.` };
  }
}

/** Divide il testo dell'analisi in sezioni per il PDF/UI. */
export function parseAnalysis(text: string): { heading?: string; items: { kind: "bullet" | "number" | "p"; text: string }[] }[] {
  const sections: { heading?: string; items: { kind: "bullet" | "number" | "p"; text: string }[] }[] = [];
  let cur: (typeof sections)[number] = { items: [] };
  sections.push(cur);
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/\*\*/g, "");
    if (!line) continue;
    if (/^(#+\s*)?(punti chiave|azioni per il periodo successivo)\s*:?$/i.test(line)) {
      cur = { heading: line.replace(/^#+\s*/, "").replace(/:$/, ""), items: [] }; sections.push(cur); continue;
    }
    const b = line.match(/^[-•*]\s+(.*)$/); const n = line.match(/^\d+[.)]\s+(.*)$/);
    cur.items.push(b ? { kind: "bullet", text: b[1]! } : n ? { kind: "number", text: n[1]! } : { kind: "p", text: line });
  }
  return sections.filter((s) => s.items.length || s.heading);
}
