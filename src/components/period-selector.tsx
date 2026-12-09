"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Select, Input, Button } from "@/components/ui";
import { PRESET_LABELS, type PeriodPreset } from "@/lib/dates";

export function PeriodSelector({ clientId, clients, preset, since, until, maxDate }: {
  clientId: string; clients: { id: string; name: string }[]; preset: PeriodPreset; since: string; until: string; maxDate: string;
}) {
  const router = useRouter();
  const [p, setP] = useState<PeriodPreset>(preset);
  const [da, setDa] = useState(since);
  const [a, setA] = useState(until);
  const go = (id: string, pr: PeriodPreset, d = da, b = a) => {
    const qs = new URLSearchParams({ periodo: pr });
    if (pr === "custom") { qs.set("da", d); qs.set("a", b); }
    router.push(`/clients/${id}?${qs}`);
  };
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line-soft bg-white p-3 sm:p-4">
      <label className="min-w-[180px] flex-1 space-y-1"><span className="eyebrow">Cliente</span>
        <Select value={clientId} onChange={(e) => go(e.target.value, p)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      </label>
      <label className="min-w-[180px] flex-1 space-y-1"><span className="eyebrow">Periodo</span>
        <Select value={p} onChange={(e) => { const v = e.target.value as PeriodPreset; setP(v); if (v !== "custom") go(clientId, v); }}>
          {(Object.keys(PRESET_LABELS) as PeriodPreset[]).map((k) => <option key={k} value={k}>{PRESET_LABELS[k]}</option>)}
        </Select>
      </label>
      {p === "custom" ? (
        <>
          <label className="space-y-1"><span className="eyebrow">Dal</span><Input type="date" value={da} max={maxDate} onChange={(e) => setDa(e.target.value)} /></label>
          <label className="space-y-1"><span className="eyebrow">Al</span><Input type="date" value={a} max={maxDate} min={da} onChange={(e) => setA(e.target.value)} /></label>
          <Button onClick={() => go(clientId, "custom", da, a)}>Applica</Button>
        </>
      ) : null}
    </div>
  );
}
