"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLink({ href, label, icon, exact, variant }: { href: string; label: string; icon: React.ReactNode; exact?: boolean; variant: "side" | "bottom" }) {
  const path = usePathname();
  const active = exact ? path === href || path.startsWith("/clients") : path.startsWith(href);
  if (variant === "bottom") {
    return (
      <Link href={href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold", active ? "text-navy" : "text-mist")}>
        <span className={cn("rounded-full px-4 py-1 transition", active && "bg-gold/30")}>{icon}</span>{label}
      </Link>
    );
  }
  return (
    <Link href={href} className={cn("group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-300 ease-[var(--ease-out)]", active ? "bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]" : "text-sky/90 hover:translate-x-0.5 hover:bg-white/5 hover:text-white")}>
      <span aria-hidden className={cn("absolute -left-5 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold transition-all duration-300", active ? "opacity-100" : "scale-y-0 opacity-0")} />
      <span className={cn("grid size-8 place-items-center rounded-[10px] bg-cream-soft shadow-[0_2px_8px_-2px_rgba(0,0,0,.35)] transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3", active ? "ring-2 ring-gold" : "opacity-90")}>{icon}</span>{label}
    </Link>
  );
}
