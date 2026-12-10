"use server";
import { revalidatePath } from "next/cache";
import { requireActor, createSession } from "@/lib/auth";
import { changeOwnPassword, createUser, resetUserPassword, updateUser } from "@/lib/services/team";
import type { FormState } from "./admin";

// Il controllo dei permessi vive nel servizio (solo admin); requireActor serve ad autenticare chi chiama.

export async function createUserAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await requireActor();
  const r = await createUser(actor, {
    name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), phone: String(form.get("phone") ?? ""),
    role: form.get("role"), password: String(form.get("password") ?? ""),
  });
  if (r.ok) revalidatePath("/admin/team");
  return r;
}

export async function updateUserAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await requireActor();
  const r = await updateUser(actor, String(form.get("id") ?? ""), {
    name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), phone: String(form.get("phone") ?? ""),
    role: form.get("role"), active: form.get("active") === "on",
  });
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function resetUserPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await requireActor();
  return resetUserPassword(actor, String(form.get("id") ?? ""), String(form.get("password") ?? ""));
}

export async function changeOwnPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await requireActor();
  const next = String(form.get("next") ?? "");
  if (next !== String(form.get("confirm") ?? "")) return { error: "Le due nuove password non coincidono." };
  const r = await changeOwnPassword(actor, String(form.get("current") ?? ""), next);
  if (r.ok) await createSession(actor.id); // le altre sessioni sono state chiuse: apro quella di chi sta cambiando
  return r;
}
