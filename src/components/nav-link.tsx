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
    <Link href={href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition", active ? "bg-royal text-white" : "text-sky hover:bg-royal/40 hover:text-white")}>
      {icon}{label}
    </Link>
  );
}
