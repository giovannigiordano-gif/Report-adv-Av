import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, FileText, CalendarClock, Users, Settings, LogOut } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { NavLink } from "@/components/nav-link";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const items = [
    { href: "/", label: "Clienti", icon: <LayoutGrid className="size-5" />, exact: true },
    { href: "/reports", label: "Report", icon: <FileText className="size-5" /> },
    { href: "/schedules", label: "Invii", icon: <CalendarClock className="size-5" /> },
    ...(actor.role === "admin" ? [
      { href: "/admin/coaches", label: "Coach", icon: <Users className="size-5" /> },
      { href: "/admin/settings", label: "Impost.", icon: <Settings className="size-5" /> },
    ] : []),
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:flex flex-col bg-navy text-white sticky top-0 h-dvh p-5">
        <Link href="/" className="block"><Image src="/brand/logo-dark.png" alt="Abbigliamento Vincente" width={96} height={89} className="w-[84px] h-auto" priority /></Link>
        <p className="eyebrow !text-gold mt-5">Performance Hub</p>
        <nav className="mt-4 flex flex-col gap-1">
          {items.map((i) => <NavLink key={i.href} {...i} variant="side" />)}
        </nav>
        <div className="mt-auto pt-6 border-t border-royal/60">
          <p className="text-sm font-semibold truncate">{actor.name}</p>
          <p className="text-xs text-sky truncate">{actor.role === "admin" ? "Amministratore" : "Sales Coach"}</p>
          <form action={logoutAction}><button className="mt-3 inline-flex items-center gap-2 text-xs text-sky hover:text-white"><LogOut className="size-3.5" /> Esci</button></form>
        </div>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="lg:hidden sticky top-0 z-30 bg-navy text-white flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-3"><Image src="/brand/mark-dark.png" alt="AV" width={40} height={28} className="h-7 w-auto" /><span className="font-display text-lg tracking-wide">Performance Hub</span></Link>
          <form action={logoutAction}><button aria-label="Esci" className="p-2 text-sky"><LogOut className="size-5" /></button></form>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 sm:px-8 py-6 sm:py-10">{children}</main>
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line grid" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
          {items.map((i) => <NavLink key={i.href} {...i} variant="bottom" />)}
        </nav>
      </div>
    </div>
  );
}
