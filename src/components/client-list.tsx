"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronRight, EyeOff, RotateCcw, Search, Undo2, X } from "lucide-react";
import { setClientActiveAction } from "@/app/actions/admin";
import { ClientAvatar } from "@/components/client-avatar";
import { buttonClass, Card, Select } from "@/components/ui";

export type ClientRow = { id: string; name: string; logo: string | null; coach: string | null; ig: string | null; hasAds: boolean; created: number };
export type Filters = { q: string; coach: string; ig: string; ads: string; sort: string };
export const NO_FILTERS: Filters = { q: "", coach: "", ig: "", ads: "", sort: "az" };
const NONE = "__none__"; // valore del filtro coach «Nessun coach»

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
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Suggestion = { text: string; kind: "Cliente" | "Coach" | "Instagram" };

export function ClientList({ rows, isAdmin, cards, initial }: { rows: ClientRow[]; isAdmin: boolean; cards?: Record<string, React.ReactNode>; initial?: Partial<Filters> }) {
  const [f, setF] = useState<Filters>({ ...NO_FILTERS, ...initial });
  const set = (p: Partial<Filters>) => setF((x) => ({ ...x, ...p }));
  const index = useMemo(() => rows.map((r) => ({ r, hay: norm([r.name, r.coach, r.ig].filter(Boolean).join(" ")) })), [rows]);
  const coaches = useMemo(() => [...new Set(rows.map((r) => r.coach).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "it")), [rows]);
  const hasUnassigned = rows.some((r) => !r.coach);

  // i filtri restano nell'indirizzo: si può condividere o ricaricare la pagina senza perderli
  useEffect(() => {
    const p = new URLSearchParams();
    (Object.keys(f) as (keyof Filters)[]).forEach((k) => { if (f[k] && f[k] !== NO_FILTERS[k]) p.set(k, f[k]); });
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [f]);

  const terms = norm(f.q).split(/\s+/).filter(Boolean);
  const shown = useMemo(() => {
    let list = index.filter((x) => terms.every((t) => x.hay.includes(t))).map((x) => x.r);
    if (f.coach) list = list.filter((r) => (f.coach === NONE ? !r.coach : r.coach === f.coach));
    if (f.ig) list = list.filter((r) => (f.ig === "yes" ? !!r.ig : !r.ig));
    if (f.ads) list = list.filter((r) => (f.ads === "yes" ? r.hasAds : !r.hasAds));
    const by = { az: (a: ClientRow, b: ClientRow) => a.name.localeCompare(b.name, "it"), za: (a: ClientRow, b: ClientRow) => b.name.localeCompare(a.name, "it"), new: (a: ClientRow, b: ClientRow) => b.created - a.created }[f.sort] ?? ((a: ClientRow, b: ClientRow) => a.name.localeCompare(b.name, "it"));
    return [...list].sort(by);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, f.q, f.coach, f.ig, f.ads, f.sort]);

  const active = (f.q ? 1 : 0) + (f.coach ? 1 : 0) + (f.ig ? 1 : 0) + (f.ads ? 1 : 0);
  const reset = () => setF({ ...NO_FILTERS, sort: f.sort });

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-line bg-white p-3 sm:p-4">
        <SearchBox value={f.q} onChange={(q) => set({ q })} rows={rows} />
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {isAdmin || coaches.length > 1 ? (
            <FilterSelect label="Coach" value={f.coach} onChange={(coach) => set({ coach })}>
              <option value="">Tutti</option>
              {hasUnassigned ? <option value={NONE}>Nessun coach assegnato</option> : null}
              {coaches.map((c) => <option key={c} value={c}>{c}</option>)}
            </FilterSelect>
          ) : null}
          <FilterSelect label="Instagram" value={f.ig} onChange={(ig) => set({ ig })}>
            <option value="">Tutti</option><option value="yes">Collegato</option><option value="no">Non collegato</option>
          </FilterSelect>
          <FilterSelect label="Account pubblicitario" value={f.ads} onChange={(ads) => set({ ads })}>
            <option value="">Tutti</option><option value="yes">Collegato</option><option value="no">Non collegato</option>
          </FilterSelect>
          <FilterSelect label="Ordina per" value={f.sort} onChange={(sort) => set({ sort })}>
            <option value="az">Nome A–Z</option><option value="za">Nome Z–A</option><option value="new">Aggiunti di recente</option>
          </FilterSelect>
        </div>
      </div>

      <div className="flex min-h-7 items-center justify-between gap-3 px-1">
        <p role="status" className="text-xs text-mist">{active ? `${shown.length} di ${rows.length} clienti` : `${rows.length} clienti`}</p>
        {active ? <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-royal hover:bg-royal/10"><RotateCcw className="size-3.5" />Azzera i filtri ({active})</button> : null}
      </div>

      {shown.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate">
          Nessun cliente corrisponde ai filtri.
          <div className="mt-3"><button type="button" onClick={reset} className={buttonClass("outline", "sm")}><RotateCcw className="size-3.5" />Azzera i filtri</button></div>
        </Card>
      ) : cards ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{shown.map((c) => <div key={c.id}>{cards[c.id]}</div>)}</div>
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

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-semibold text-slate">{label}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value)} className={value && value !== "az" ? "border-royal/60 bg-royal/5" : ""}>{children}</Select>
    </label>
  );
}

/** Ricerca con suggerimenti (autocompletamento): clienti, coach e profili Instagram; frecce + Invio da tastiera. */
function SearchBox({ value, onChange, rows }: { value: string; onChange: (v: string) => void; rows: ClientRow[] }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const pool = useMemo<Suggestion[]>(() => {
    const out: Suggestion[] = rows.map((r) => ({ text: r.name, kind: "Cliente" }));
    for (const c of new Set(rows.map((r) => r.coach).filter((x): x is string => !!x))) out.push({ text: c, kind: "Coach" });
    for (const r of rows) if (r.ig) out.push({ text: `@${r.ig}`, kind: "Instagram" });
    return out.map((s) => ({ ...s }));
  }, [rows]);
  const needle = norm(value.trim().replace(/^@/, ""));
  const options = useMemo(() => {
    if (!needle) return [];
    const starts = pool.filter((s) => norm(s.text.replace(/^@/, "")).startsWith(needle));
    const contains = pool.filter((s) => !starts.includes(s) && norm(s.text).includes(needle));
    return [...starts, ...contains].filter((s) => norm(s.text) !== norm(value.trim())).slice(0, 7);
  }, [pool, needle, value]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (s: Suggestion) => { onChange(s.text); setOpen(false); setHi(-1); };
  const listOpen = open && options.length > 0;
  return (
    <div ref={box} className="relative">
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mist" />
      <input
        role="combobox" aria-expanded={listOpen} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={hi >= 0 ? `${id}-o${hi}` : undefined}
        type="text" value={value} autoComplete="off" spellCheck={false}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setHi(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && options.length) { e.preventDefault(); setOpen(true); setHi((h) => (h + 1) % options.length); }
          else if (e.key === "ArrowUp" && options.length) { e.preventDefault(); setHi((h) => (h <= 0 ? options.length - 1 : h - 1)); }
          else if (e.key === "Enter" && listOpen && hi >= 0) { e.preventDefault(); pick(options[hi]!); }
          else if (e.key === "Escape") { setOpen(false); setHi(-1); }
        }}
        placeholder="Cerca per cliente, coach o Instagram…" aria-label="Cerca clienti"
        className="h-11 w-full rounded-xl border border-line bg-white pl-10 pr-10 text-sm text-ink outline-none transition placeholder:text-mist/70 focus:border-royal focus:ring-2 focus:ring-royal/20"
      />
      {value ? <button type="button" onClick={() => { onChange(""); setOpen(false); }} aria-label="Cancella ricerca" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-mist hover:bg-black/5"><X className="size-4" /></button> : null}
      {listOpen ? (
        <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg">
          {options.map((s, i) => (
            <li key={`${s.kind}-${s.text}`} id={`${id}-o${i}`} role="option" aria-selected={i === hi}
              onMouseDown={(e) => { e.preventDefault(); pick(s); }} onMouseEnter={() => setHi(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-sm ${i === hi ? "bg-royal/10 text-navy" : "text-ink"}`}>
              <span className="truncate">{s.text}</span><span className="shrink-0 text-[11px] text-mist">{s.kind}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
