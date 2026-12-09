import { apiActor, HttpError, type Actor } from "./auth";
export async function apiAdmin(): Promise<Actor> {
  const a = await apiActor();
  if (a.role !== "admin") throw new HttpError(403, "Operazione riservata all'amministratore");
  return a;
}
