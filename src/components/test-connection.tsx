"use client";
import { useState } from "react";
import { Loader2, PlugZap } from "lucide-react";
import { Button, Notice } from "@/components/ui";

type Res = { ok: boolean; error?: string; kind?: string; graphVersion?: string; identity?: string; adAccounts?: number; instagramAccounts?: number; scopes?: string[] | null; expiresAt?: string | null; source?: string };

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
      <Button type="button" variant="outline" onClick={test} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}Test connessione</Button>
      {res?.ok ? (
        <Notice tone="good" title="Connessione riuscita">
          Identità: <b>{res.identity}</b> · Graph API {res.graphVersion} · {res.adAccounts} account pubblicitari · {res.instagramAccounts} account Instagram · fonte: {res.source}.
          {res.expiresAt ? <> Scadenza token: {new Date(res.expiresAt).toLocaleDateString("it-IT")}.</> : res.scopes ? <> Token senza scadenza.</> : null}
          {res.scopes ? <div className="mt-1 text-[11px]">Permessi: {res.scopes.join(", ")}</div> : null}
        </Notice>
      ) : res ? <Notice tone="bad" title="Connessione non riuscita">{res.error}</Notice> : null}
    </div>
  );
}
