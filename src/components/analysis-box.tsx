"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Sparkles, Save, Pencil, MessageCircleHeart, Copy, Check, ExternalLink, X } from "lucide-react";
import { Badge, Button, buttonClass, Card, Notice, Textarea } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

type Props = {
  clientId: string; clientName: string; periodQuery: string; since: string; until: string;
  initialText: string | null; initialSource: string | null; claudeConnected: boolean;
};

const POLL_MS = 4000;
const POLL_MAX_MS = 5 * 60_000;

export function AnalysisBox({ clientId, clientName, periodQuery, since, until, initialText, initialSource, claudeConnected }: Props) {
  const [text, setText] = useState(initialText ?? "");
  const [saved, setSaved] = useState(initialText ?? "");
  const [source, setSource] = useState(initialSource);
  const [busy, setBusy] = useState<"gen" | "chat" | "save" | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<{ tone: "good" | "bad" | "warn"; text: string } | null>(null);
  const baseline = useRef<string | null>(null); // updatedAt dell'analisi prima di chiedere a Claude

  const body = (extra: object) => JSON.stringify({ ...Object.fromEntries(new URLSearchParams(periodQuery)), ...extra });
  const url = `/api/clients/${clientId}/analysis`;

  const call = async (action: "generate" | "save", style: "standard" | "discorsiva" = "standard") => {
    setBusy(action === "save" ? "save" : style === "discorsiva" ? "chat" : "gen"); setMsg(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body({ action, text, style }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Errore");
      setText(j.text); setSaved(j.text); setSource(j.source);
      setMsg(j.warning ? { tone: "warn", text: j.warning } : { tone: "good", text: action === "save" ? "Analisi salvata: sarà usata nel PDF e nell'invio." : "Analisi generata e salvata." });
    } catch (e) { setMsg({ tone: "bad", text: e instanceof Error ? e.message : "Errore" }); }
    setBusy(null);
  };

  // La richiesta per il Claude del coach: legge i dati dal connettore, scrive, e salva da sé nella piattaforma.
  const prompt = [
    `Scrivi l'analisi discorsiva del report di «${clientName}» per il periodo ${since} – ${until}, usando il connettore Performance Hub.`,
    `1. Chiama get_analysis_brief con client_id=${clientId}, da=${since}, a=${until}.`,
    `2. Scrivi il testo seguendo alla lettera le istruzioni ricevute e usando solo i numeri dei dati.`,
    `3. Salvalo con save_client_analysis (stessi client_id, da e a; il testo nel campo "testo").`,
    `Alla fine rispondimi solo con il testo salvato.`,
  ].join("\n");
  const claudeUrl = `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;

  const readSaved = async () => {
    const r = await fetch(`${url}?${periodQuery}`, { cache: "no-store" });
    return r.ok ? ((await r.json()) as { text: string | null; source: string | null; updatedAt: string | null }) : null;
  };

  const askClaude = async () => {
    setMsg(null);
    baseline.current = (await readSaved().catch(() => null))?.updatedAt ?? null;
    window.open(claudeUrl, "_blank", "noopener");
    setWaiting(true);
  };

  // Mentre Claude scrive, controlla ogni pochi secondi se l'analisi è stata salvata.
  useEffect(() => {
    if (!waiting) return;
    const t0 = Date.now();
    const id = window.setInterval(async () => {
      if (Date.now() - t0 > POLL_MAX_MS) { setWaiting(false); setMsg({ tone: "warn", text: "Non vedo ancora l'analisi. Se Claude ha finito, ricarica la pagina; altrimenti riapri Claude e invia la richiesta." }); return; }
      const a = await readSaved().catch(() => null);
      if (a?.text && a.updatedAt !== baseline.current) {
        setText(a.text); setSaved(a.text); setSource(a.source); setWaiting(false);
        setMsg({ tone: "good", text: "Claude ha salvato l'analisi: finirà nel report in automatico." });
      }
    }, POLL_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  const copy = async () => { try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* il testo si può copiare a mano */ } };
  const dirty = text !== saved;
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-gold" />
          <h3 className="font-display text-2xl text-navy">Analisi</h3>
          {source ? <Badge tone={source === "ai" ? "navy" : source === "manual" ? "gold" : "neutral"}>{source === "ai" ? "Scritta da Claude" : source === "manual" ? "Modificata a mano" : "Automatica"}</Badge> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {claudeConnected ? (
            <Button variant="gold" size="sm" onClick={askClaude} disabled={busy !== null || waiting} title="Apre il tuo Claude: scrive un commento leggero e in positivo e lo salva qui, nel report">
              <MessageCircleHeart className="size-3.5" />Genera con il mio Claude
            </Button>
          ) : (
            <Link href="/claude" className={buttonClass("gold", "sm")} title="Per usare il tuo abbonamento Claude devi prima collegarlo"><MessageCircleHeart className="size-3.5" />Collega il tuo Claude</Link>
          )}
          <Button size="sm" onClick={() => call("save")} disabled={busy !== null || !dirty || !text.trim()} aria-busy={busy === "save"}><BusyIcon busy={busy === "save"} state="weaving" tone="white" icon={<Save className="size-3.5" />} />{busy === "save" ? "Salvo…" : "Salva"}</Button>
        </div>
      </div>
      <p className="mt-1 mb-3 flex items-center gap-1 text-xs text-mist"><Pencil className="size-3" />Il testo salvato finisce nel report in automatico. Puoi modificarlo prima di scaricare il PDF o inviarlo.</p>

      {waiting ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-royal/30 bg-royal/5 px-4 py-3 text-sm text-navy">
          <BusyIcon busy state="composing" icon={null} />
          <span className="min-w-0 flex-1">Claude sta scrivendo nella tua chat. Premi invio se la richiesta non parte da sola: l&apos;analisi comparirà qui appena è salvata.</span>
          <span className="flex gap-1.5">
            <a href={claudeUrl} target="_blank" rel="noopener" className={buttonClass("outline", "sm")}><ExternalLink className="size-3.5" />Riapri Claude</a>
            <button type="button" onClick={copy} className={buttonClass("outline", "sm")}>{copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied ? "Copiata" : "Copia richiesta"}</button>
            <button type="button" onClick={() => setWaiting(false)} className={buttonClass("ghost", "sm")} aria-label="Smetti di aspettare"><X className="size-3.5" /></button>
          </span>
        </div>
      ) : null}

      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={14} placeholder="Nessuna analisi per questo periodo: premi “Genera con il mio Claude” oppure scrivila a mano. Se non la generi, verrà creata automaticamente alla prima generazione del PDF." className="min-h-64 text-[14px]" />
      <div className="mt-2 flex justify-between text-[11px] text-mist"><span>{dirty ? "Modifiche non salvate" : "Salvata"}</span><span>{text.trim() ? text.trim().split(/\s+/).length : 0} parole · consigliate ≤ 250</span></div>
      {msg ? <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}

      <details className="mt-4 border-t border-line-soft pt-3">
        <summary className="cursor-pointer select-none text-xs font-semibold text-royal">Altre versioni, senza il tuo Claude</summary>
        <p className="mt-2 text-xs text-mist">Generate dalla piattaforma: usano la chiave AI dell&apos;agenzia se presente, altrimenti una versione automatica con i numeri reali.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => call("generate", "discorsiva")} disabled={busy !== null || waiting} aria-busy={busy === "chat"}><BusyIcon busy={busy === "chat"} state="composing" icon={<MessageCircleHeart className="size-3.5" />} />{busy === "chat" ? "Scrivo…" : "Discorsiva automatica"}</Button>
          <Button variant="outline" size="sm" onClick={() => call("generate")} disabled={busy !== null || waiting} aria-busy={busy === "gen"}><BusyIcon busy={busy === "gen"} state="composing" icon={<Sparkles className="size-3.5" />} />{busy === "gen" ? "Genero…" : "Versione tecnica"}</Button>
        </div>
      </details>
    </Card>
  );
}
