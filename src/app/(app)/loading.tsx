import { Skeleton } from "@/components/motion/skeleton";
import { OrbScreen } from "@/components/orb-screen";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy aria-label="Caricamento">
      <OrbScreen title="Un attimo, carico i dati" hint="La prima apertura di un cliente può richiedere un po' di tempo: sto interrogando Meta Ads e Instagram." />
      <div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-4 w-48" /></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52 !rounded-2xl" />)}</div>
    </div>
  );
}
