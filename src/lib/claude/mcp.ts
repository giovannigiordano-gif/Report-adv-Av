/**
 * Server MCP remoto (trasporto HTTP stateless, JSON-RPC 2.0) del Performance Hub.
 * Ogni chiamata gira con l'Actor del coach che ha autorizzato il collegamento, quindi vede e tocca solo i suoi
 * clienti (stesso filtro server-side dell'app). L'unica scrittura consentita è il testo dell'analisi del report.
 */
import type { Actor } from "@/lib/auth";
import { getClient, listClients, saveAnalysis } from "@/lib/dal";
import { buildAnalysisInput, DISCORSIVA_SYSTEM_PROMPT, findUnsupportedNumbers } from "@/lib/analysis";
import { periodFrom } from "@/lib/api-helpers";
import { PRESET_LABELS, resolvePreset, todayInRome, type PeriodPreset } from "@/lib/dates";
import { computePerformance } from "@/lib/performance";

export const SUPPORTED_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const PRESETS = ["last_7", "last_30", "this_month", "last_month"] as const;

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
type Reply = { jsonrpc: "2.0"; id: string | number | null; result?: unknown; error?: { code: number; message: string } };

export const TOOLS = [
  {
    name: "list_clients",
    description: "Elenco dei clienti del coach nel Performance Hub di Abbigliamento Vincente (id, nome, account pubblicitario Meta, Instagram, coach). Sola lettura.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, title: "Elenco clienti" },
  },
  {
    name: "get_client_performance",
    description: "KPI di un cliente per un periodo: Meta Ads (spesa, copertura, click, CTR, CPC, CPM, acquisti, ROAS, variazioni sul periodo precedente, campagne principali) e Instagram organico. Sola lettura.",
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "ID del cliente, da list_clients." },
        periodo: { type: "string", enum: [...PRESETS], description: "Ultimi 7 giorni (last_7, predefinito), ultimi 30 (last_30), mese corrente (this_month), mese precedente (last_month)." },
      },
      required: ["client_id"], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, title: "Performance cliente" },
  },
  {
    name: "get_analysis_brief",
    description: "Dati e istruzioni per scrivere l'analisi discorsiva del report di un cliente per un periodo preciso. Restituisce le istruzioni di stile e il JSON dei dati: usa SOLO quei numeri. Poi salva il testo con save_client_analysis. Sola lettura.",
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "ID del cliente, da list_clients." },
        da: { type: "string", description: "Primo giorno del periodo, formato AAAA-MM-GG." },
        a: { type: "string", description: "Ultimo giorno del periodo, formato AAAA-MM-GG." },
      },
      required: ["client_id", "da", "a"], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, title: "Dati e istruzioni per l'analisi" },
  },
  {
    name: "save_client_analysis",
    description: "Salva il testo dell'analisi discorsiva nel Performance Hub: comparirà nella scheda del cliente e verrà inclusa nel report PDF di quel periodo (sostituisce l'analisi già salvata). Il testo deve usare solo numeri presenti nei dati di get_analysis_brief, altrimenti viene rifiutato.",
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "ID del cliente." },
        da: { type: "string", description: "Primo giorno del periodo, AAAA-MM-GG (lo stesso di get_analysis_brief)." },
        a: { type: "string", description: "Ultimo giorno del periodo, AAAA-MM-GG." },
        testo: { type: "string", description: "Il testo dell'analisi, in italiano, 3-4 paragrafi brevi." },
      },
      required: ["client_id", "da", "a", "testo"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, title: "Salva analisi del report" },
  },
] as const;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError: true } : {}) });
const json = (v: unknown) => text(JSON.stringify(v, null, 1));

