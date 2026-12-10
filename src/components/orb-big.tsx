"use client";
import { useEffect, useRef } from "react";
import type { Orb, OrbState } from "@/lib/vendor/thinking-orbs/thinking-orbs";

/** Orb grande e nitido (il disegno 64 scalato a `box` px, ridisegnato alla risoluzione dello schermo), senza sfondo. */
export function BigOrb({ state = "weaving", box = 240, ink = "#2FA2F8", className }: { state?: OrbState; box?: number; ink?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let orb: Orb | null | undefined, gone = false;
    import("@/lib/vendor/thinking-orbs/thinking-orbs").then((m) => { if (!gone && ref.current) orb = m.mountOrb(ref.current, { state, size: 64, box, ink, label: false }); });
    return () => { gone = true; orb?.destroy(); };
  }, [state, box, ink]);
  return <span ref={ref} aria-hidden className={className} style={{ display: "block", width: box, height: box }} />;
}
