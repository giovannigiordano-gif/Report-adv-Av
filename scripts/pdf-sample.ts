import fs from "node:fs";
import { computePerformance } from "../src/lib/performance";
import { templateAnalysis } from "../src/lib/analysis";
import { renderReportPdf, reportFilename } from "../src/lib/pdf/render";
import type { Client } from "../src/db/schema";

async function main() {
  const profile = process.argv[2] ?? "giolia";
  const out = process.argv[3] ?? "/tmp/sample";
  fs.mkdirSync(out, { recursive: true });
  const names: Record<string, string> = { giolia: "Giolia Project Account", aurora: "Boutique Aurora" };
  const client = {
    id: "00000000-0000-0000-0000-000000000001", name: names[profile]!, demoProfile: profile, adAccountId: "demo_x", igUserId: "demo_ig", igUsername: "demo", logoData: null,
    coach: { name: "Marco Rossi", email: "marco.rossi@abbigliamentovincente.com", phone: "+39 353 489 0235" },
  } as unknown as Client & { coach: { name: string; email: string; phone: string | null } };
  const data = await computePerformance(client, { since: "2026-11-30", until: "2026-12-06" }, { today: "2026-12-07", now: new Date("2026-12-07T08:00:00Z") });
  const pdf = await renderReportPdf(data, templateAnalysis(data));
  const file = `${out}/${reportFilename(client.name, "2026-11-30", "2026-12-06")}`;
  fs.writeFileSync(file, pdf);
  console.log("PDF scritto:", file, pdf.length, "bytes");
}
main().catch((e) => { console.error(e); process.exit(1); });
