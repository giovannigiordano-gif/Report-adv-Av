import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/db";
import { clients } from "@/db/schema";
import { listTeam } from "@/lib/services/team";
import { Badge, Card, Field, Input, Label, PageHeader, Select } from "@/components/ui";
import { ActionForm } from "@/components/form-bits";
import { createUserAction, resetUserPasswordAction, updateUserAction } from "@/app/actions/team";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const me = await requireAdmin();
  const team = await listTeam(me);
  const db = await getDb();
  const cl = await db.select({ coachId: clients.coachId }).from(clients);
  const groups = [
    { title: "Amministratori", hint: "Vedono tutti i clienti e gestiscono team e impostazioni.", rows: team.filter((u) => u.role === "admin") },
    { title: "Sales Coach", hint: "Vedono solo i clienti che gli assegni.", rows: team.filter((u) => u.role === "coach") },
  ];
  return (
    <>
      <PageHeader title="Team" subtitle="Crea e gestisci amministratori e Sales Coach. Solo gli amministratori possono farlo." />
      <Card className="mb-6 p-5">
        <h2 className="mb-3 font-display text-2xl text-navy">Nuovo utente</h2>
        <ActionForm action={createUserAction} submit="Crea utente" resetOnOk>
          <div className="grid gap-4 sm:grid-cols-2">
            <Label>Nome e cognome<Input name="name" required /></Label>
            <Label>Email (login)<Input name="email" type="email" required /></Label>
            <Label>Ruolo<Select name="role" defaultValue="coach"><option value="coach">Sales Coach</option><option value="admin">Amministratore</option></Select></Label>
            <Label hint="Compare nel PDF come contatto del coach">Telefono<Input name="phone" placeholder="+39 …" /></Label>
            <Label className="sm:col-span-2" hint="Minimo 8 caratteri. Comunicala all'interessato: potrà cambiarla da «Il mio account».">Password iniziale<Input name="password" type="text" autoComplete="off" required minLength={8} /></Label>
          </div>
        </ActionForm>
      </Card>

      {groups.map((g) => (
        <section key={g.title} className="mb-8">
          <div className="mb-3"><h2 className="font-display text-3xl text-navy">{g.title}</h2><p className="text-sm text-slate">{g.hint}</p></div>
          <div className="space-y-3">
            {g.rows.map((u) => {
              const isMe = u.id === me.id;
              return (
                <Card key={u.id} className="p-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-2xl text-navy">{u.name}</h3>
                    {isMe ? <Badge tone="navy">Tu</Badge> : null}
                    {u.active ? <Badge tone="good">Attivo</Badge> : <Badge tone="bad">Disattivato</Badge>}
                    {u.role === "coach" ? <Badge>{cl.filter((x) => x.coachId === u.id).length} clienti</Badge> : null}
                  </div>
                  <ActionForm action={updateUserAction} submit="Salva modifiche">
                    <input type="hidden" name="id" value={u.id} />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Label>Nome<Input name="name" defaultValue={u.name} required /></Label>
                      <Label>Email<Input name="email" type="email" defaultValue={u.email} required /></Label>
                      <Label>Telefono<Input name="phone" defaultValue={u.phone ?? ""} /></Label>
                      <Label>Ruolo<Select name="role" defaultValue={u.role}><option value="coach">Sales Coach</option><option value="admin">Amministratore</option></Select></Label>
                    </div>
                    <label className="mt-3 flex items-center gap-2 text-sm text-slate"><input type="checkbox" name="active" defaultChecked={u.active} className="size-4 accent-[#013570]" />Account attivo (se disattivato non può accedere e Claude viene scollegato)</label>
                    {isMe ? <p className="mt-2 text-xs text-mist">Non puoi disattivare te stesso né toglierti il ruolo di amministratore.</p> : null}
                  </ActionForm>
                  <details className="mt-4 border-t border-line-soft pt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-royal">Reimposta password</summary>
                    <ActionForm action={resetUserPasswordAction} submit="Imposta nuova password" className="mt-3 max-w-sm">
                      <input type="hidden" name="id" value={u.id} />
                      <Field label="Nuova password" hint="Le sessioni attive di questo utente vengono chiuse."><Input name="password" type="text" autoComplete="off" minLength={8} required /></Field>
                    </ActionForm>
                  </details>
                </Card>
              );
            })}
            {g.rows.length === 0 ? <p className="text-sm text-slate">Nessun utente.</p> : null}
          </div>
        </section>
      ))}
    </>
  );
}
