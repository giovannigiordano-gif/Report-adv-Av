"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BigOrb } from "@/components/orb-big";

/**
 * Attesa a tutta pagina: un orb azzurro, animato, al centro dell'area contenuti.
 * Quando i dati arrivano la pagina vera monta <OrbLeave/>, che rifà lo stesso orb nello stesso punto
 * e lo fa rimpicciolire e sparire: così l'uscita è continua anche se il loading.tsx viene smontato di colpo.
 */
let loaderShownAt = 0;       // quando è comparso (per sapere se l'utente l'ha davvero visto)
let loaderText: { title: string; hint?: string } = { title: "" };
const VISIBLE_AFTER = 450;   // 300 ms di ritardo + dissolvenza in entrata

const place = "pointer-events-none fixed inset-0 z-20 grid place-items-center px-6 lg:left-[240px]";

/** L'orb sta SEMPRE al centro esatto, grande e senza sfondo; il testo è fuori flusso sotto di lui, così loader e uscita coincidono. */
const BOX = 260;
function Group({ title, hint, leaving, onDone }: { title: string; hint?: string; leaving?: boolean; onDone?: () => void }) {
  return (
    <div className="relative" style={{ width: BOX, height: BOX }}>
      <span
        onAnimationEnd={leaving ? (e) => { if (e.animationName === "orb-leave") onDone?.(); } : undefined}
        className={`block ${leaving ? "orb-leave" : ""}`}
      >
        <BigOrb state="weaving" box={BOX} />
      </span>
      <div className={`absolute left-1/2 top-full -mt-2 w-[min(22rem,calc(100vw-3rem))] -translate-x-1/2 text-center ${leaving ? "orb-leave-text" : ""}`}>
        <p className="font-display text-2xl leading-tight text-navy sm:text-3xl">{title}</p>
        {hint ? <p className="mt-1.5 text-sm text-slate">{hint}</p> : null}
      </div>
    </div>
  );
}

function usePortalTarget() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.body), []);
  return el;
}

export function OrbScreen({ title, hint }: { title: string; hint?: string }) {
  const body = usePortalTarget();
  useEffect(() => { loaderShownAt = performance.now(); loaderText = { title, hint }; }, [title, hint]);
  if (!body) return null;
  return createPortal(
    <div role="status" className={`${place} orb-delay bg-cream/85`}>
      <Group title={title} hint={hint} />
    </div>,
    body,
  );
}

/** Da mettere in cima alla pagina vera: se il loader era visibile, l'orb si rimpicciolisce e se ne va. */
export function OrbLeave() {
  const [on, setOn] = useState(false);
  useLayoutEffect(() => {
    const seen = loaderShownAt > 0 && performance.now() - loaderShownAt > VISIBLE_AFTER;
    loaderShownAt = 0;
    if (seen && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setOn(true);
  }, []);
  if (!on) return null;
  return createPortal(
    <div aria-hidden className={place}>
      <Group title={loaderText.title} hint={loaderText.hint} leaving onDone={() => setOn(false)} />
    </div>,
    document.body,
  );
}
