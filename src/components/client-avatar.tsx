import { cn } from "@/lib/utils";
/* eslint-disable @next/next/no-img-element */
export function ClientAvatar({ name, logo, className }: { name: string; logo?: string | null; className?: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return logo ? (
    <img src={logo} alt={name} className={cn("size-12 shrink-0 rounded-xl border border-line-soft bg-white object-contain p-1", className)} />
  ) : (
    <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl bg-navy font-display text-lg text-gold", className)}>{initials}</div>
  );
}
