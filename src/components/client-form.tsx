"use client";
import { useActionState, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Button, Card, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { saveClientAction, type FormState } from "@/app/actions/admin";
/* eslint-disable @next/next/no-img-element */

type AdAcc = { id: string; accountId: string; name: string; status: number; business?: string };
type Ig = { id: string; username: string; pictureUrl: string | null; source?: string };
type Disc = { auto: Ig | null; candidates: Ig[]; allAccessible: Ig[]; steps: { step: number; label: string; found: number }[] };
type Initial = { id?: string; name: string; adAccountId: string; adAccountName: string; igUserId: string; igUsername: string; igPictureUrl: string; coachId: string; recipients: string; active: boolean; logoData: string | null };

export function ClientForm({ initial, coaches }: { initial: Initial; coaches: { id: string; name: string }[] }) {
  const [state, run, pending] = useActionState<FormState, FormData>(saveClientAction, {});
  const [acc, setAcc] = useState({ id: initial.adAccountId, name: initial.adAccountName });
  const [ig, setIg] = useState<Ig | null>(initial.igUserId ? { id: initial.igUserId, username: initial.igUsername, pictureUrl: initial.igPictureUrl || null } : null);
  const [accounts, setAccounts] = useState<AdAcc[] | null>(null);
  const [accErr, setAccErr] = useState<string | null>(null);
  const [loadingAcc, setLoadingAcc] = useState(false);
  const [disc, setDisc] = useState<Disc | null>(null);
  const [discErr, setDiscErr] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [manualIg, setManualIg] = useState(false);

  async function loadAccounts() {
    setLoadingAcc(true); setAccErr(null);
    try {
      const r = await fetch("/api/meta/ad-accounts"); const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setAccounts(j.accounts);
    } catch (e) { setAccErr(e instanceof Error ? e.message : "Errore"); }
    setLoadingAcc(false);
  }
  async function detect(adId: string) {
    if (!/^(act_)?\d{5,20}$/.test(adId)) return;
    setDetecting(true); setDisc(null); setDiscErr(null); setManualIg(false);
    try {
      const r = await fetch(`/api/meta/instagram?adAccount=${encodeURIComponent(adId)}`); const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setDisc(j);
      if (j.auto) setIg(j.auto); else setManualIg(true);
    } catch (e) { setDiscErr(e instanceof Error ? e.message : "Errore"); setManualIg(true); }
    setDetecting(false);
  }
  function pickAccount(a: AdAcc) { setAcc({ id: a.id, name: a.name }); void detect(a.id); }

  return (
    <form action={run} className="space-y-6">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <Card className="p-5 space-y-4">
        <h2 className="font-display text-2xl text-navy">Anagrafica</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome cliente"><Input name="name" defaultValue={initial.name} required /></Field>
          <Field label="Sales Coach di riferimento" hint="Il coach vede solo i clienti a lui assegnati. Puoi riassegnarlo in qualsiasi momento.">
            <Select name="coachId" defaultValue={initial.coachId}><option value="">— Nessun coach —</option>{coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </Field>
          <Field label="Logo cliente (opzionale)" hint="PNG/JPG, comparirà sulla copertina del PDF.">
            <div className="flex items-center gap-3">{initial.logoData ? <img src={initial.logoData} alt="" className="size-12 rounded-lg border border-line-soft object-contain p-1" /> : null}<Input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="pt-2" /></div>
            {initial.logoData ? <label className="mt-1 flex items-center gap-2 text-xs text-slate"><input type="checkbox" name="removeLogo" className="accent-[#013570]" />Rimuovi logo attuale</label> : null}
          </Field>
          <Field label="Email destinatari report" hint="Separate da virgola. Qui arriveranno i report inviati."><Textarea name="recipients" defaultValue={initial.recipients} rows={2} placeholder="cliente@esempio.it, titolare@esempio.it" /></Field>
        </div>
        {initial.id ? <label className="flex items-center gap-2 text-sm text-slate"><input type="checkbox" name="active" defaultChecked={initial.active} className="size-4 accent-[#013570]" />Cliente attivo (se disattivato sparisce dalla dashboard dei coach)</label> : null}
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-2xl text-navy">Account pubblicitario Meta</h2>
          <Button type="button" variant="outline" size="sm" onClick={loadAccounts} disabled={loadingAcc}>{loadingAcc ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}Scegli dall&apos;elenco del token</Button></div>
        {accErr ? <Notice tone="warn" title="Impossibile leggere gli account">{accErr} Puoi comunque inserire l&apos;ID a mano.</Notice> : null}
        {accounts ? (
          <Field label={`Account accessibili dal token (${accounts.length})`}>
            <Select value={acc.id} onChange={(e) => { const a = accounts.find((x) => x.id === e.target.value); if (a) pickAccount(a); }}>
              <option value="">— Seleziona —</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.id}{a.status !== 1 ? " (non attivo)" : ""}{a.business ? ` · ${a.business}` : ""}</option>)}
            </Select>
          </Field>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ID account pubblicitario" hint="Formato act_1234567890"><Input name="adAccountId" value={acc.id} onChange={(e) => setAcc({ ...acc, id: e.target.value })} onBlur={() => !ig && void detect(acc.id)} placeholder="act_1234567890" /></Field>
          <Field label="Nome account"><Input name="adAccountName" value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} /></Field>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-2xl text-navy">Account Instagram</h2>
          <Button type="button" variant="outline" size="sm" onClick={() => detect(acc.id)} disabled={detecting || !acc.id}>{detecting ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}Rileva automaticamente</Button></div>
        <input type="hidden" name="igUserId" value={ig?.id ?? ""} /><input type="hidden" name="igUsername" value={ig?.username ?? ""} /><input type="hidden" name="igPictureUrl" value={ig?.pictureUrl ?? ""} />
        {ig ? (
          <div className="flex items-center gap-3 rounded-xl border border-line-soft bg-cream-soft p-3">
            {ig.pictureUrl ? <img src={ig.pictureUrl} alt="" className="size-12 rounded-full object-cover" /> : <div className="grid size-12 place-items-center rounded-full bg-navy text-gold font-display">IG</div>}
            <div className="flex-1 min-w-0"><p className="font-bold text-navy">@{ig.username}</p><p className="text-xs text-mist">ID {ig.id}{ig.source ? ` · trovato da: ${ig.source}` : ""}</p></div>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setIg(null); setManualIg(true); }}>Cambia / rimuovi</Button>
          </div>
        ) : <p className="text-sm text-slate">Nessun account Instagram collegato.</p>}
        {disc?.auto && ig?.id === disc.auto.id ? <Notice tone="good" title="Rilevato automaticamente">Controlla foto e username: se è l&apos;account giusto basta salvare. Puoi sempre cambiarlo.</Notice> : null}
        {disc && !disc.auto ? <Notice tone="warn" title={disc.candidates.length ? `Trovati ${disc.candidates.length} account: scegli quello corretto` : "Nessun account Instagram rilevato automaticamente"}>Scegli manualmente dall&apos;elenco di tutti gli account accessibili dal token.</Notice> : null}
        {discErr ? <Notice tone="warn" title="Rilevamento non riuscito">{discErr}</Notice> : null}
        {manualIg ? (
          <div className="space-y-3">
            {disc?.allAccessible.length ? (
              <Field label={`Account Instagram accessibili (${disc.allAccessible.length})`}>
                <Select value={ig?.id ?? ""} onChange={(e) => setIg(disc.allAccessible.find((x) => x.id === e.target.value) ?? null)}>
                  <option value="">— Seleziona —</option>{disc.allAccessible.map((a) => <option key={a.id} value={a.id}>@{a.username} · {a.id}</option>)}
                </Select>
              </Field>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ID Instagram (manuale)"><Input value={ig?.id ?? ""} onChange={(e) => setIg({ id: e.target.value.trim(), username: ig?.username ?? "", pictureUrl: ig?.pictureUrl ?? null })} placeholder="17841400000000000" /></Field>
              <Field label="Username"><Input value={ig?.username ?? ""} onChange={(e) => setIg({ id: ig?.id ?? "", username: e.target.value, pictureUrl: ig?.pictureUrl ?? null })} placeholder="nomeprofilo" /></Field>
            </div>
          </div>
        ) : null}
      </Card>

      {state.error ? <Notice tone="bad">{state.error}</Notice> : null}
      <div className="flex gap-2"><Button type="submit" size="lg" disabled={pending}>{pending ? "Salvo…" : initial.id ? "Salva modifiche" : "Crea cliente"}</Button></div>
    </form>
  );
}
