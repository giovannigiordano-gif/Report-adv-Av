import { HttpError } from "./auth";
import { parsePeriodParams, todayInRome, type Period } from "./dates";

export function periodFrom(src: { periodo?: unknown; da?: unknown; a?: unknown }): Period {
  const s = (v: unknown) => (typeof v === "string" ? v : undefined);
  return parsePeriodParams({ periodo: s(src.periodo), da: s(src.da), a: s(src.a) }, todayInRome()).period;
}

export async function jsonBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, "Corpo della richiesta non valido"); }
}

export const queryParams = (req: Request) => Object.fromEntries(new URL(req.url).searchParams) as Record<string, string>;
