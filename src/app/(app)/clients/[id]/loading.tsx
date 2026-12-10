import { Skeleton } from "@/components/motion/skeleton";
import { OrbScreen } from "@/components/orb-screen";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy aria-label="Caricamento dati">
      <OrbScreen title="Un attimo, carico i dati" hint="La prima apertura di un cliente può richiedere un po' di tempo: sto interrogando Meta Ads e Instagram." />
      <Skeleton className="h-44 !rounded-3xl" />
      <Skeleton className="h-16 !rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28 !rounded-2xl" />)}</div>
      <Skeleton className="h-72 !rounded-2xl" />
    </div>
  );
}
