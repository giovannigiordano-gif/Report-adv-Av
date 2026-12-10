"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";

export function CopyField({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.currentTarget.select()}
        className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-cream-soft px-3.5 font-mono text-xs text-ink outline-none focus:border-royal focus:ring-2 focus:ring-royal/20" />
      <Button type="button" variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* il campo si può copiare a mano */ }
      }}>{done ? <Check className="size-4" /> : <Copy className="size-4" />}{done ? "Copiato" : "Copia"}</Button>
    </div>
  );
}
