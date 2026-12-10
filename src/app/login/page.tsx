import Image from "next/image";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
import { adminConfigured, ensureReady } from "@/lib/bootstrap";
import { LoginForm } from "./login-form";
import { safeNext } from "@/lib/claude/next-param";
import { Notice } from "@/components/ui";

export const metadata = { title: "Accedi" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await ensureReady().catch(() => undefined);
  const next = safeNext((await searchParams).next);
  if (await getActor().catch(() => null)) redirect(next ?? "/");
  const hasAdmin = await adminConfigured().catch(() => false);
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <section className="grain relative flex min-h-[300px] flex-col justify-between overflow-hidden bg-gradient-to-br from-navy via-navy to-navy-deep p-8 text-white sm:p-12 lg:min-h-dvh">
        <div aria-hidden className="absolute -right-24 -top-28 size-[460px] rounded-full bg-royal/60 blur-3xl" style={{ animation: "floaty 16s ease-in-out infinite" }} />
        <div aria-hidden className="absolute right-[12%] top-[38%] size-[240px] rounded-full bg-azure/25 blur-3xl" style={{ animation: "drift 20s ease-in-out infinite" }} />
        <div aria-hidden className="absolute -bottom-32 -left-24 size-[420px] rounded-full bg-gold/15 blur-3xl" style={{ animation: "floaty 22s ease-in-out infinite reverse" }} />
        <div aria-hidden className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "56px 56px", maskImage: "radial-gradient(circle at 70% 30%, #000, transparent 70%)" }} />
        <Image src="/brand/logo-dark.png" alt="Abbigliamento Vincente" width={120} height={111} priority className="relative z-10 h-auto w-24 sm:w-28" style={{ animation: "fade .8s both" }} />
        <div className="relative z-10 mt-10 max-w-xl lg:mt-0">
          <p className="eyebrow flex items-center gap-2 !text-gold" style={{ animation: "rise .7s .1s var(--ease-out) both" }}><span className="h-px w-8 bg-gold" />Performance Hub</p>
          <h1 className="mt-4 text-5xl leading-[0.92] sm:text-7xl">
            {["I numeri dei", "tuoi clienti,", "chiari e pronti."].map((l, i) => (
              <span key={l} className="block overflow-hidden pb-1"><span className={`block ${i === 2 ? "text-gold" : ""}`} style={{ animation: `rise .9s ${0.2 + i * 0.12}s var(--ease-out) both` }}>{l}</span></span>
            ))}
          </h1>
          <p className="mt-6 max-w-md text-base text-sky" style={{ animation: "rise .8s .65s var(--ease-out) both" }}>KPI Meta Ads e Instagram, analisi AI e report PDF brandizzati: tutto in un unico posto.</p>
        </div>
        <p className="relative z-10 mt-10 hidden items-center gap-3 font-display text-sm tracking-wide text-gold lg:flex" style={{ animation: "fade 1s 1s both" }}><span className="h-px w-10 bg-gold/60" />N.1 in Italia nel marketing per negozi di abbigliamento</p>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="surface w-full max-w-sm p-7 sm:p-9" style={{ animation: "rise .8s .3s var(--ease-out) both" }}>
          <h2 className="text-4xl text-navy">Accedi</h2>
          <p className="mt-1 mb-6 text-sm text-slate">Usa le credenziali fornite dall&apos;agenzia.</p>
          {!hasAdmin ? (
            <div className="mb-5"><Notice tone="warn" title="Primo avvio">Nessun amministratore presente. Configura <code>ADMIN_EMAIL</code> e <code>ADMIN_PASSWORD</code> tra le variabili d&apos;ambiente e riavvia: il primo admin verrà creato automaticamente.</Notice></div>
          ) : null}
          <LoginForm next={next} />
        </div>
      </section>
    </main>
  );
}
