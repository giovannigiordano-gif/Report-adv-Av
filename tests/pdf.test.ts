import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { computePerformance } from "@/lib/performance";
import { templateAnalysis } from "@/lib/analysis";
import { renderReportPdf, reportFilename } from "@/lib/pdf/render";
import type { Client } from "@/db/schema";

const hasPdftotext = spawnSync("pdftotext", ["-v"]).status !== null;

async function build(profile: string, name: string) {
  const client = { id: "00000000-0000-0000-0000-000000000001", name, demoProfile: profile, adAccountId: "demo_x", igUserId: "demo_ig", igUsername: "demo", logoData: null,
    coach: { name: "Marco Rossi", email: "marco.rossi@abbigliamentovincente.com", phone: "+39 353 489 0235" } } as unknown as Client & { coach: { name: string; email: string; phone: string | null } };
  const data = await computePerformance(client, { since: "2026-11-30", until: "2026-12-06" }, { today: "2026-12-07", now: new Date("2026-12-07T08:00:00Z") });
  return renderReportPdf(data, templateAnalysis(data));
}

describe.skipIf(!hasPdftotext)("PDF: nessuna pagina vuota, numerazione e contenuti corretti", () => {
  for (const [profile, name] of [["giolia", "Giolia Project Account"], ["aurora", "Boutique Aurora"]] as const) {
    it(name, async () => {
      const pdf = await build(profile, name);
      const dir = mkdtempSync(path.join(tmpdir(), "pdf-"));
      const f = path.join(dir, "r.pdf"); writeFileSync(f, pdf);
      const info = execFileSync("pdfinfo", [f]).toString();
      const pages = Number(/Pages:\s+(\d+)/.exec(info)![1]);
      expect(pages).toBeGreaterThanOrEqual(7);
      let all = "";
      for (let p = 1; p <= pages; p++) {
        const txt = execFileSync("pdftotext", ["-f", String(p), "-l", String(p), "-layout", f, "-"]).toString();
        const body = txt.replace(/Pagina \d+ di \d+/g, "").replace(/Documento riservato a [^\n]*/g, "").replace(/\s+/g, " ");
        expect(body.trim().length, `pagina ${p} vuota`).toBeGreaterThan(80);
        if (p > 1) expect(txt).toContain(`Pagina ${p} di ${pages}`);
        all += txt;
      }
      expect(all).toContain("30 novembre – 6 dicembre 2026");
      expect(all).toContain(`Documento riservato a ${name}`);
      expect(all.replace(/\s+/g, "").toLowerCase()).toContain("reportperformancemetaads&instagram");
      expect(all).toContain("Info@abbigliamentovincente.com");
      expect(all).toContain("353 489 0235");
      expect(all).toContain("Marco Rossi");
      expect(all).not.toMatch(/CONFIDENZIALE|SOLO USO INTERNO|\+39 000 000 0000/i);
      expect(all.match(/\b\d{1,3},\d{3}\b(?!,\d)/)?.[0] ?? null).toBeNull(); // niente formato americano
      expect(all).toContain("Andamento impressioni");
      expect(all).not.toContain("Crescita impressioni");
    }, 90000);
  }
  it("Instagram non collegato/permessi: 'Dato non disponibile' e mai 0 finto", async () => {
    const pdf = await build("giolia", "Giolia Project Account");
    const dir = mkdtempSync(path.join(tmpdir(), "pdf-")); const f = path.join(dir, "r.pdf"); writeFileSync(f, pdf);
    const txt = execFileSync("pdftotext", ["-layout", f, "-"]).toString();
    expect(txt).toContain("Dato non disponibile");
    expect(txt).toContain("Permessi Instagram mancanti");
    expect(txt).not.toMatch(/Costo per follower/i); // nessuna campagna follower → nascosto
  }, 90000);
  it("nome file", () => expect(reportFilename("Giolia Project Account", "2026-11-30", "2026-12-06")).toBe("Report_Giolia_Project_Account_2026-11-30_2026-12-06.pdf"));
});
