"use client";
import { useState } from "react";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { ActionForm } from "@/components/form-bits";
import { saveScheduleAction } from "@/app/actions/schedules";
import { PERIOD_KIND_LABELS } from "@/lib/schedule-labels";

const DAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
export type ScheduleInitial = { id?: string; name: string; frequency: "weekly" | "monthly" | "every_n_days"; weekday: number; dayOfMonth: number; everyNDays: number; timeOfDay: string; periodKind: keyof typeof PERIOD_KIND_LABELS; recipients: string; ccCoach: boolean; generateAnalysis: boolean; active: boolean };

export function ScheduleForm({ clientId, initial, submit }: { clientId: string; initial: ScheduleInitial; submit: string }) {
  const [freq, setFreq] = useState(initial.frequency);
  return (
    <ActionForm action={saveScheduleAction} submit={submit} resetOnOk={!initial.id}>
      <input type="hidden" name="clientId" value={clientId} />
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome"><Input name="name" defaultValue={initial.name} placeholder="Es. Report del lunedì" /></Field>
        <Field label="Frequenza"><Select name="frequency" value={freq} onChange={(e) => setFreq(e.target.value as typeof freq)}>
          <option value="weekly">Settimanale</option><option value="monthly">Mensile</option><option value="every_n_days">Ogni N giorni</option></Select></Field>
        {freq === "weekly" ? <Field label="Giorno della settimana"><Select name="weekday" defaultValue={initial.weekday}>{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</Select></Field> : null}
        {freq === "monthly" ? <Field label="Giorno del mese" hint="Se il mese è più corto, si usa l'ultimo giorno."><Input name="dayOfMonth" type="number" min={1} max={31} defaultValue={initial.dayOfMonth} /></Field> : null}
        {freq === "every_n_days" ? <Field label="Ogni quanti giorni" hint="Il conteggio parte da oggi."><Input name="everyNDays" type="number" min={1} max={365} defaultValue={initial.everyNDays} /></Field> : null}
        <Field label="Orario (ora di Roma)"><Input name="timeOfDay" type="time" defaultValue={initial.timeOfDay} required /></Field>
        <Field label="Periodo coperto dal report"><Select name="periodKind" defaultValue={initial.periodKind}>{Object.entries(PERIOD_KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Destinatari" hint="Vuoto = destinatari del cliente" className="sm:col-span-2 lg:col-span-1"><Textarea name="recipients" rows={2} defaultValue={initial.recipients} placeholder="cliente@esempio.it" /></Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate">
        <label className="flex items-center gap-2"><input type="checkbox" name="ccCoach" defaultChecked={initial.ccCoach} className="size-4 accent-[#013570]" />Metti in copia il coach</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="generateAnalysis" defaultChecked={initial.generateAnalysis} className="size-4 accent-[#013570]" />Genera analisi AI se mancante</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={initial.active} className="size-4 accent-[#013570]" />Attiva</label>
      </div>
    </ActionForm>
  );
}
