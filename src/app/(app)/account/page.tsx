import { requireActor } from "@/lib/auth";
import { Badge, Card, Field, Input, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/form-bits";
import { changeOwnPasswordAction } from "@/app/actions/team";

export const metadata = { title: "Il mio account" };

export default async function AccountPage() {
  const me = await requireActor();
  return (
    <>
      <PageHeader title="Il mio account" subtitle="I tuoi dati di accesso." actions={<Badge tone={me.role === "admin" ? "navy" : "neutral"}>{me.role === "admin" ? "Amministratore" : "Sales Coach"}</Badge>} />
      <Card className="mb-6 p-5">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-semibold text-slate">Nome</dt><dd className="text-ink">{me.name}</dd></div>
          <div><dt className="text-xs font-semibold text-slate">Email (login)</dt><dd className="text-ink">{me.email}</dd></div>
        </dl>
      </Card>
      <Card className="max-w-xl p-5">
        <h2 className="font-display text-2xl text-navy">Cambia la tua password</h2>
        <p className="mb-4 mt-1 text-sm text-slate">Serve la password attuale. Puoi cambiare solo la tua: quella degli altri la reimposta un amministratore.</p>
        <ActionForm action={changeOwnPasswordAction} submit="Aggiorna password" resetOnOk>
          <div className="space-y-4">
            <Field label="Password attuale"><Input name="current" type="password" autoComplete="current-password" required /></Field>
            <Field label="Nuova password" hint="Minimo 8 caratteri."><Input name="next" type="password" autoComplete="new-password" required minLength={8} /></Field>
            <Field label="Ripeti la nuova password"><Input name="confirm" type="password" autoComplete="new-password" required minLength={8} /></Field>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
