"use client";
import { useEffect } from "react";

/**
 * Un solo listener per tutta l'app (event delegation), zero stato React:
 *  · [data-fx]     → luce che segue il cursore (--mx/--my) e bordo luminoso
 *  · [data-tilt]   → inclinazione 3D della card (--rx/--ry)
 *  · [data-magnet] → leggera attrazione magnetica del pulsante (--tx/--ty)
 * Attivo solo con mouse/trackpad (pointer: fine) e senza prefers-reduced-motion.
 */
export function FxProvider() {
  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!mq.matches) return;
    let raf = 0, ev: PointerEvent | null = null, active: HTMLElement | null = null, magnet: HTMLElement | null = null;
    const reset = (el: HTMLElement | null, ...vars: string[]) => el && vars.forEach((v) => el.style.removeProperty(v));
    const frame = () => {
      raf = 0;
      if (!ev) return;
      const t = ev.target instanceof Element ? ev.target : null;
      const fx = t?.closest<HTMLElement>("[data-fx]") ?? null;
      if (active && active !== fx) { reset(active, "--rx", "--ry"); }
      active = fx;
      if (fx) {
        const r = fx.getBoundingClientRect();
        const x = ev.clientX - r.left, y = ev.clientY - r.top;
        fx.style.setProperty("--mx", `${x}px`);
        fx.style.setProperty("--my", `${y}px`);
        if (fx.hasAttribute("data-tilt")) {
          fx.style.setProperty("--ry", `${((x / r.width) - 0.5) * 7}deg`);
          fx.style.setProperty("--rx", `${(0.5 - (y / r.height)) * 7}deg`);
        }
      }
      const m = t?.closest<HTMLElement>("[data-magnet]") ?? null;
      if (magnet && magnet !== m) reset(magnet, "--tx", "--ty");
      magnet = m;
      if (m) {
        const r = m.getBoundingClientRect();
        m.style.setProperty("--tx", `${(((ev.clientX - r.left) / r.width) - 0.5) * 6}px`);
        m.style.setProperty("--ty", `${(((ev.clientY - r.top) / r.height) - 0.5) * 5}px`);
      }
    };
    const move = (e: PointerEvent) => { ev = e; if (!raf) raf = requestAnimationFrame(frame); };
    const leave = () => { reset(active, "--rx", "--ry"); reset(magnet, "--tx", "--ty"); active = magnet = null; };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => { document.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return null;
}
