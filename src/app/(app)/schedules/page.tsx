import Link from "next/link";
import { requireActor } from "@/lib/auth";
import { listSchedules } from "@/lib/dal";
import { Badge, Card, PageHeader } from "@/components/ui";
import { describeSchedule, PERIOD_KIND_LABELS, fmtDateTime } from "@/lib/schedule-labels";

export const metadata = { title: "Invii automatici" };

export default async function AllSchedules() {
  const actor = await requireActor();
  const list = await listSchedules(actor);
  return (
    <>
      <PageHeader title="Invii automatici" subtitle="Tutte le schedulazioni dei tuoi clienti. Per crearne una apri il cliente → “Invii automatici”." />
      {list.length === 0 ? <Card className="p-8 text-center text-sm text-slate">Nessuna schedulazione attiva.</Card> : (
        <div className="grid gap-3">
          {list.map((s) => (
            <Link key={s.id} href={`/clients/${s.clientId}/schedules`}>
              <Card className="p-4 transition hover:border-sky hover:shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="font-bold text-navy">{s.clientName} <span className="font-normal text-slate">· {s.name}</span></p><p className="text-xs text-slate">{describeSchedule(s)} · {PERIOD_KIND_LABELS[s.periodKind]}</p></div>
                  <div className="text-right text-xs text-mist"><div>{s.active ? <Badge tone="good">Attiva</Badge> : <Badge>In pausa</Badge>} {s.lastStatus === "failed" ? <Badge tone="bad">Errore</Badge> : null}</div><div className="mt-1">Prossimo: {s.active ? fmtDateTime(s.nextRunAt) : "—"}</div></div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
