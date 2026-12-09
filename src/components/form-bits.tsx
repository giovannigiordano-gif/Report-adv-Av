"use client";
import { useActionState } from "react";
import { Button, Notice } from "@/components/ui";
import type { FormState } from "@/app/actions/admin";

/** Wrapper per form con server action: mostra errore/successo e stato di invio. */
export function ActionForm({ action, children, submit = "Salva", className, resetOnOk }: {
  action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode; submit?: string; className?: string; resetOnOk?: boolean;
}) {
  const [state, run, pending] = useActionState(action, {} as FormState);
  return (
    <form action={run} className={className} key={resetOnOk && state.ok ? "ok" : "f"}>
      {children}
      {state.error ? <div className="mt-3"><Notice tone="bad">{state.error}</Notice></div> : null}
      {state.ok ? <div className="mt-3"><Notice tone="good">{state.ok}</Notice></div> : null}
      <div className="mt-4"><Button type="submit" disabled={pending}>{pending ? "Salvo…" : submit}</Button></div>
    </form>
  );
}
