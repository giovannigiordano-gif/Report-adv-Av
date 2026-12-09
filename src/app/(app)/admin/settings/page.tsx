import { requireAdmin } from "@/lib/auth";
import { getMetaToken, getSender } from "@/lib/settings";
import { blobEnabled } from "@/lib/storage";
import { GRAPH_VERSION } from "@/lib/meta/graph";
import { analysisModel } from "@/lib/analysis";
import { Badge, Card, Input, Label, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/form-bits";
import { saveSettingsAction } from "@/app/actions/admin";
import { TestConnection } from "@/components/test-connection";

export const metadata = { title: "Impostazioni" };

export default async function SettingsPage() {
  await requireAdmin();
  const [{ source }, sender] = await Promise.all([getMetaToken(), getSender()]);
  const status = [
    ["Token Meta", source === "db" ? "Salvato (cifrato)" : source === "env" ? "Da variabile d'ambiente" : "Non configurato", !!source],
    ["Anthropic (analisi AI)", process.env.ANTHROPIC_API_KEY ? `Attivo · ${analysisModel()}` : "Chiave mancante: analisi automatica", !!process.env.ANTHROPIC_API_KEY],
    ["Resend (email)", process.env.RESEND_API_KEY ? "Attivo" : "Chiave mancante: invio disabilitato", !!process.env.RESEND_API_KEY],
    ["Vercel Blob (PDF)", blobEnabled() ? "Attivo" : "Non configurato: PDF salvati nel database", blobEnabled()],
    ["Cron invii automatici", process.env.CRON_SECRET ? "CRON_SECRET impostato" : "CRON_SECRET mancante", !!process.env.CRON_SECRET],
  ] as const;
  return (
    <>
      <PageHeader title="Impostazioni" subtitle={`Meta Graph API ${GRAPH_VERSION}`} />
      <Card className="p-5 mb-6">
        <h2 className="font-display text-2xl text-navy mb-3">Stato integrazioni</h2>
        <ul className="divide-y divide-line-soft">{status.map(([l, v, ok]) => <li key={l} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="font-semibold text-slate">{l}</span><Badge tone={ok ? "good" : "warn"}>{v}</Badge></li>)}</ul>
      </Card>
      <Card className="p-5 mb-6">
        <h2 className="font-display text-2xl text-navy">Token Meta (System User)</h2>
        <p className="mb-4 mt-1 text-sm text-slate">Il token viene cifrato (AES-256-GCM) prima di essere salvato. Permessi necessari: <code>ads_read</code>, <code>business_management</code>, <code>instagram_basic</code>, <code>instagram_manage_insights</code>, <code>pages_show_list</code>. In mancanza, si usa la variabile <code>META_ACCESS_TOKEN</code>.</p>
        <ActionForm action={saveSettingsAction} submit="Salva impostazioni">
          <div className="grid gap-4 sm:grid-cols-2">
            <Label className="sm:col-span-2" hint={source ? "Lascia vuoto per mantenere quello attuale" : undefined}>Token di accesso<Input id="metaToken" name="metaToken" type="password" autoComplete="off" placeholder={source ? "••••••••••••••••" : "EAAB…"} /></Label>
            <Label>Nome mittente email<Input name="senderName" defaultValue={sender.name} /></Label>
            <Label hint="Deve appartenere a un dominio verificato su Resend">Email mittente<Input name="senderEmail" type="email" defaultValue={sender.email} /></Label>
            <Label>Rispondi a<Input name="replyTo" type="email" defaultValue={sender.replyTo} /></Label>
            {source === "db" ? <label className="flex items-end gap-2 pb-2 text-sm text-slate"><input type="checkbox" name="removeToken" className="size-4 accent-[#013570]" />Rimuovi il token salvato</label> : null}
          </div>
        </ActionForm>
        <div className="mt-5 border-t border-line-soft pt-4"><TestConnection tokenInputId="metaToken" /></div>
      </Card>
    </>
  );
}
