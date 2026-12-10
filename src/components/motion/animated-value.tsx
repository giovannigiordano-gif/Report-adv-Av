"use client";
import { useEffect, useRef, useState } from "react";

const NUM = /\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:,\d+)?/;
const group = (n: string) => n.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Anima un valore già formattato in italiano ("€ 1.234,50", "4,46%", "3,03x"): il numero sale da 0 mantenendo prefisso, suffisso e decimali. */
export function AnimatedValue({ value, duration = 1100 }: { value: string; duration?: number }) {
  const m = NUM.exec(value);
  const [text, setText] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!m) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [prefix, suffix] = [value.slice(0, m.index), value.slice(m.index + m[0].length)];
    const dec = m[0].includes(",") ? m[0].split(",")[1]!.length : 0;
    const target = parseFloat(m[0].replace(/\./g, "").replace(",", "."));
    const render = (v: number) => { const [i, d] = v.toFixed(dec).split("."); return `${prefix}${group(i!)}${dec ? "," + d : ""}${suffix}`; };
    if (reduce || !isFinite(target) || target === 0) { setText(value); return; }
    setText(render(0));
    let raf = 0, start = 0, started = false;
    const tick = (t: number) => {
      if (!start) start = t;
      const p = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - p, 4);
      setText(p >= 1 ? value : render(target * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    const go = () => { if (started) return; started = true; raf = requestAnimationFrame(tick); };
    const el = ref.current;
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { go(); io.disconnect(); } }, { threshold: 0.3 });
    if (el) io.observe(el); else go();
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className="tabular">{text}</span>;
}
