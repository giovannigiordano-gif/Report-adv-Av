import Image from "next/image";
import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { NavLink } from "@/components/nav-link";
import { FxProvider } from "@/components/fx/fx-provider";
import { AmbientOrb } from "@/components/ambient-orb";
import { NavArt } from "@/components/nav-art";
import { ClaudeStatus } from "@/components/claude-status";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const items = [
    { href: "/", label: "Clienti", icon: <NavArt name="clienti" />, exact: true },
    { href: "/reports", label: "Report", icon: <NavArt name="report" /> },
    { href: "/schedules", label: "Invii", icon: <NavArt name="invii" /> },
    ...(actor.role === "admin" ? [
      { href: "/admin/team", label: "Team", icon: <NavArt name="coach" /> },
      { href: "/admin/settings", label: "Impost.", icon: <NavArt name="impostazioni" /> },
    ] : []),
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <FxProvider />
      <AmbientOrb />
      <aside className="grain relative hidden h-dvh flex-col overflow-hidden bg-gradient-to-b from-navy via-navy to-navy-deep p-5 text-white lg:sticky lg:top-0 lg:flex">
        <span aria-hidden className="pointer-events-none absolute -left-16 top-1/3 size-56 rounded-full bg-royal/40 blur-3xl" style={{ animation: "drift 16s ease-in-out infinite" }} />
        <Link href="/" className="relative block transition-transform duration-500 hover:scale-[1.03]"><Image src="/brand/logo-dark.png" alt="Abbigliamento Vincente" width={96} height={89} className="w-[84px] h-auto" priority /></Link>
        <p className="eyebrow relative !text-gold mt-6 flex items-center gap-2"><span className="h-px w-5 bg-gold/70" />Performance Hub</p>
        <nav className="relative mt-5 flex flex-col gap-1">
          {items.map((i) => <NavLink key={i.href} {...i} variant="side" />)}
        </nav>
        <div className="relative mt-auto border-t border-white/10 pt-5"><div className="mb-3 grid size-9 place-items-center rounded-full bg-gold font-display text-navy">{actor.name.split(" ").map((w) => w[0]).slice(0,2).join("").toUpperCase()}</div>
          <Link href="/account" title="Il mio account" className="block text-sm font-semibold truncate hover:text-gold">{actor.name}</Link>
          <p className="text-xs text-sky truncate">{actor.role === "admin" ? "Amministratore" : "Sales Coach"}</p>
          <form action={logoutAction}><button className="mt-3 inline-flex items-center gap-2 text-xs text-sky hover:text-white"><LogOut className="size-3.5" /> Esci</button></form>
        </div>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-navy/95 px-4 py-3 text-white backdrop-blur">
          <Link href="/" className="flex items-center gap-3"><Image src="/brand/mark-dark.png" alt="AV" width={40} height={28} className="h-7 w-auto" /><span className="font-display text-lg tracking-wide">Performance Hub</span></Link>
          <div className="flex items-center gap-1"><ClaudeStatus userId={actor.id} variant="dark" /><Link href="/account" aria-label="Il mio account" className="p-2 text-sky"><UserRound className="size-5" /></Link><form action={logoutAction}><button aria-label="Esci" className="p-2 text-sky"><LogOut className="size-5" /></button></form></div>
        </header>
        <div className="mx-auto hidden w-full max-w-6xl justify-end px-8 pt-5 lg:flex"><ClaudeStatus userId={actor.id} /></div>
        <main className="mx-auto w-full max-w-6xl px-4 sm:px-8 py-6 sm:py-10">{children}</main>
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 backdrop-blur-xl border-t border-line grid pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
          {items.map((i) => <NavLink key={i.href} {...i} variant="bottom" />)}
        </nav>
      </div>
    </div>
  );
}
