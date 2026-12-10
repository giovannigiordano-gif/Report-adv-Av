import Image from "next/image";
import { cn } from "@/lib/utils";

/** Icone di navigazione a tema abbigliamento (illustrazioni generate con nano-banana, ritagliate e rese trasparenti). */
const ART = { clienti: "clienti", report: "report", invii: "invii", coach: "coach", impostazioni: "impostazioni" } as const;
export function NavArt({ name, tile = false }: { name: keyof typeof ART; tile?: boolean }) {
  return (
    <span className={cn("grid shrink-0 place-items-center", tile ? "size-8 rounded-[10px] bg-cream-soft shadow-[0_2px_8px_-2px_rgba(0,0,0,.35)]" : "size-7")}>
      <Image src={`/art/nav-${ART[name]}.webp`} alt="" aria-hidden width={104} height={104} unoptimized className={tile ? "size-[22px]" : "size-7"} />
    </span>
  );
}
