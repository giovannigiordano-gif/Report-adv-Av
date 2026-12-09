import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/db";
import { clients, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Badge, Card, Field, Input, Label, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/form-bits";
import { createCoachAction, resetCoachPasswordAction, updateCoachAction } from "@/app/actions/admin";

export const metadata = { title: "Sales Coach" };

export default async function CoachesPage() {
  await requireAdmin();
  const db = await getDb();
  const coaches = await db.select().from(users).where(eq(users.role, "coach")).orderBy(users.name);
  const cl = await db.select({ id: clients.id, coachId: clients.coachId }).from(clients);
  return (
    <>
      <PageHeader title="Sales Coach" subtitle="Crea e gestisci i coach: ognuno vede solo i clienti che gli assegni." />
      <Card className="p-5 mb-6">
        <h2 className="font-display text-2xl text-navy mb-3">Nuovo Sales Coach</h2>
        <ActionForm action={createCoachAction} submit="Crea coach" resetOnOk>
          <div className="grid gap-4 sm:grid-cols-2">
            <Label>Nome e cognome<Input name="name" required /></Label>
            <Label>Email (login)<Input name="email" type="email" required /></Label>
            <Label hint="Compare nel PDF come contatto del coach">Telefono<Input name="phone" placeholder="+39 …" /></Label>
            <Label hint="Minimo 8 caratteri">Password iniziale<Input name="password" type="text" autoComplete="off" required minLength={8} /></Label>
          </div>
        </ActionForm>
      </Card>
      <div className="space-y-3">
        {coaches.map((c) => (
          <Card key={c.id} className="p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3"><h3 className="font-display text-2xl text-navy">{c.name}</h3>{c.active ? <Badge tone="good">Attivo</Badge> : <Badge tone="bad">Disattivato</Badge>}<Badge>{cl.filter((x) => x.coachId === c.id).length} clienti</Badge></div>
            <ActionForm action={updateCoachAction} submit="Salva modifiche">
              <input type="hidden" name="id" value={c.id} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Label>Nome<Input name="name" defaultValue={c.name} required /></Label>
                <Label>Email<Input name="email" type="email" defaultValue={c.email} required /></Label>
                <Label>Telefono<Input name="phone" defaultValue={c.phone ?? ""} /></Label>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-slate"><input type="checkbox" name="active" defaultChecked={c.active} className="size-4 accent-[#013570]" />Account attivo (se disattivato non può accedere)</label>
            </ActionForm>
            <details className="mt-4 border-t border-line-soft pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-royal">Reimposta password</summary>
              <ActionForm action={resetCoachPasswordAction} submit="Imposta nuova password" className="mt-3 max-w-sm">
                <input type="hidden" name="id" value={c.id} />
                <Field label="Nuova password"><Input name="password" type="text" autoComplete="off" minLength={8} required /></Field>
              </ActionForm>
            </details>
          </Card>
        ))}
        {coaches.length === 0 ? <p className="text-sm text-slate">Nessun coach ancora creato.</p> : null}
      </div>
    </>
  );
}
