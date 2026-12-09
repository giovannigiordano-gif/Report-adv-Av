import fs from "node:fs";
import path from "node:path";
import React from "react";
import sharp from "sharp";
import { renderToBuffer } from "@react-pdf/renderer";
import type { PerformanceData } from "@/lib/performance";
import { registerPdfFonts } from "./fonts";
import { ReportDocument, type PdfAssets } from "./report";
import { formatRange } from "@/lib/dates";

const brand = (f: string) => fs.readFileSync(path.join(process.cwd(), "public", "brand", f));

async function toJpeg(input: Buffer): Promise<Buffer | null> {
  try { return await sharp(input).resize(480, 480, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer(); } catch { return null; }
}

async function loadThumb(url: string | null): Promise<Buffer | null> {
  if (!url) return null;
  try {
    if (url.startsWith("/")) return await toJpeg(fs.readFileSync(path.join(process.cwd(), "public", url)));
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    return await toJpeg(Buffer.from(await res.arrayBuffer()));
  } catch { return null; }
}

export async function loadAssets(data: PerformanceData): Promise<PdfAssets> {
  const ads = [...data.ads.topAds, ...(data.ads.bestCpc ? [data.ads.bestCpc] : [])];
  const thumbs: Record<string, Buffer | null> = {};
  await Promise.all(ads.map(async (a) => { thumbs[a.id] = await loadThumb(a.thumbnailUrl); }));
  let clientLogo: Buffer | null = null;
  if (data.client.logoData?.startsWith("data:")) {
    try { clientLogo = await sharp(Buffer.from(data.client.logoData.split(",")[1] ?? "", "base64")).resize(300, 300, { fit: "inside" }).png().toBuffer(); } catch { clientLogo = null; }
  }
  return { logoDark: brand("logo-dark.png"), logoLight: brand("logo-light.png"), markLight: brand("mark-light.png"), clientLogo, thumbs };
}

export async function renderReportPdf(data: PerformanceData, analysis: string): Promise<Buffer> {
  registerPdfFonts();
  const assets = await loadAssets(data);
  return renderToBuffer(React.createElement(ReportDocument, { data, analysis, assets }) as never);
}

const safe = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "Cliente";
/** Report_<Cliente>_<AAAA-MM-GG>_<AAAA-MM-GG>.pdf */
export const reportFilename = (client: string, since: string, until: string) => `Report_${safe(client)}_${since}_${until}.pdf`;
export { formatRange };
