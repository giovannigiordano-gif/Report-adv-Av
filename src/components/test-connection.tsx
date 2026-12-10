"use client";
import { useState } from "react";
import { PlugZap } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

type Res = { ok: boolean; error?: string; kind?: string; graphVersion?: string; identity?: string; adAccounts?: number; instagramAccounts?: number; instagramPartial?: boolean; scopes?: string[] | null; expiresAt?: string | null; source?: string };

export function TestConnection({ tokenInputId }: { tokenInputId: string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  async function test() {
    setBusy(true); setRes(null);
    const token = (document.getElementById(tokenInputId) as HTMLInputElement | null)?.value;
    try {
      const r = await fetch("/api/meta/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
      setRes(await r.json());
    } catch { setRes({ ok: false, error: "Richiesta non riuscita." }); }
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" className="min-w-[11.5rem]" onClick={test} disabled={busy} aria-busy={busy}><BusyIcon busy={busy} state="connecting" icon={<PlugZap className="size-4" />} />{busy ? "Contatto Meta…" : "Test connessione"}</Button>
      
      {res?.ok ? (
        <Notice tone="good" title="Connessione riuscita">
          Identità: <b>{res.identity}</b> · Graph API {res.graphVersion} · {res.adAccounts} account pubblicitari · {res.instagramPartial ? "elenco Instagram troppo lungo (non conteggiato)" : `${res.instagramAccounts} account Instagram`} · fonte: {res.source}.
          {res.expiresAt ? <> Scadenza token: {new Date(res.expiresAt).toLocaleDateString("it-IT")}.</> : res.scopes ? <> Token senza scadenza.</> : null}
          {res.scopes ? <div className="mt-1 text-[11px]">Permessi: {res.scopes.join(", ")}</div> : null}
        </Notice>
      ) : res ? <Notice tone="bad" title="Connessione non riuscita">{res.error}</Notice> : null}
    </div>
  );
}
