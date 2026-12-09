import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatDeltaPct } from "@/lib/format";
import type { Delta } from "@/lib/kpi/types";
import { cn } from "@/lib/utils";

/** Variazione % colorata per SIGNIFICATO: verde = favorevole, rosso = sfavorevole, grigio = neutra. */
export function DeltaBadge({ delta, label = "vs periodo prec.", className }: { delta: Delta | null | undefined; label?: string; className?: string }) {
  if (!delta) return <span className={cn("text-[11px] text-mist", className)}>Confronto non disponibile</span>;
  const tone = delta.sentiment === "good" ? "text-positive bg-positive-soft" : delta.sentiment === "bad" ? "text-negative bg-negative-soft" : "text-slate bg-neutral-soft";
  const Icon = delta.direction === "up" ? ArrowUpRight : delta.direction === "down" ? ArrowDownRight : Minus;
  const txt = delta.pct == null ? "nuovo" : delta.direction === "flat" ? "stabile" : formatDeltaPct(delta.pct);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px]", className)}>
      <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold tabular", tone)}><Icon className="size-3" />{txt}</span>
      <span className="text-mist">{label}</span>
    </span>
  );
}
