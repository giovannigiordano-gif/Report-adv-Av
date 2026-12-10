"use client";
import { useActionState } from "react";
import { guidaLoginAction, type GuidaState } from "@/app/actions/guida";
import { Button, Field, Input } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

export function GuidaForm() {
  const [state, action, pending] = useActionState<GuidaState, FormData>(guidaLoginAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Password della guida"><Input name="password" type="password" autoComplete="current-password" required autoFocus /></Field>
      {state.error ? <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-sm font-medium text-negative">{state.error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>{pending ? <BusyIcon busy state="connecting" tone="white" icon={null} /> : null}{pending ? "Verifica in corso…" : "Apri la guida"}</Button>
    </form>
  );
}
