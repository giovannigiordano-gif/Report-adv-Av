"use client";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";

/** Orb di "thinking-orbs" (MIT, Jakub Antalik): caricati in lazy, fuori dal bundle iniziale, e solo lato client. */
const loadOrb = () => import("thinking-orbs");
const ThinkingOrb = dynamic(() => loadOrb().then((m) => m.ThinkingOrb), { ssr: false });
// Scalda il modulo a pagina inattiva (non blocca il primo caricamento): quando parte un'attesa l'orb c'è già.
if (typeof window !== "undefined") (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500)))(() => void loadOrb());

export type OrbState = "working" | "searching" | "solving" | "listening" | "connecting" | "weaving" | "composing" | "breathing" | "shaping";
type Tone = "gold" | "sky" | "azure" | "royal" | "navy" | "white";
/** Colori del brand per i puntini: oro/azzurro su fondo navy, royal su fondo chiaro. */
const TONE: Record<Tone, string> = { gold: "#EEC12B", sky: "#66AEFA", azure: "#2FA2F8", royal: "#1D39BB", navy: "#013570", white: "#FFFFFF" };

/**
 * Orb decorativo: occupa SEMPRE il suo riquadro (size × size), quindi non sposta il layout quando compare.
 * Il significato sta nel testo accanto (OrbStatus): l'orb è `aria-hidden`.
 * Con prefers-reduced-motion la libreria disegna un solo fotogramma fermo.
 */
export function Orb({ state = "weaving", size = 20, tone = "royal", className, bold = false }: { state?: OrbState; size?: 20 | 32 | 64; tone?: Tone; className?: string; bold?: boolean }) {
  return (
    <span aria-hidden className={cn("inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <ThinkingOrb state={state} size={size} theme={tone === "royal" || tone === "navy" ? "light" : "dark"} color={TONE[tone]} dotSize={bold ? 1.45 : 1} aria-hidden />
    </span>
  );
}

/** Riga di stato: orb + parole (le parole sono l'informazione, l'orb è l'atmosfera). Compare dopo 300 ms per non lampeggiare. */
export function OrbStatus({ state = "weaving", tone = "royal", children, className, delayed = true }: { state?: OrbState; tone?: Tone; children: React.ReactNode; className?: string; delayed?: boolean }) {
  return (
    <p role="status" className={cn("inline-flex items-center gap-2.5 text-sm font-medium", delayed && "orb-delay", className)}>
      <Orb state={state} size={20} tone={tone} />
      <span>{children}</span>
    </p>
  );
}

/** Slot 20×20 dentro un pulsante: mostra l'icona a riposo e l'orb mentre l'azione è in corso (stesso riquadro: il pulsante non si sposta). */
export function BusyIcon({ busy, icon, state = "weaving", tone = "royal" }: { busy: boolean; icon: React.ReactNode; state?: OrbState; tone?: Tone }) {
  return <span className="inline-grid size-5 shrink-0 place-items-center">{busy ? <Orb state={state} size={20} tone={tone} /> : icon}</span>;
}
