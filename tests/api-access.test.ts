import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { reports } from "@/db/schema";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n) } : undefined), set: (n: string, v: string) => void jar.set(n, v), delete: (n: string) => void jar.delete(n) }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error("REDIRECT " + u); }, notFound: () => { throw new Error("NOT_FOUND"); } }));

import { createSession } from "@/lib/auth";
import { GET as pdfGET } from "@/app/api/clients/[id]/pdf/route";
import { POST as sendPOST } from "@/app/api/clients/[id]/send/route";
import { POST as analysisPOST } from "@/app/api/clients/[id]/analysis/route";
import { GET as downloadGET } from "@/app/api/reports/[id]/download/route";
import { GET as adAccountsGET } from "@/app/api/meta/ad-accounts/route";
import { GET as igGET } from "@/app/api/meta/instagram/route";
import { POST as testPOST } from "@/app/api/meta/test/route";
import { GET as cronGET } from "@/app/api/cron/dispatch/route";
import { freshDb, mkClient, mkUser } from "./helpers";

let a: Awaited<ReturnType<typeof mkUser>>, b: Awaited<ReturnType<typeof mkUser>>, admin: Awaited<ReturnType<typeof mkUser>>;
let cA: string, cB: string, repB: string, repA: string;
const as = async (u: { id: string } | null) => { jar.clear(); if (u) await createSession(u.id); };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (url: string, init?: RequestInit) => new Request("http://localhost" + url, init);
const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });

beforeAll(async () => {
  await freshDb();
  a = await mkUser("coach", "a@x.it"); b = await mkUser("coach", "b@x.it"); admin = await mkUser("admin", "adm@x.it");
  cA = (await mkClient("Cliente A", a.id)).id; cB = (await mkClient("Cliente B", b.id)).id;
  const db = await getDb();
  repA = (await db.insert(reports).values({ clientId: cA, since: "2026-11-30", until: "2026-12-06", filename: "a.pdf", pdfData: Buffer.from("%PDF-A") }).returning())[0]!.id;
  repB = (await db.insert(reports).values({ clientId: cB, since: "2026-11-30", until: "2026-12-06", filename: "b.pdf", pdfData: Buffer.from("%PDF-B") }).returning())[0]!.id;
});

describe("API: autenticazione e filtro per coach lato server", () => {
  it("senza sessione → 401 su tutte le route", async () => {
    await as(null);
    expect((await pdfGET(req(`/api/clients/${cA}/pdf`), ctx(cA))).status).toBe(401);
    expect((await sendPOST(req("/x", post({})), ctx(cA))).status).toBe(401);
    expect((await analysisPOST(req("/x", post({ action: "save", text: "x" })), ctx(cA))).status).toBe(401);
    expect((await downloadGET(req("/x"), ctx(repA))).status).toBe(401);
    expect((await adAccountsGET()).status).toBe(401);
  });
  it("coach A NON può usare il cliente di B (404) su pdf / invio / analisi", async () => {
    await as(a);
    expect((await pdfGET(req(`/api/clients/${cB}/pdf?periodo=last_7`), ctx(cB))).status).toBe(404);
    expect((await sendPOST(req("/x", post({ periodo: "last_7" })), ctx(cB))).status).toBe(404);
    expect((await analysisPOST(req("/x", post({ action: "save", text: "hack" })), ctx(cB))).status).toBe(404);
    expect((await analysisPOST(req("/x", post({ action: "generate" })), ctx(cB))).status).toBe(404);
  });
  it("coach A NON può scaricare il report di B ma sì il proprio", async () => {
    await as(a);
    expect((await downloadGET(req("/x"), ctx(repB))).status).toBe(404);
    const ok = await downloadGET(req("/x"), ctx(repA));
    expect(ok.status).toBe(200); expect(await ok.text()).toBe("%PDF-A");
    expect((await downloadGET(req("/x"), ctx("non-uuid"))).status).toBe(404);
  });
  it("coach A può salvare l'analisi per il proprio cliente", async () => {
    await as(a);
    const r = await analysisPOST(req("/x", post({ action: "save", text: "Analisi modificata", periodo: "custom", da: "2026-11-30", a: "2026-12-06" })), ctx(cA));
    expect(r.status).toBe(200);
  });
  it("coach A può scaricare il PDF generato del proprio cliente (demo)", async () => {
    await as(a);
    const r = await pdfGET(req(`/api/clients/${cA}/pdf?periodo=custom&da=2026-11-30&a=2026-12-06`), ctx(cA));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toContain("Report_Cliente_A_2026-11-30_2026-12-06.pdf");
    expect(Buffer.from(await r.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
  }, 90000);
  it("l'admin vede tutto", async () => {
    await as(admin);
    expect((await downloadGET(req("/x"), ctx(repB))).status).toBe(200);
  });
  it("le route Meta sono solo admin (403 per i coach)", async () => {
    await as(a);
    expect((await adAccountsGET()).status).toBe(403);
    expect((await igGET(req("/api/meta/instagram?adAccount=act_12345"))).status).toBe(403);
    expect((await testPOST(req("/x", post({})))).status).toBe(403);
  });
  it("cron: senza CRON_SECRET in produzione → 401; con segreto corretto → ok", async () => {
    const env = process.env as Record<string, string | undefined>;
    const prev = { n: env.NODE_ENV, s: env.CRON_SECRET };
    env.NODE_ENV = "production"; delete env.CRON_SECRET;
    expect((await cronGET(req("/api/cron/dispatch"))).status).toBe(401);
    env.CRON_SECRET = "s3cret";
    expect((await cronGET(req("/api/cron/dispatch", { headers: { authorization: "Bearer wrong" } }))).status).toBe(401);
    expect((await cronGET(req("/api/cron/dispatch", { headers: { authorization: "Bearer s3cret" } }))).status).toBe(200);
    env.NODE_ENV = prev.n; if (prev.s) env.CRON_SECRET = prev.s; else delete env.CRON_SECRET;
  });
});
