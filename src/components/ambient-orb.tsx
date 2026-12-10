"use client";
import { useEffect, useRef } from "react";
import type { Orb } from "@/lib/vendor/thinking-orbs/thinking-orbs";

/**
 * Orb d'ambiente: sempre viva, ancorata al bordo destro e visibile solo a metà, dietro i contenuti.
 * Reagisce al mouse: si sposta verso il cursore, si ingrandisce e accelera quando gli si avvicina, poi torna calma.
 * Sotto lg non c'è; con prefers-reduced-motion resta un fotogramma fermo.
 */
const RENDER = 760;            // risoluzione di disegno (leggera)
const SHOW = 1300;             // dimensione a schermo: l'orb è ingrandita in CSS, tanto è morbida e sullo sfondo
export function AmbientOrb() {
  const host = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current, sl = slot.current; if (!el || !sl) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let orb: Orb | null | undefined, gone = false, raf = 0;
    import("@/lib/vendor/thinking-orbs/thinking-orbs").then((m) => {
      if (gone) return;
      orb = m.mountOrb(sl, { state: "searching", size: 64, box: RENDER, ink: "#2FA2F8", speed: 0.4, label: false });
      el.style.opacity = "1";
    });
    if (reduce) return () => { gone = true; orb?.destroy(); };
    const cur = { x: 0, y: 0, s: 1, sp: 0.4 }, tgt = { x: 0, y: 0, s: 1, sp: 0.4 };
    let lastSp = 0.4;
    const move = (e: PointerEvent) => {
      const c = { x: window.innerWidth, y: window.innerHeight / 2 };            // centro dell'orb: sul bordo destro
      const dx = e.clientX - c.x, dy = e.clientY - c.y, d = Math.hypot(dx, dy);
      const near = Math.max(0, 1 - d / 900);                                    // 0 lontano · 1 addosso
      tgt.x = (dx / (d || 1)) * near * 14; tgt.y = (dy / (d || 1)) * near * 14;
      tgt.s = 1 + near * 0.02; tgt.sp = 0.4 + near * 0.3;
    };
    const calm = () => { tgt.x = tgt.y = 0; tgt.s = 1; tgt.sp = 0.4; };
    const loop = () => {
      cur.x += (tgt.x - cur.x) * 0.012; cur.y += (tgt.y - cur.y) * 0.012; cur.s += (tgt.s - cur.s) * 0.012; cur.sp += (tgt.sp - cur.sp) * 0.01;
      el.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0) scale(${cur.s.toFixed(3)})`;
      if (orb && Math.abs(cur.sp - lastSp) > 0.04) { lastSp = cur.sp; orb.update({ speed: cur.sp }); }
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", calm);
    raf = requestAnimationFrame(loop);
    return () => { gone = true; cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", calm); orb?.destroy(); };
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-y-0 right-0 z-0 hidden w-0 items-center lg:flex">
      <div ref={host} className="absolute opacity-0 transition-opacity duration-[2000ms]" style={{ width: SHOW, height: SHOW, right: -SHOW / 2, top: "50%", marginTop: -SHOW / 2 }}>
        <div ref={slot} className="absolute left-1/2 top-1/2 opacity-30" style={{ width: RENDER, height: RENDER, marginLeft: -RENDER / 2, marginTop: -RENDER / 2, transform: `scale(${SHOW / RENDER})` }} />
      </div>
    </div>
  );
}
