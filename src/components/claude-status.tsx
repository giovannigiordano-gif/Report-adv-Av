import Link from "next/link";
import { Sparkles } from "lucide-react";
import { listConnections } from "@/lib/claude/oauth";
import { cn } from "@/lib/utils";

/** Icona in alto a destra: dice se il Claude del coach è collegato. Un clic apre la pagina «Claude». */
export async function ClaudeStatus({ userId, variant = "light" }: { userId: string; variant?: "light" | "dark" }) {
  const connected = (await listConnections(userId).catch(() => [])).length > 0;
  const label = connected ? "Claude collegato" : "Collega Claude";
  return (
    <Link
      href="/claude" title={connected ? "Il tuo Claude è collegato al Performance Hub" : "Il tuo Claude non è ancora collegato"} aria-label={label}
      className={cn("ring-focus inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition",
        variant === "dark" ? "border-white/20 text-white hover:bg-white/10" : "border-line bg-white text-navy hover:border-navy/40 hover:bg-cream-soft")}
    >
      <span className="relative grid place-items-center">
        <Sparkles className="size-4" />
        <span aria-hidden className={cn("absolute -right-1 -top-1 size-2 rounded-full ring-2", connected ? "bg-positive" : "bg-mist", variant === "dark" ? "ring-navy" : "ring-white")} />
      </span>
      <span className={connected ? "" : "hidden sm:inline"}>{label}</span>
    </Link>
  );
}
