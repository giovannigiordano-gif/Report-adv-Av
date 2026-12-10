import Image from "next/image";
import { headers } from "next/headers";
import { Lock } from "lucide-react";
import { guidaLogoutAction } from "@/app/actions/guida";
import { guidaConfigured, hasGuidaAccess, teamCredentials } from "@/lib/guida/access";
import { GUIDA_UPDATED, NOVITA, sections } from "@/lib/guida/content";
import { originFromHeaders } from "@/lib/claude/oauth";
import { Badge, Card } from "@/components/ui";
import { GuidaForm } from "./guida-form";

export const metadata = { title: "Guida all'uso", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function GuidaPage() {
  if (!(await hasGuidaAccess())) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <div className="surface w-full max-w-sm p-7 sm:p-9">
          <Image src="/brand/logo-light.png" alt="Abbigliamento Vincente" width={96} height={89} className="mb-5 h-auto w-16" />
          <h1 className="flex items-center gap-2 text-4xl text-navy"><Lock className="size-6 text-gold" />Guida</h1>
          <p className="mb-6 mt-1 text-sm text-slate">Inserisci la password per aprire le istruzioni d&apos;uso del Performance Hub.</p>
          {guidaConfigured() ? <GuidaForm /> : <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">La guida non è ancora attiva.</p>}
        </div>
      </main>
    );
  }
  const appUrl = originFromHeaders(await headers());
  const secs = sections(appUrl);
  const team = teamCredentials();
  return (
    <main className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
      <header className="flex items-start justify-between gap-4">
        <div>
          <Image src="/brand/logo-light.png" alt="Abbigliamento Vincente" width={96} height={89} className="mb-5 h-auto w-16" priority />
          <p className="eyebrow !text-royal">Performance Hub</p>
          <h1 className="mt-1 text-5xl text-navy sm:text-6xl">Guida all&apos;uso</h1>
          <p className="mt-2 text-sm text-slate">Aggiornata il {GUIDA_UPDATED}. Questa pagina si aggiorna insieme alla piattaforma.</p>
        </div>
        <form action={guidaLogoutAction}><button className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-slate transition hover:border-navy/40 hover:text-navy">Esci</button></form>
      </header>

      <nav aria-label="Indice" className="mt-8 flex flex-wrap gap-2">
        {[...secs.map((s) => [s.id, s.title] as const), ["novita", "Novità"], ["credenziali", "Credenziali"]].map(([id, t]) => (
          <a key={id} href={`#${id}`} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-navy ring-1 ring-line transition hover:ring-navy/40">{t}</a>
        ))}
      </nav>

      <div className="mt-8 space-y-5">
        {secs.map((s) => (
          <Card key={s.id} className="scroll-mt-6 p-5 sm:p-6">
            <div id={s.id} className="flex flex-wrap items-center gap-2"><h2 className="text-3xl text-navy">{s.title}</h2>{s.adminOnly ? <Badge tone="gold">Solo amministratori</Badge> : null}</div>
            <div className="mt-2 text-[15px] leading-relaxed text-slate [&_b]:font-semibold [&_b]:text-ink">{s.body}</div>
          </Card>
        ))}

        <Card className="scroll-mt-6 p-5 sm:p-6">
          <h2 id="novita" className="text-3xl text-navy">Novità</h2>
          <ul className="mt-3 divide-y divide-line-soft">
            {NOVITA.map((n, i) => (
              <li key={i} className="flex gap-4 py-2.5 text-sm text-slate"><span className="w-20 shrink-0 font-semibold text-navy">{n.date}</span><span>{n.text}</span></li>
            ))}
          </ul>
        </Card>

        <Card className="scroll-mt-6 p-5 sm:p-6">
          <h2 id="credenziali" className="text-3xl text-navy">Credenziali dei Sales Coach</h2>
          <p className="mt-1 text-sm text-slate">Password iniziali: ognuno la cambia da «Il mio account». Gli accessi degli amministratori si comunicano a parte. Non condividere questa pagina fuori dal team.</p>
          {team.length === 0 ? <p className="mt-3 text-sm text-slate">Nessuna credenziale configurata.</p> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left"><tr>{["Nome", "Ruolo", "Utente (email)", "Password"].map((h) => <th key={h} className="eyebrow px-3 py-2 !text-[0.62rem]">{h}</th>)}</tr></thead>
                <tbody>
                  {team.map((u) => (
                    <tr key={u.email} className="border-t border-line-soft">
                      <td className="px-3 py-2 font-semibold text-navy">{u.name}</td>
                      <td className="px-3 py-2">{u.role === "admin" ? <Badge tone="navy">Amministratore</Badge> : <Badge>Sales Coach</Badge>}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate">{u.email}</td>
                      <td className="px-3 py-2 font-mono text-xs text-ink">{u.password}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
