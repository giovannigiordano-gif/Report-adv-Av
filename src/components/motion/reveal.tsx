"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Compare con fade + slide quando entra nel viewport (una sola volta). `delay` in ms per lo stagger. */
export function Reveal({ children, delay = 0, className, as: Tag = "div" }: { children: React.ReactNode; delay?: number; className?: string; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setOn(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const style = { "--d": `${delay}ms` } as React.CSSProperties;
  return <Tag ref={ref as never} style={style} className={cn("reveal", on && "in", className)}>{children}</Tag>;
}
