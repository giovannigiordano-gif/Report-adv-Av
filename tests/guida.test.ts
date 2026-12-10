import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkGuidaPassword, guidaConfigured, guidaToken, teamCredentials } from "@/lib/guida/access";
import { GUIDA_UPDATED, NOVITA, sections } from "@/lib/guida/content";

const saved = { h: process.env.GUIDA_PASSWORD_HASH, c: process.env.GUIDA_CREDENTIALS };
beforeEach(() => { process.env.GUIDA_PASSWORD_HASH = bcrypt.hashSync("password-di-prova", 4); });
afterEach(() => {
  if (saved.h === undefined) delete process.env.GUIDA_PASSWORD_HASH; else process.env.GUIDA_PASSWORD_HASH = saved.h;
  if (saved.c === undefined) delete process.env.GUIDA_CREDENTIALS; else process.env.GUIDA_CREDENTIALS = saved.c;
});

describe("accesso alla guida", () => {
  it("accetta solo la password giusta", async () => {
    expect(guidaConfigured()).toBe(true);
    expect(await checkGuidaPassword("password-di-prova")).toBe(true);
    expect(await checkGuidaPassword("sbagliata")).toBe(false);
    expect(await checkGuidaPassword("")).toBe(false);
  });
  it("senza hash configurato nessuno entra", async () => {
    delete process.env.GUIDA_PASSWORD_HASH;
    expect(guidaConfigured()).toBe(false);
    expect(await checkGuidaPassword("password-di-prova")).toBe(false);
  });
  it("il cookie cambia se cambia la password", () => {
    const a = guidaToken();
    process.env.GUIDA_PASSWORD_HASH = bcrypt.hashSync("altra", 4);
    expect(guidaToken()).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("credenziali e contenuto", () => {
  it("legge l'elenco e ignora dati malformati", () => {
    process.env.GUIDA_CREDENTIALS = JSON.stringify([{ name: "A", role: "coach", email: "a@x.it", password: "p" }, { nope: 1 }]);
    expect(teamCredentials()).toEqual([{ name: "A", role: "coach", email: "a@x.it", password: "p" }]);
    process.env.GUIDA_CREDENTIALS = JSON.stringify([{ name: "Boss", role: "admin", email: "boss@x.it", password: "segreta" }, { name: "A", role: "coach", email: "a@x.it", password: "p" }]);
    expect(teamCredentials().map((u) => u.email)).toEqual(["a@x.it"]); // gli admin non compaiono mai
    process.env.GUIDA_CREDENTIALS = "{non json";
    expect(teamCredentials()).toEqual([]);
    delete process.env.GUIDA_CREDENTIALS;
    expect(teamCredentials()).toEqual([]);
  });
  it("la guida ha sezioni con id unici e novità datate", () => {
    const s = sections("https://hub.example.com");
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
    expect(s.length).toBeGreaterThanOrEqual(6);
    expect(GUIDA_UPDATED).toBeTruthy();
    expect(NOVITA.length).toBeGreaterThan(0);
  });
});
