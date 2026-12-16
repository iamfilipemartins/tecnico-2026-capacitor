// A base fictícia (a que vai no app): formato, elencos mínimos e nenhum nome real.
import {describe, expect, test} from "vitest";
import fs from "node:fs";
import * as F from "@jogo/dados/ficticio";
import {CLUBES, lerBase} from "../../src/data/base.js";
import {procurar} from "../../../../scripts/nomes-proibidos.mjs";

const base = lerBase(F.BASE_TXT);
const clubes = Object.values(CLUBES);

describe("base fictícia", () => {
  test("40 clubes: 20 na Série A e 20 na B, siglas únicas", () => {
    expect(clubes).toHaveLength(40);
    expect(clubes.filter(c => c.d === "A")).toHaveLength(20);
    expect(clubes.filter(c => c.d === "B")).toHaveLength(20);
    for (const c of clubes) { expect(c.s).toMatch(/^[A-Z]{3}$/); expect(["LIV", "BAS"]).not.toContain(c.s); expect(c.c1).toMatch(/^#[0-9A-F]{6}$/i); expect(c.c2).toMatch(/^#[0-9A-F]{6}$/i); }
  });
  test("todos os jogadores lidos, com setor, força, potencial e idade válidos", () => {
    expect(base).toHaveLength(F.BASE_TXT.trim().split("\n").length);
    for (const p of base) {
      expect("GDMA").toContain(p.s);
      expect(p.f).toBeGreaterThan(0);
      expect(p.pot).toBeGreaterThanOrEqual(p.f);
      expect(p.i).toBeGreaterThanOrEqual(16); expect(p.i).toBeLessThanOrEqual(42);
    }
  });
  test("elenco mínimo das regras: 2 goleiros, 6 defensores, 6 meias e 4 atacantes", () => {
    for (const c of clubes) {
      const n = s => base.filter(p => p.c === c.s && p.s === s).length;
      expect(n("G"), c.n).toBeGreaterThanOrEqual(2); expect(n("D"), c.n).toBeGreaterThanOrEqual(6);
      expect(n("M"), c.n).toBeGreaterThanOrEqual(6); expect(n("A"), c.n).toBeGreaterThanOrEqual(4);
    }
  });
  test("nomes de jogadores únicos", () => {
    expect(new Set(base.map(p => p.n)).size).toBe(base.length);
  });
  test("tabelas por clube só citam clubes e jogadores da base", () => {
    const s = new Set(clubes.map(c => c.s)), chaves = new Set(base.map(p => p.n + "|" + p.c));
    for (const k of Object.keys(F.MANDO)) expect(s.has(k), k).toBe(true);
    for (const k of Object.keys(F.TORCIDA)) expect(s.has(k), k).toBe(true);
    for (const c of clubes) expect(F.ESTADIOS[c.s], c.n).toBeTruthy();
    for (const k of F.FEM) expect(s.has(k), k).toBe(true);
    for (const k of Object.keys(F.CLASSICOS)) for (const x of k.split("|")) expect(s.has(x), k).toBe(true);
    for (const k of [...Object.keys(F.PICO), ...Object.keys(F.HAB_REAL)]) expect(chaves.has(k), k).toBe(true);
  });
  test("nenhum nome real de jogador, clube, estádio ou competição", () => {
    // a lista de nomes proibidos fica só como hashes (scripts/nomes-proibidos.json)
    expect(procurar(fs.readFileSync(new URL("../../../dados/src/ficticio.ts", import.meta.url), "utf8"))).toEqual([]);
  });
});
