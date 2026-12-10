/** Dopo il login si torna solo alla schermata di autorizzazione Claude (mai a indirizzi arbitrari: niente open redirect). */
export const safeNext = (v: unknown): string | null =>
  typeof v === "string" && /^\/oauth\/authorize\?[A-Za-z0-9\-._~%&=+/:]*$/.test(v) && v.length < 2000 ? v : null;
