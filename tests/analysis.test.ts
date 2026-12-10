import { describe, expect, it } from "vitest";
import { findUnsupportedNumbers, parseAnalysis, parseItalianNumbers, ANALYSIS_SYSTEM_PROMPT } from "@/lib/analysis";

describe("analisi AI: verifica numeri", () => {
  const input = { kpi: { spesa_eur: 282.52, click: 1432, ctr_pct: 4.46, roas: 3.03 }, variazioni: { cpc: 29.3 } };
  it("legge numeri in formato italiano", () => {
    expect(parseItalianNumbers("€ 282,52 e 1.432 click, 4,46%")).toEqual([282.52, 1432, 4.46]);
  });
  it("accetta numeri presenti (anche arrotondati)", () => {
    expect(findUnsupportedNumbers("Spesa € 282,52, 1.432 click, CTR 4,46%, ROAS 3,03x, CPC +29,3%, spesa circa 283", input)).toEqual([]);
  });
  it("segnala numeri inventati", () => {
    expect(findUnsupportedNumbers("Il ROAS è salito del 45% e la spesa è € 500", input)).toEqual([45, 500]);
  });
  it("il prompt vieta di citare numeri non presenti", () => {
    expect(ANALYSIS_SYSTEM_PROMPT).toMatch(/SOLO i numeri presenti/);
    expect(ANALYSIS_SYSTEM_PROMPT).toMatch(/250 parole/);
  });
  it("parse sezioni", () => {
    const s = parseAnalysis("Punti chiave\n- uno\n- due\n\nAzioni per il periodo successivo\n1. a\n2. b");
    expect(s[0]!.heading).toBe("Punti chiave"); expect(s[0]!.items).toHaveLength(2);
    expect(s[1]!.items[0]!.kind).toBe("number");
  });
});

describe("analisi discorsiva (versione automatica)", () => {
  it.each(["giolia", "cafe"])("usa solo numeri presenti nei dati (%s)", async (profile) => {
    const { computePerformance } = await import("@/lib/performance");
    const { buildAnalysisInput, discorsivaTemplate, findUnsupportedNumbers, DISCORSIVA_SYSTEM_PROMPT } = await import("@/lib/analysis");
    const client = { id: "00000000-0000-0000-0000-000000000001", name: "Cliente", demoProfile: profile, adAccountId: "demo_x", igUserId: "demo_ig", igUsername: "demo", logoData: null, coach: null } as never;
    const data = await computePerformance(client, { since: "2026-11-30", until: "2026-12-06" }, { today: "2026-12-07", now: new Date("2026-12-07T08:00:00Z") });
    const text = discorsivaTemplate(data);
    expect(text.length).toBeGreaterThan(80);
    expect(text).not.toMatch(/^[-•*]\s/m); // niente elenchi: tono discorsivo
    expect(findUnsupportedNumbers(text, buildAnalysisInput(data))).toEqual([]);
    expect(DISCORSIVA_SYSTEM_PROMPT).toMatch(/SOLO i numeri presenti/);
    expect(DISCORSIVA_SYSTEM_PROMPT).toMatch(/PEGGIORATIVO/); // positivo sì, ma mai spacciare un costo in aumento per un successo
  });
});
