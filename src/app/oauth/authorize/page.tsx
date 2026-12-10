import Image from "next/image";
import { Check, Eye, ShieldCheck } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { approveClaudeAction, denyClaudeAction } from "@/app/actions/claude";
import { validateAuthRequest, type AuthRequestParams } from "@/lib/claude/oauth";
import { Button, Notice } from "@/components/ui";

export const metadata = { title: "Collega Claude" };
export const dynamic = "force-dynamic";

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireActor();
  const raw = await searchParams;
  const p = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as AuthRequestParams;
  const r = await validateAuthRequest(p);
  return (
    <main className="grid min-h-dvh place-items-center bg-gradient-to-br from-navy via-navy to-navy-deep p-4">
      <div className="surface w-full max-w-md p-7 sm:p-9">
        <Image src="/brand/logo-dark.png" alt="Abbigliamento Vincente" width={96} height={89} className="mb-5 h-auto w-16 rounded-lg bg-navy p-1.5" />
        <h1 className="text-4xl text-navy">Collega Claude</h1>
        {!r.ok ? (
          <div className="mt-5"><Notice tone="bad" title="Richiesta non valida">{r.message}</Notice></div>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate"><b>{r.clientName}</b> chiede di collegarsi al Performance Hub come <b>{actor.name}</b>.</p>
            <ul className="mt-5 space-y-3 text-sm text-ink">
              <li className="flex gap-3"><Eye className="mt-0.5 size-4 shrink-0 text-royal" /><span><b>Lettura.</b> Claude potrà consultare i KPI Meta Ads e Instagram dei <b>tuoi</b> clienti.</span></li>
              <li className="flex gap-3"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-royal" /><span><b>Una sola scrittura:</b> può salvare il testo dell&apos;analisi del report che gli chiedi. Non può modificare campagne, clienti, utenti o impostazioni e non vede la tua password. Puoi scollegarlo in qualsiasi momento da <b>Claude</b> in alto a destra.</span></li>
              <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-royal" /><span>L&apos;uso di Claude avviene con il tuo abbonamento, nella tua chat.</span></li>
            </ul>
            {(["approve", "deny"] as const).map((kind) => (
              <form key={kind} action={kind === "approve" ? approveClaudeAction : denyClaudeAction} className={kind === "approve" ? "mt-7" : "mt-2"}>
                {(["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state"] as const).map((k) => (p[k] ? <input key={k} type="hidden" name={k} value={p[k]} /> : null))}
                <Button type="submit" variant={kind === "approve" ? "primary" : "ghost"} size="lg" className="w-full">{kind === "approve" ? "Autorizza" : "Annulla"}</Button>
              </form>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
