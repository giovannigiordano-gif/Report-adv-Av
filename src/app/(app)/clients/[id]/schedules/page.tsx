import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2, Pause, Play } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { getClient, listSchedules } from "@/lib/dal";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { ScheduleForm } from "@/components/schedule-form";
import { deleteScheduleAction, toggleScheduleAction } from "@/app/actions/schedules";
import { describeSchedule, PERIOD_KIND_LABELS, fmtDateTime } from "@/lib/schedule-labels";
import { formatDateLong } from "@/lib/dates";

export const metadata = { title: "Invii automatici" };

export default async function ClientSchedules({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const { id } = await params;
  const client = await getClient(actor, id);
  if (!client) notFound();
  const list = await listSchedules(actor, id);
  return (
    <>
      <Link href={`/clients/${id}`} className="mb-3 inline-flex items-center gap-1 text-sm text-royal"><ArrowLeft className="size-4" />{client.name}</Link>
      <PageHeader title="Invii automatici" subtitle="Il report PDF parte da solo all'orario scelto (fuso Europe/Rome) verso i destinatari del cliente." />
      <div className="space-y-4">
        {list.map((s) => (
          <Card key={s.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2"><h3 className="font-display text-2xl text-navy">{s.name}</h3>{s.active ? <Badge tone="good">Attiva</Badge> : <Badge>In pausa</Badge>}{s.lastStatus === "failed" ? <Badge tone="bad">Ultimo invio fallito</Badge> : s.lastStatus === "sent" ? <Badge tone="good">Ultimo invio riuscito</Badge> : null}</div>
                <p className="mt-1 text-sm text-slate">{describeSchedule(s)} · {PERIOD_KIND_LABELS[s.periodKind]}</p>
                <p className="text-xs text-mist">Prossimo invio: {s.active ? fmtDateTime(s.nextRunAt) : "—"} · Ultimo: {fmtDateTime(s.lastRunAt)}</p>
                {s.lastError ? <p className="mt-1 text-xs text-negative">Errore: {s.lastError}{s.retryCount ? ` (nuovo tentativo ${s.retryCount}/2)` : ""}</p> : null}
              </div>
              <div className="flex gap-2">
                <form action={toggleScheduleAction}><input type="hidden" name="id" value={s.id} /><Button variant="outline" size="sm">{s.active ? <><Pause className="size-3.5" />Pausa</> : <><Play className="size-3.5" />Riattiva</>}</Button></form>
                <form action={deleteScheduleAction}><input type="hidden" name="id" value={s.id} /><Button variant="ghost" size="sm" className="text-negative"><Trash2 className="size-3.5" />Elimina</Button></form>
              </div>
            </div>
            <details className="mt-4 border-t border-line-soft pt-3"><summary className="cursor-pointer text-sm font-semibold text-royal">Modifica</summary>
              <div className="mt-3"><ScheduleForm clientId={id} submit="Salva" initial={{ id: s.id, name: s.name, frequency: s.frequency, weekday: s.weekday ?? 1, dayOfMonth: s.dayOfMonth ?? 1, everyNDays: s.everyNDays ?? 7, timeOfDay: s.timeOfDay, periodKind: s.periodKind, recipients: s.recipients.join(", "), ccCoach: s.ccCoach, generateAnalysis: s.generateAnalysis, active: s.active }} /></div>
            </details>
          </Card>
        ))}
        <Card className="p-5">
          <h2 className="font-display text-2xl text-navy mb-3">Nuova schedulazione</h2>
          <ScheduleForm clientId={id} submit="Crea schedulazione" initial={{ name: "Report settimanale", frequency: "weekly", weekday: 1, dayOfMonth: 1, everyNDays: 7, timeOfDay: "09:00", periodKind: "previous_week", recipients: "", ccCoach: true, generateAnalysis: true, active: true }} />
          <p className="mt-3 text-xs text-mist">Puoi creare più schedulazioni per lo stesso cliente (es. settimanale + mensile). Oggi è {formatDateLong(new Date().toISOString().slice(0, 10))}.</p>
        </Card>
      </div>
    </>
  );
}
