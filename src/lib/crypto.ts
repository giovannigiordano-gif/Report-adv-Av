import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** Chiave AES-256: SETTINGS_ENCRYPTION_KEY (qualsiasi stringa, derivata via SHA-256). */
function key(): Buffer {
  const secret = process.env.SETTINGS_ENCRYPTION_KEY || process.env.AUTH_SECRET || "";
  if (!secret) {
    if (process.env.NODE_ENV === "production" && process.env.DATABASE_URL) {
      throw new Error("SETTINGS_ENCRYPTION_KEY non configurata: impossibile cifrare i segreti.");
    }
    return createHash("sha256").update("av-dev-only-key").digest();
  }
  return createHash("sha256").update(secret).digest();
}

/** AES-256-GCM → "v1:<iv>:<tag>:<ciphertext>" (base64url). */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), enc.toString("base64url")].join(":");
}

export function decrypt(payload: string): string {
  const [v, iv, tag, data] = payload.split(":");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Formato cifrato non valido");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
