// O compasso dos quadros (src/compasso.ts): passos iguais com as horas tremidas, sem perder nem ganhar tempo.
import {expect, test} from "vitest";
import {compasso, criarDegraus} from "../src/compasso.ts";

// n quadros de ms cada, com até ruido (ms) de tremor na hora de cada um
function anda(ms, n, ruido) { const c = compasso(), l = []; let k = 1; for (let i = 0; i <= n; i++) { k = k * 16807 % 2147483647; l.push(c(1000 + i * ms + (k / 2147483647 - 0.5) * 2 * ruido)); } return l; }
test("com as horas tremidas, os passos ficam quase iguais, e o total é o do relógio", () => {
  for (const ms of [1000 / 60, 1000 / 120, 1000 / 30]) {
    const l = anda(ms, 600, 1.6), fim = l.slice(120); expect(l[0]).toBe(0);
    expect(Math.max(...fim) - Math.min(...fim)).toBeLessThan(ms > 30 ? 3 : 2.4); expect(Math.abs(l.reduce((a, b) => a + b, 0) - 600 * ms)).toBeLessThan(9);
  }
});
test("um engasgo anda de uma vez, e a hora que volta não anda para trás", () => {
  const c = compasso(); c(0); c(16); expect(c(216)).toBeGreaterThan(195); expect(c(200)).toBe(0); expect(c(217)).toBeGreaterThan(0);
});

test("os degraus de qualidade: desce quando o aparelho não acompanha, sobe quando ele se recupera e, se não dá certo, espera cada vez mais", () => {
  const d = criarDegraus(3, 1000), sobe = (de, bem = () => true) => { for (let t = de; t < de + 60000; t += 16) if (d.anda(t, bem(t))) return t; return null; };
  expect(d.anda(0, true)).toBe(false); expect(d.desce(100)).toBe(true); expect(d.desce(200)).toBe(true); expect(d.degrau).toBe(2); expect(d.desce(300)).toBe(false);
  const a = sobe(300); expect(a - 200).toBeGreaterThanOrEqual(1000); expect(a - 200).toBeLessThan(1200); expect(d.degrau).toBe(1);
  d.desce(a + 100); const b = sobe(a + 100); expect(b - a - 100).toBeGreaterThanOrEqual(2000); d.desce(b + 100); expect(sobe(b + 100) - b - 100).toBeGreaterThanOrEqual(4000);
  // um engasgo no meio recomeça a conta
  d.desce(200000); expect(sobe(200000, t => t !== 200800) - 200800).toBeGreaterThanOrEqual(1000);
});
