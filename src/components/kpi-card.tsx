import { AnimatedValue } from "@/components/motion/animated-value";
import { Reveal } from "@/components/motion/reveal";
import { DeltaBadge } from "@/components/delta";
import { Sparkline } from "@/components/motion/sparkline";
import type { Delta } from "@/lib/kpi/types";
import { cn } from "@/lib/utils";

/** Scheda KPI: numeri Nudge che salgono, variazione per significato, sparkline opzionale. */
export function Kpi({ label, value, delta, hint, accent, spark, delay = 0 }: { label: string; value: string; delta?: Delta | null; hint?: string; accent?: boolean; spark?: (number | null)[]; delay?: number }) {
  return (
    <Reveal delay={delay} className="h-full">
      <div data-fx data-tilt className={cn("fx tilt lift group relative h-full overflow-hidden rounded-2xl border p-4 sm:p-5", accent ? "border-navy bg-gradient-to-br from-royal via-navy to-navy-deep text-white shadow-[0_20px_40px_-18px_rgba(1,53,112,.8)]" : "surface")}>
        {accent ? <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-gold/25 blur-2xl transition-transform duration-700 group-hover:scale-125" /> : <span aria-hidden className="absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
        <p className={cn("eyebrow relative", accent && "!text-sky")}>{label}</p>
        <p className={cn("relative mt-2.5 font-display text-[2.1rem] leading-none", accent ? "text-white" : "text-navy")}><AnimatedValue value={value} /></p>
        {delta !== undefined ? <div className={cn("relative mt-3", accent && "[&_span:last-child]:!text-sky")}><DeltaBadge delta={delta} /></div> : null}
        {hint ? <p className={cn("relative mt-1.5 text-[11.5px] leading-snug", accent ? "text-sky" : "text-mist")}>{hint}</p> : null}
        {spark && spark.length > 1 ? <Sparkline values={spark} color={accent ? "#66AEFA" : "#1D39BB"} width={140} height={30} className="absolute bottom-3 right-3 opacity-70" /> : null}
      </div>
    </Reveal>
  );
}
