// A curva da bola: a que gira é empurrada para o lado, e por isso sai da reta pouco num chute forte e mais num com efeito, sempre menos
// de uns poucos metros; e fecha para o lado do pé de quem bate.
import {describe, expect, test} from "vitest";
import {EFEITO, JOGADAS, METRO, desvioDaCurva, montarCena} from "../../src/replay.ts";

// cada voo de uma cena: o que ele sai da reta (m, positivo para a esquerda de quem bate), a distância, o ângulo com que sai e quanto dura
const voos = r => r.arcos.map(([p, q]) => {
  const a = r.bola[p], z = r.bola[q], m = r.bola[(p + q) >> 1], dx = z[1] - a[1], dy = z[2] - a[2], n = Math.hypot(dx, dy) || 1, sai = ((m[1] - a[1]) * dy - (m[2] - a[2]) * dx) / n;
  return {sai: sai * METRO, n: n * METRO, angulo: Math.atan(4 * Math.abs(sai) / n) * 180 / Math.PI, T: (z[0] - a[0]) * r.dur / 1000, fim: a[0] >= Math.max(...r.toques) - 1e-3, de: a};
});
const todas = Object.values(JOGADAS).flatMap(l => l.flatMap(j => [1, 2, 3, 4].map(sd => ({j, r: montarCena(j, sd * 77, true)}))));
const doChute = nome => todas.filter(c => c.j.includes(nome)).flatMap(c => voos(c.r).filter(v => v.fim));

describe("a curva", () => {
  test("cresce com o tempo no ar: o dobro do tempo, quatro vezes mais longe da reta", () => {
    expect(desvioDaCurva(EFEITO.col, 0.8) * 4).toBeCloseTo(desvioDaCurva(EFEITO.col, 1.6)); expect(desvioDaCurva(EFEITO.bomba, 0.9)).toBeLessThan(0.15);
  });
  test("o chute colocado sai da reta menos de meio metro por segundo no ar; o com efeito, perto de 1 m; o forte, quase nada", () => {
    const col = doChute("x:col"), efeito = doChute("x:curva"), bomba = doChute("x:bomba");
    for (const v of col) { expect(Math.abs(v.sai)).toBeLessThan(1.1); expect(v.angulo, "o ângulo com que sai (graus)").toBeLessThan(10); }
    for (const v of col.filter(v => v.n < 18)) { expect(Math.abs(v.sai)).toBeGreaterThan(0.09); expect(Math.abs(v.sai)).toBeLessThan(0.6); }
    for (const v of efeito) { expect(Math.abs(v.sai)).toBeGreaterThan(0.8); expect(Math.abs(v.sai)).toBeLessThan(1.15); expect(v.angulo).toBeLessThan(10); }
    for (const v of bomba) expect(Math.abs(v.sai)).toBeLessThan(0.25);
  });
  test("na falta com efeito, de 0,6 a 0,9 m; no cruzamento, até uns 2 m", () => {
    for (const v of ["fal:ang", "fal:cima", "fal:efeito"]) for (const x of doChute(v)) { expect(Math.abs(x.sai), v).toBeGreaterThan(0.6); expect(Math.abs(x.sai), v).toBeLessThan(0.95); expect(x.angulo, v).toBeLessThan(10); }
    for (const c of todas) for (const v of voos(c.r)) expect(Math.abs(v.sai), c.j).toBeLessThan(2.3);
  });
});
