"use client";
import { useState } from "react";
import { Sparkles, Save, Pencil } from "lucide-react";
import { Badge, Button, Card, Notice, Textarea } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

type Props = { clientId: string; periodQuery: string; initialText: string | null; initialSource: string | null };

export function AnalysisBox({ clientId, periodQuery, initialText, initialSource }: Props) {
  const [text, setText] = useState(initialText ?? "");
  const [saved, setSaved] = useState(initialText ?? "");
  const [source, setSource] = useState(initialSource);
  const [busy, setBusy] = useState<"gen" | "save" | null>(null);
  const [msg, setMsg] = useState<{ tone: "good" | "bad" | "warn"; text: string } | null>(null);
  const body = (extra: object) => JSON.stringify({ ...Object.fromEntries(new URLSearchParams(periodQuery)), ...extra });
  const call = async (action: "generate" | "save") => {
    setBusy(action === "generate" ? "gen" : "save"); setMsg(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/analysis`, { method: "POST", headers: { "content-type": "application/json" }, body: body({ action, text }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Errore");
      setText(j.text); setSaved(j.text); setSource(j.source);
      setMsg(j.warning ? { tone: "warn", text: j.warning } : { tone: "good", text: action === "save" ? "Analisi salvata: sarà usata nel PDF e nell'invio." : "Analisi generata e salvata." });
    } catch (e) { setMsg({ tone: "bad", text: e instanceof Error ? e.message : "Errore" }); }
    setBusy(null);
  };
  const dirty = text !== saved;
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-gold" />
          <h3 className="font-display text-2xl text-navy">Analisi</h3>
          {source ? <Badge tone={source === "ai" ? "navy" : source === "manual" ? "gold" : "neutral"}>{source === "ai" ? "Generata con AI" : source === "manual" ? "Modificata a mano" : "Automatica"}</Badge> : null}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => call("generate")} disabled={busy !== null} aria-busy={busy === "gen"}><BusyIcon busy={busy === "gen"} state="composing" icon={<Sparkles className="size-3.5" />} />{busy === "gen" ? "Genero…" : text ? "Rigenera con AI" : "Genera con AI"}</Button>
          <Button size="sm" onClick={() => call("save")} disabled={busy !== null || !dirty || !text.trim()} aria-busy={busy === "save"}><BusyIcon busy={busy === "save"} state="weaving" tone="white" icon={<Save className="size-3.5" />} />{busy === "save" ? "Salvo…" : "Salva"}</Button>
        </div>
      </div>
      <p className="mt-1 mb-3 text-xs text-mist flex items-center gap-1"><Pencil className="size-3" />Puoi modificare il testo prima di scaricare il PDF o inviare il report al cliente.</p>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={14} placeholder="Nessuna analisi per questo periodo: premi “Genera con AI” oppure scrivila a mano. Se non la generi, verrà creata automaticamente alla prima generazione del PDF." className="min-h-64 text-[14px]" />
      <div className="mt-2 flex justify-between text-[11px] text-mist"><span>{dirty ? "Modifiche non salvate" : "Salvata"}</span><span>{text.trim() ? text.trim().split(/\s+/).length : 0} parole · consigliate ≤ 250</span></div>
      {msg ? <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}
    </Card>
  );
}
