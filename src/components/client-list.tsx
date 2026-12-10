"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, EyeOff, Search, Undo2, X } from "lucide-react";
import { setClientActiveAction } from "@/app/actions/admin";
import { ClientAvatar } from "@/components/client-avatar";
import { buttonClass, Card } from "@/components/ui";

export type ClientRow = { id: string; name: string; logo: string | null; coach: string | null; ig: string | null };

/** Pulsante Escludi (cliente attivo) / Ripristina (cliente escluso): form su server action, funziona anche senza JS. */
export function ExcludeForm({ id, active, label }: { id: string; active: boolean; label: string }) {
  return (
    <form action={setClientActiveAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={String(!active)} /> {/* stato di destinazione: attivo → esclude, escluso → ripristina */}
      <button type="submit" className={buttonClass(active ? "ghost" : "outline", "sm", active ? "text-mist hover:text-negative" : "")}>
        {active ? <EyeOff className="size-3.5" /> : <Undo2 className="size-3.5" />}{label}
      </button>
    </form>
  );
}

/** Senza maiuscole e senza accenti: «cafè» trova «Cafe». */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ClientList({ rows, isAdmin }: { rows: ClientRow[]; isAdmin: boolean }) {
  const [q, setQ] = useState("");
  const index = useMemo(() => rows.map((r) => ({ r, hay: norm([r.name, r.coach, r.ig].filter(Boolean).join(" ")) })), [rows]);
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const shown = terms.length ? index.filter((x) => terms.every((t) => x.hay.includes(t))).map((x) => x.r) : rows;

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mist" />
        <input
          type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per cliente, coach o Instagram…" aria-label="Cerca clienti"
          className="h-11 w-full rounded-xl border border-line bg-white pl-10 pr-10 text-sm text-ink outline-none transition placeholder:text-mist/70 focus:border-royal focus:ring-2 focus:ring-royal/20 [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? <button type="button" onClick={() => setQ("")} aria-label="Cancella ricerca" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-mist hover:bg-black/5"><X className="size-4" /></button> : null}
      </div>
      <p role="status" className="px-1 text-xs text-mist">{terms.length ? `${shown.length} di ${rows.length} clienti` : `${rows.length} clienti`}</p>
      {shown.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate">Nessun cliente corrisponde a «{q.trim()}».</Card>
      ) : (
        <Card className="divide-y divide-line-soft overflow-hidden p-0">
          {shown.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <Link href={`/clients/${c.id}`} className="ring-focus group flex min-w-0 flex-1 items-center gap-3 rounded-xl">
                <ClientAvatar name={c.name} logo={c.logo} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy group-hover:underline">{c.name}</p>
                  <p className="truncate text-xs text-mist">{c.coach ? `Coach: ${c.coach}` : "Nessun coach assegnato"}{c.ig ? ` · @${c.ig}` : ""}</p>
                </div>
                <ChevronRight className="size-4 text-mist transition group-hover:translate-x-1" />
              </Link>
              {isAdmin ? <ExcludeForm id={c.id} active label="Escludi" /> : null}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
