"use client";
import { useActionState } from "react";
import { loginAction, type LoginState } from "@/app/actions/auth";
import { Button, Field, Input } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

export function LoginForm({ next }: { next?: string | null }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required autoFocus placeholder="nome@abbigliamentovincente.com" /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {state.error ? <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-sm font-medium text-negative">{state.error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>{pending ? <BusyIcon busy state="connecting" tone="white" icon={null} /> : null}{pending ? "Accesso in corso…" : "Entra"}</Button>
    </form>
  );
}