async function callTool(name: string, args: Record<string, unknown>, actor: Actor) {
  if (name === "list_clients") {
    const rows = await listClients(actor);
    return json(rows.map((c) => ({ id: c.id, nome: c.name, account_pubblicitario: c.adAccountId, instagram: c.igUsername ? `@${c.igUsername}` : null, coach: c.coach?.name ?? null })));
  }
  if (name === "get_client_performance") {
    const id = String(args.client_id ?? "");
    const preset = (PRESETS as readonly string[]).includes(String(args.periodo)) ? (args.periodo as PeriodPreset) : "last_7";
    const client = await getClient(actor, id);
    if (!client) return text("Cliente non trovato o non assegnato a questo coach.", true);
    const period = resolvePreset(preset, todayInRome());
    const d = await computePerformance(client, period);
    const ads = d.ads, ig = d.instagram;
    return json({
      cliente: client.name, periodo: { etichetta: PRESET_LABELS[preset], da: period.since, a: period.until }, precedente: { da: d.previous.since, a: d.previous.until },
      meta_ads: ads.available ? {
        totali: ads.totals,
        variazioni_pct: Object.fromEntries(Object.entries(ads.deltas).map(([k, v]) => [k, v?.pct ?? null])),
        campagne: ads.campaigns.slice(0, 15).map((c) => ({ nome: c.name, obiettivo: c.objective, spesa: c.totals.spend, click: c.totals.clicks, acquisti: c.totals.purchases, roas: c.totals.roas })),
        migliori_inserzioni: ads.topAds.map((a) => ({ nome: a.name, campagna: a.campaignName, spesa: a.totals.spend, click: a.totals.clicks, roas: a.totals.roas })),
      } : { non_disponibile: ads.reason ?? "Dati non recuperabili." },
      instagram: ig.available ? { username: ig.username, follower: ig.followers, metriche_account: ig.account?.totals, reel: ig.reels, post: ig.posts } : { non_disponibile: ig.reason ?? "Dati non recuperabili." },
    });
  }
  if (name === "get_analysis_brief" || name === "save_client_analysis") {
    const id = String(args.client_id ?? "");
    const da = String(args.da ?? ""), a = String(args.a ?? "");
    if (!ISO_DAY.test(da) || !ISO_DAY.test(a) || da > a) return text("Periodo non valido: usa da e a nel formato AAAA-MM-GG, con da non successivo ad a.", true);
    const client = await getClient(actor, id);
    if (!client) return text("Cliente non trovato o non assegnato a questo coach.", true);
    const period = periodFrom({ periodo: "custom", da, a }); // senza "custom" le date verrebbero ignorate
    const data = await computePerformance(client, period);
    const input = buildAnalysisInput(data);
    if (name === "get_analysis_brief") return json({ istruzioni: DISCORSIVA_SYSTEM_PROMPT, dati: input });
    const body = String(args.testo ?? "").trim();
    if (body.length < 40) return text("Il testo è troppo corto: scrivi 3-4 paragrafi.", true);
    if (body.length > 6000) return text("Il testo è troppo lungo (massimo 6.000 caratteri): accorcialo.", true);
    const bad = findUnsupportedNumbers(body, input);
    if (bad.length) return text(`Testo non salvato: cita numeri che non compaiono nei dati (${bad.join(", ")}). Riscrivilo usando soltanto i numeri di get_analysis_brief e salvalo di nuovo.`, true);
    await saveAnalysis(actor, id, period.since, period.until, body, "ai");
    return text(`Analisi salvata per ${client.name} (${period.since} – ${period.until}). Comparirà nella scheda cliente e nel report PDF.`);
  }
  return text(`Strumento sconosciuto: ${name}`, true);
}

/** Gestisce un messaggio JSON-RPC. Ritorna null per le notifiche (nessuna risposta). */
export async function handleRpc(msg: Rpc, actor: Actor): Promise<Reply | null> {
  const id = msg.id ?? null;
  const ok = (result: unknown): Reply => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string): Reply => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (msg.id === undefined) return null; // notifica (es. notifications/initialized)
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "av-performance-hub", title: "Abbigliamento Vincente · Performance Hub", version: "1.0.0" },
        instructions: "Dati di performance (Meta Ads e Instagram) dei clienti del coach. Parti da list_clients, poi get_client_performance. Per l'analisi del report: get_analysis_brief (dati e istruzioni), poi save_client_analysis per salvare il testo.",
      });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools: TOOLS });
    case "tools/call": {
      try {
        return ok(await callTool(String(msg.params?.name ?? ""), (msg.params?.arguments ?? {}) as Record<string, unknown>, actor));
      } catch (e) {
        return ok(text(`Errore nel recupero dei dati: ${e instanceof Error ? e.message : "imprevisto"}`, true));
      }
    }
    default: return err(-32601, `Metodo non supportato: ${msg.method}`);
  }
}
