"use client";
import { useState } from "react";
import { Download, Send, X } from "lucide-react";
import { Button, Card, Notice, Textarea, buttonClass } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

export function ReportActions({ clientId, periodQuery, recipients, coachEmail }: { clientId: string; periodQuery: string; recipients: string[]; coachEmail?: string | null }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(recipients.join(", "));
  const [cc, setCc] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [dl, setDl] = useState(false);

  async function download() {
    setDl(true); setMsg(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/pdf?${periodQuery}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Generazione PDF non riuscita");
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "report.pdf";
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: name }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { setMsg({ tone: "bad", text: e instanceof Error ? e.message : "Errore" }); }
    setDl(false);
  }
  async function send() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/send`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(new URLSearchParams(periodQuery)), to: to.split(/[\s,;]+/).filter(Boolean), ccCoach: cc }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Invio non riuscito");
      setMsg({ tone: "good", text: "Report inviato. Lo trovi nello storico." }); setOpen(false);
    } catch (e) { setMsg({ tone: "bad", text: e instanceof Error ? e.message : "Errore" }); }
    setBusy(false);
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={download} disabled={dl} aria-busy={dl}><BusyIcon busy={dl} state="composing" icon={<Download className="size-4" />} />{dl ? "Genero il PDF…" : "Scarica PDF"}</Button>
        <Button variant="gold" onClick={() => setOpen(true)}><Send className="size-4" />Invia ora</Button>
      </div>
      {msg && !open ? <div className="mt-3 w-full"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-navy-deep/60 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Invia report">
          <Card className="w-full max-w-lg rounded-b-none sm:rounded-b-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between"><h3 className="font-display text-2xl text-navy">Invia report al cliente</h3><button onClick={() => setOpen(false)} aria-label="Chiudi" className="p-1 text-mist hover:text-navy"><X className="size-5" /></button></div>
            <p className="mt-1 text-sm text-slate">Il PDF verrà generato con l&apos;analisi attuale e inviato via email come allegato.</p>
            <label className="mt-4 block space-y-1.5"><span className="text-xs font-semibold text-slate">Destinatari (separati da virgola)</span>
              <Textarea value={to} onChange={(e) => setTo(e.target.value)} rows={2} placeholder="cliente@esempio.it" /></label>
            {coachEmail ? <label className="mt-3 flex items-center gap-2 text-sm text-slate"><input type="checkbox" checked={cc} onChange={(e) => setCc(e.target.checked)} className="size-4 accent-[#013570]" />Metti in copia il coach ({coachEmail})</label> : null}
            {msg ? <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}
            <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Annulla</Button><Button onClick={send} disabled={busy || !to.trim()} aria-busy={busy}><BusyIcon busy={busy} state="weaving" tone="white" icon={<Send className="size-4" />} />{busy ? "Invio in corso…" : "Invia report"}</Button></div>
          </Card>
        </div>
      ) : null}
    </>
  );
}
export { buttonClass };
