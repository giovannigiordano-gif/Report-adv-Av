import { put, del } from "@vercel/blob";

/**
 * PDF: Vercel Blob se BLOB_READ_WRITE_TOKEN è configurato, altrimenti nel DB (bytea).
 * Gli URL del Blob NON vengono mai esposti: il download passa sempre da una route autenticata.
 */
export const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function storePdf(filename: string, data: Buffer): Promise<{ pdfUrl: string | null; pdfData: Buffer | null }> {
  if (blobEnabled()) {
    const res = await put(`reports/${filename}`, data, { access: "public", contentType: "application/pdf", addRandomSuffix: true });
    return { pdfUrl: res.url, pdfData: null };
  }
  return { pdfUrl: null, pdfData: data };
}

export async function loadPdf(r: { pdfUrl: string | null; pdfData: Buffer | null }): Promise<Buffer | null> {
  if (r.pdfData) return Buffer.from(r.pdfData);
  if (r.pdfUrl) {
    const res = await fetch(r.pdfUrl, { cache: "no-store" });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

export async function deletePdf(url: string | null) { if (url && blobEnabled()) await del(url).catch(() => undefined); }
