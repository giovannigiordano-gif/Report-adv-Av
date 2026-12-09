import { describe, expect, it } from "vitest";
import { formatDeltaPct, formatEuro, formatInt, formatNumber, formatPercent, formatRoas } from "@/lib/format";
import { addDays, formatRange, periodSubtitle, previousPeriod, resolvePreset, reportKind, romeLocalToUtc } from "@/lib/dates";
import { computeDelta, deltaFor } from "@/lib/kpi/definitions";
import { pickAction, parseInsightRow } from "@/lib/meta/ads";
import { sumRows, withDerived, aggregateCampaigns } from "@/lib/kpi/compute";
import { demoAdRows, DEMO_PROFILES, demoReach } from "@/lib/meta/demo";

describe("formato italiano", () => {
  it("numeri, euro, percentuali", () => {
    expect(formatInt(32114)).toBe("32.114");
    expect(formatInt(1432)).toBe("1.432");
    expect(formatEuro(282.52)).toBe("€ 282,52");
    expect(formatPercent(4.46)).toBe("4,46%");
    expect(formatRoas(3.03)).toBe("3,03x");
    expect(formatNumber(1234567.891, 2)).toBe("1.234.567,89");
    expect(formatDeltaPct(29.31)).toBe("+29,3%");
    expect(formatDeltaPct(-9.3)).toBe("-9,3%");
  });
});

describe("date", () => {
  it("intervalli non ambigui", () => {
    expect(formatRange("2026-11-30", "2026-12-06")).toBe("30 novembre – 6 dicembre 2026");
    expect(formatRange("2026-12-01", "2026-12-07")).toBe("1 – 7 dicembre 2026");
    expect(formatRange("2026-12-30", "2027-01-05")).toBe("30 dicembre 2026 – 5 gennaio 2027");
  });
  it("tipo di report e sottotitolo", () => {
    expect(reportKind({ since: "2026-11-30", until: "2026-12-06" })).toBe("weekly");
    expect(reportKind({ since: "2026-11-01", until: "2026-11-30" })).toBe("monthly");
    expect(reportKind({ since: "2026-11-03", until: "2026-11-20" })).toBe("custom");
    expect(periodSubtitle({ since: "2026-11-30", until: "2026-12-06" })).toContain("Report settimanale");
  });
  it("preset e periodo precedente", () => {
    const p = resolvePreset("last_7", "2026-12-09");
    expect(p).toEqual({ since: "2026-12-02", until: "2026-12-08" });
    expect(previousPeriod(p)).toEqual({ since: "2026-11-25", until: "2026-12-01" });
    expect(resolvePreset("last_month", "2026-12-09")).toEqual({ since: "2026-11-01", until: "2026-11-30" });
    expect(resolvePreset("this_month", "2026-12-09")).toEqual({ since: "2026-12-01", until: "2026-12-08" });
  });
  it("ora di Roma → UTC (inverno/estate)", () => {
    expect(romeLocalToUtc("2026-12-07", "09:00").toISOString()).toBe("2026-12-07T08:00:00.000Z");
    expect(romeLocalToUtc("2026-07-07", "09:00").toISOString()).toBe("2026-07-07T07:00:00.000Z");
  });
});

describe("colore delle variazioni in base al significato", () => {
  it("CPC/CPM/CPA in aumento = negativo, CTR/ROAS/click in aumento = positivo", () => {
    expect(deltaFor("cpc", 0.2, 0.155)?.sentiment).toBe("bad");
    expect(deltaFor("cpm", 8.8, 7.5)?.sentiment).toBe("bad");
    expect(deltaFor("cpa", 10, 8)?.sentiment).toBe("bad");
    expect(deltaFor("cpc", 0.1, 0.2)?.sentiment).toBe("good");
    expect(deltaFor("ctr", 4.46, 4.32)?.sentiment).toBe("good");
    expect(deltaFor("roas", 3, 2)?.sentiment).toBe("good");
    expect(deltaFor("clicks", 1432, 1177)?.sentiment).toBe("good");
    expect(deltaFor("roas", 2, 3)?.sentiment).toBe("bad");
    expect(deltaFor("spend", 300, 200)?.sentiment).toBe("neutral");
  });
  it("variazioni trascurabili e base zero", () => {
    expect(computeDelta(100.1, 100, "up")?.direction).toBe("flat");
    expect(computeDelta(5, 0, "up")?.pct).toBeNull();
  });
});

describe("acquisti / ROAS da action e action_values", () => {
  it("usa UN solo tipo purchase (niente doppio conteggio)", () => {
    const actions = [{ action_type: "link_click", value: "100" }, { action_type: "omni_purchase", value: "5" }, { action_type: "purchase", value: "5" }, { action_type: "offsite_conversion.fb_pixel_purchase", value: "5" }];
    expect(pickAction(actions, ["purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase"])).toBe(5);
    expect(pickAction(undefined, ["purchase"])).toBe(0);
  });
  it("ROAS per campagna calcolato (non 0.0x) e CPA", () => {
    const row = parseInsightRow({ date_start: "2026-12-01", campaign_id: "c", campaign_name: "C", adset_id: "s", adset_name: "S", ad_id: "a", ad_name: "A", spend: "100", impressions: "5000", clicks: "200", actions: [{ action_type: "purchase", value: "10" }], action_values: [{ action_type: "purchase", value: "400" }] });
    const [c] = aggregateCampaigns([row]);
    expect(c!.totals.roas).toBe(4);
    expect(c!.totals.cpa).toBe(10);
    expect(c!.adsets[0]!.totals.purchases).toBe(10);
  });
  it("senza acquisti ROAS/CPA sono null, non 0", () => {
    const t = withDerived(sumRows([]));
    expect(t.roas).toBeNull(); expect(t.cpa).toBeNull();
  });
});

describe("dati demo = report di esempio", () => {
  const today = "2026-12-07";
  const p = DEMO_PROFILES.giolia!;
  const rows = demoAdRows(p, "2026-11-30", "2026-12-06", today);
  const t = withDerived(sumRows(rows), demoReach(p, rows, "account", "2026-11-30", "2026-12-06").get("account")!.reach);
  it("totali settimana 30 nov – 6 dic", () => {
    expect(Math.round(t.spend * 100) / 100).toBe(282.52);
    expect(t.impressions).toBe(32114);
    expect(t.clicks).toBe(1432);
    expect(t.purchases).toBe(39);
    expect(t.reach).toBe(10983);
    expect(t.roas!).toBeGreaterThan(3.0); expect(t.roas!).toBeLessThan(3.06);
    expect(+(t.ctr!).toFixed(2)).toBe(4.46);
  });
  it("campagne", () => {
    const c = aggregateCampaigns(rows);
    expect(c.map((x) => x.name)).toEqual(["VENDITE MAGGIO/GIUGNO", "DPA SITO", "TRAFFICO NUOVO"]);
    expect(c[0]!.totals.purchases).toBe(24); expect(c[0]!.totals.roas!).toBeGreaterThan(3);
    expect(c[2]!.totals.purchases).toBe(0); expect(c[2]!.totals.roas).toBeNull();
    expect(Math.round(c[0]!.totals.spend * 100) / 100).toBe(141.61);
  });
  it("settimana precedente: CTR ~4,32% e spesa +3%", () => {
    const pr = withDerived(sumRows(demoAdRows(p, "2026-11-23", "2026-11-29", today)));
    expect(+(pr.ctr!).toFixed(2)).toBe(4.32);
    expect(Math.round(((t.spend - pr.spend) / pr.spend) * 1000) / 10).toBeCloseTo(3.0, 0);
  });
  it("addDays sanity", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
});
