"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { createAuthCode, revokeConnection, validateAuthRequest, type AuthRequestParams } from "@/lib/claude/oauth";

const readParams = (f: FormData): AuthRequestParams =>
  Object.fromEntries(["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state"].map((k) => [k, f.get(k) ? String(f.get(k)) : undefined]));

function back(redirectUri: string, params: Record<string, string | null>): never {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  redirect(u.toString());
}

/** Il coach autorizza Claude: si ricontrolla tutto lato server (i campi nascosti non sono fidati). */
export async function approveClaudeAction(form: FormData): Promise<void> {
  const actor = await requireActor();
  const r = await validateAuthRequest(readParams(form));
  if (!r.ok) redirect("/claude?errore=richiesta");
  const code = await createAuthCode({ clientId: r.clientId, userId: actor.id, redirectUri: r.redirectUri, codeChallenge: r.codeChallenge });
  back(r.redirectUri, { code, state: r.state });
}

export async function denyClaudeAction(form: FormData): Promise<void> {
  await requireActor();
  const r = await validateAuthRequest(readParams(form));
  if (!r.ok) redirect("/claude");
  back(r.redirectUri, { error: "access_denied", state: r.state });
}

/** Scollega un collegamento (o tutti): i token smettono di valere subito. */
export async function disconnectClaudeAction(form: FormData): Promise<void> {
  const actor = await requireActor();
  const id = String(form.get("id") ?? "all");
  await revokeConnection(actor.id, id === "all" ? "all" : /^[0-9a-f-]{36}$/i.test(id) ? id : "all");
  revalidatePath("/", "layout");
}
