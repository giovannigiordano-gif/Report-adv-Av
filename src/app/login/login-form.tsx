"use client";
import { useActionState } from "react";
import { loginAction, type LoginState } from "@/app/actions/auth";
import { Button, Field, Input } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required autoFocus placeholder="nome@abbigliamentovincente.com" /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {state.error ? <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-sm font-medium text-negative">{state.error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Accesso in corso…" : "Entra"}</Button>
    </form>
  );
}
