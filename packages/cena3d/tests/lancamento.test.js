// A bola pelo alto no campinho (lancamento.ts): a altura sai da distância, e não de quanto tempo quem recebe leva para chegar. Ela cai na
// gravidade, perde velocidade no caminho, quica cada vez mais baixo e rola. E no jogo inteiro: nada de bola pendurada, nem de salto dela.
import {joga} from "./joga.js";
import {beforeAll, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import * as L from "../src/lancamento.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const g = 9.81 * M.corpo, RB = M.bola, arco = (n, T, y1 = RB) => L.arcoDe(n, T, RB, y1, RB, g);

test("a altura e o ângulo vêm da distância, por mais que quem recebe demore", () => {
  for (const [n, teto] of [[18, 3], [26, 3.9], [35, 5.1], [45, 6.5], [60, 8.6], [85, 9]]) for (const mais of [0, 0.3, 0.8, 1.5, 4]) {
    const a = arco(n, L.tempoDaBola(n, L.minimo(n, L.NATURAL) + mais, L.ALTA)), onde = `${n} com ${mais} s a mais`;
    expect(L.alturaDe(a), onde).toBeLessThan(teto); expect(L.anguloDe(a), onde).toBeLessThan(34); expect(a.T, onde).toBeLessThanOrEqual(L.maximo(n) + 1e-9); expect(a.n1, onde).toBeLessThanOrEqual(L.ALCANCE + 1e-9);
  }
});
test("ela chega onde e quando tem de chegar, desce mais inclinada do que subiu, e cada quique é mais baixo", () => {
  for (const n of [14, 26, 40, 58, 80]) for (const k of [1, 1.2, 1.6]) {
    const a = arco(n, L.minimo(n, L.NATURAL) * k), onde = `${n} x${k}`; expect(L.noArco(a, 0)).toEqual([0, RB]); const [s, y] = L.noArco(a, a.T); expect(s, onde).toBeCloseTo(1, 6); expect(Math.abs(y - RB), onde).toBeLessThan(0.05);
    const [s0, y0] = L.noArco(a, 0.03), [s1, y1] = L.noArco(a, a.t1 - 0.03); expect((y1 - RB) / (a.n1 / n - s1), onde).toBeGreaterThan((y0 - RB) / s0);
    let antes = L.alturaDe(a), era = [0, RB], vel = 99; for (const [i, d] of a.pulos) { const t = L.noArco(a, i + d / 2)[1] - RB; expect(t, onde).toBeLessThan(antes * 0.5); antes = t; }
    for (let t = 1 / 60; t <= a.T; t += 1 / 60) { const q = L.noArco(a, t), v = (q[0] - era[0]) * n * 60; expect(v, onde).toBeLessThan(vel * 1.001 + 0.02); expect(v, onde).toBeGreaterThan(0); expect(Math.abs(q[1] - era[1]), onde).toBeLessThan(0.3); vel = v; era = q; }
  }
});

const altos = []; let pior = 0;
beforeAll(async () => {
  let antes = null, alta = null, para = null; await joga(3, {quadro({jogo}, corte) {
    // do pé até o toque seguinte (também o de cabeça, que a manda para outro): a altura e a distância de cada bola alta, com a bola rolando. E
    // ela nunca salta de um quadro para o outro (o chute que sai por cima do gol não é um passe)
    if (corte || (alta && jogo.dono !== para)) { if (!corte) antes = null; alta = null; } para = jogo.dono; if (corte) antes = null; const b = jogo.bola, voa = jogo.fase === "voo" && !jogo.noLance; if (voa && antes?.voa) pior = Math.max(pior, Math.hypot(b.x - antes.x, b.y - antes.y, b.z - antes.z) / jogo.pressa);
    if (voa) { alta ??= {x: b.x, z: b.z, m: 0}; alta.m = Math.max(alta.m, b.y); } if (alta && !voa) { if (alta.m > 1 && jogo.fase !== "fora") altos.push([Math.hypot(b.x - alta.x, b.z - alta.z), alta.m]); alta = null; } antes = {x: b.x, y: b.y, z: b.z, voa};
  }});
}, 90000);
if (process.env.VER) test("números", () => console.log(altos.length, pior.toFixed(2), altos.map(([d, m]) => `${d.toFixed(0)}:${m.toFixed(1)}`).join(" ")));
test("no jogo, a bola não fica pendurada", () => {
  expect(altos.length).toBeGreaterThan(12); expect(altos.some(([d]) => d > 30)).toBe(true); for (const [d, m] of altos) if (d > 12) expect(m, `${d.toFixed(0)} de distância`).toBeLessThan(0.16 * Math.min(d, L.ALCANCE) + 1.6); expect(Math.max(...altos.map(a => a[1]))).toBeLessThan(9.5); expect(pior, "de um quadro para o outro").toBeLessThan(0.9);
});
