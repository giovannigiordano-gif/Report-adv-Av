import Image from "next/image";

/**
 * Icone di navigazione a tema abbigliamento (illustrazioni generate con nano-banana, ritagliate e rese trasparenti).
 * Barra laterale (lg+, fondo navy): variante con il contorno schiarito; barra in basso (mobile, fondo chiaro): originale.
 */
export type NavArtName = "clienti" | "report" | "invii" | "coach" | "impostazioni";
export function NavArt({ name }: { name: NavArtName }) {
  const common = { alt: "", "aria-hidden": true, width: 104, height: 104, unoptimized: true } as const;
  return (
    <span className="grid size-8 shrink-0 place-items-center">
      <Image {...common} src={`/art/nav-${name}-dark.webp`} className="hidden size-8 lg:block" />
      <Image {...common} src={`/art/nav-${name}.webp`} className="size-7 lg:hidden" />
    </span>
  );
}
