import Image from "next/image";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
import { adminConfigured, ensureReady } from "@/lib/bootstrap";
import { LoginForm } from "./login-form";
import { Notice } from "@/components/ui";

export const metadata = { title: "Accedi" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  await ensureReady().catch(() => undefined);
  if (await getActor().catch(() => null)) redirect("/");
  const hasAdmin = await adminConfigured().catch(() => false);
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative overflow-hidden bg-navy text-white p-8 sm:p-12 flex flex-col justify-between min-h-[260px] lg:min-h-dvh">
        <div aria-hidden className="absolute -right-24 -top-24 size-[420px] rounded-full bg-royal/40" />
        <div aria-hidden className="absolute -right-4 top-10 size-[220px] rounded-full bg-azure/15" />
        <div aria-hidden className="absolute -left-20 -bottom-24 size-[340px] rounded-full bg-navy-deep" />
        <Image src="/brand/logo-dark.png" alt="Abbigliamento Vincente" width={120} height={111} priority className="relative z-10 w-24 sm:w-28 h-auto" />
        <div className="relative z-10 mt-10 lg:mt-0 max-w-xl">
          <p className="eyebrow !text-gold">Performance Hub</p>
          <h1 className="mt-3 text-5xl sm:text-6xl leading-[0.95] tracking-wide">I numeri dei tuoi clienti, chiari e pronti da inviare.</h1>
          <p className="mt-5 text-sky text-base max-w-md">KPI Meta Ads e Instagram, analisi AI e report PDF brandizzati: tutto in un unico posto.</p>
        </div>
        <p className="relative z-10 hidden lg:block text-sm text-gold font-display tracking-wide mt-10">N.1 in Italia nel marketing per negozi di abbigliamento</p>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <h2 className="text-3xl text-navy">Accedi</h2>
          <p className="mt-1 mb-6 text-sm text-slate">Usa le credenziali fornite dall&apos;agenzia.</p>
          {!hasAdmin ? (
            <div className="mb-5"><Notice tone="warn" title="Primo avvio">Nessun amministratore presente. Configura <code>ADMIN_EMAIL</code> e <code>ADMIN_PASSWORD</code> tra le variabili d&apos;ambiente e riavvia: il primo admin verrà creato automaticamente.</Notice></div>
          ) : null}
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
