import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

/**
 * Spazio predisposto: l'autoconfigurazione delle campagne Meta con Claude arriverà in un secondo momento.
 * Funzionerà solo con il Claude del coach collegato (connettore) e richiederà un token Meta con permesso di scrittura.
 */
export function CampaignAutopilot({ connected }: { connected: boolean }) {
  return (
    <Card className="relative overflow-hidden p-5 sm:p-6">
      <span aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-royal/10 blur-2xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-gold"><Sparkles className="size-5" /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl text-navy">Autoconfigura campagne con Claude</h2><Badge tone="gold">Prossimamente</Badge></div>
            <p className="mt-1 max-w-xl text-sm text-slate">Claude imposterà le campagne Meta di questo cliente a partire da obiettivi e budget. Funziona solo con il tuo Claude collegato.</p>
            <p className="mt-2 text-xs text-mist">
              {connected ? "Il tuo Claude è collegato: sarai pronto appena attiviamo la funzione." : <>Il tuo Claude non è collegato. <Link href="/claude" className="font-semibold text-royal underline-offset-2 hover:underline">Collegalo ora</Link>.</>}
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" disabled title="In arrivo">Configura con Claude</Button>
      </div>
    </Card>
  );
}
