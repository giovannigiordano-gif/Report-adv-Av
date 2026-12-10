"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Navigazione a sezioni sticky con scroll-spy. */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id);
    }, { rootMargin: "-20% 0px -65% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="Sezioni" className="sticky top-[3.75rem] z-20 -mx-4 overflow-x-auto bg-gradient-to-b from-cream via-cream/95 to-transparent px-4 pb-3 pt-2 lg:top-0 sm:-mx-8 sm:px-8 [scrollbar-width:none]">
      <ul className="flex w-max gap-1.5 rounded-full border border-line-soft bg-white/80 p-1 shadow-[0_6px_20px_-12px_rgba(1,53,112,.35)] backdrop-blur">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} className={cn("block rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-300", active === i.id ? "bg-navy text-white shadow-sm" : "text-slate hover:bg-cream hover:text-navy")}>{i.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
