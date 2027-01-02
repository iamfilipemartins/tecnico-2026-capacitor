// O compasso dos quadros (src/compasso.ts): passos iguais com as horas tremidas, sem perder nem ganhar tempo.
import {expect, test} from "vitest";
import {compasso, criarDegraus, criarQualidade} from "../src/compasso.ts";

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

test("com o atraso guardado, um engasgo volta aos poucos: nenhum passo dá um pulo, e o total ainda é o do relógio", () => {
  for (const ms of [1000 / 60, 1000 / 30]) {
    const c = compasso(300), l = []; let t = 0; const quadro = foi => { t += foi; l.push(c(t)); }; c(0); for (let i = 0; i < 120; i++) quadro(ms); const antes = l.reduce((a, b) => a + b, 0) - t;
    quadro(200); for (let i = 0; i < 90; i++) quadro(ms); const fim = l.slice(118);
    expect(Math.max(...fim), "o maior passo").toBeLessThan(ms * 1.75); expect(Math.min(...fim)).toBeGreaterThan(ms * 0.8); expect(Math.abs(l.reduce((a, b) => a + b, 0) - t - antes)).toBeLessThan(6);
  }
  // com a tela escondida por um minuto, só uma parte volta; e um aparelho que faz sempre 15 quadros por segundo anda no tempo certo
  const c = compasso(300); c(0); let s = 0; for (let i = 1; i < 60; i++) c(i * 16.7); for (let i = 0; i < 120; i++) s += c(61000 + i * 16.7); expect(s).toBeLessThan(120 * 16.7 + 340);
  const d = compasso(300); d(0); for (let i = 1; i <= 60; i++) d(i * 66); let u = 0; for (let i = 61; i <= 120; i++) u += d(i * 66); expect(Math.abs(u - 60 * 66)).toBeLessThan(80);
});
test("a qualidade: desce um degrau de cada vez quando a tela cai abaixo de 45 por segundo, fica onde ele acompanha, e volta quando não adianta", () => {
  // custo: quanto cada quadro leva em cada degrau (ms)
  const roda = (q, s, custo) => { const l = []; for (let t = 0; t < s * 1000;) { const foi = custo(q.degrau, t); t += foi; if (q.quadro(t, foi)) l.push([t, q.degrau]); } return l; };
  // 30 quadros por segundo no melhor, e 60 a partir do segundo degrau: aliviou em menos de 3 s, e só até onde precisava
  const a = criarQualidade(5), la = roda(a, 9, d => d < 2 ? 33 : 16.7); expect(la.map(v => v[1])).toEqual([1, 2]); expect(la[1][0]).toBeLessThan(3000);
  // um engasgo de vez em quando não é lentidão
  expect(roda(criarQualidade(5), 60, (d, t) => t % 1000 < 17 ? 120 : 16.7)).toEqual([]);
  // a tela só faz 30 (o modo de pouca bateria): o desenho volta ao melhor, e não fica tentando
  const b = criarQualidade(5), lb = roda(b, 60, () => 33.3); expect(lb.at(-1)[1]).toBe(0); expect(lb.length).toBe(5); expect(lb.at(-1)[0]).toBeLessThan(8000);
  // mas quem é muito lento fica no degrau mais leve, e quem se recupera sobe de novo
  const c = criarQualidade(5); roda(c, 20, () => 90); expect(c.degrau).toBe(4); const g = criarQualidade(5); roda(g, 6, d => d < 4 ? 40 : 30); expect(g.degrau).toBe(4); const volta = roda(g, 60, () => 16.7); expect(volta.map(v => v[1])).toEqual([3, 2, 1, 0]);
});

test("os degraus de qualidade: desce quando o aparelho não acompanha, sobe quando ele se recupera e, se não dá certo, espera cada vez mais", () => {
  const d = criarDegraus(3, 1000), sobe = (de, bem = () => true) => { for (let t = de; t < de + 60000; t += 16) if (d.anda(t, bem(t))) return t; return null; };
  expect(d.anda(0, true)).toBe(false); expect(d.desce(100)).toBe(true); expect(d.desce(200)).toBe(true); expect(d.degrau).toBe(2); expect(d.desce(300)).toBe(false);
  const a = sobe(300); expect(a - 200).toBeGreaterThanOrEqual(1000); expect(a - 200).toBeLessThan(1200); expect(d.degrau).toBe(1);
  d.desce(a + 100); const b = sobe(a + 100); expect(b - a - 100).toBeGreaterThanOrEqual(2000); d.desce(b + 100); expect(sobe(b + 100) - b - 100).toBeGreaterThanOrEqual(4000);
  // um engasgo no meio recomeça a conta
  d.desce(200000); expect(sobe(200000, t => t !== 200800) - 200800).toBeGreaterThanOrEqual(1000);
});
