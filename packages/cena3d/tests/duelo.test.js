// O duelo no meio do jogo (src/duelo.ts) e as jogadas em que ele aparece: o drible desvia do marcador, sai para o lado livre, e a bola fica
// sempre com alguém do jogo.
import {expect, test} from "vitest";
import {DUELO, arrisca, finta, partes, saida} from "../src/duelo.ts";

const sorte = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

test("quem joga mais tenta os dribles difíceis mais vezes", () => {
  const conta = nivel => { const r = sorte(7), n = {}; for (let i = 0; i < 2000; i++) { const {tipo, dura} = finta(r, nivel); n[tipo] = (n[tipo] ?? 0) + 1; expect(dura).toBeGreaterThan(0.3); expect(dura).toBeLessThan(0.7); } return n; };
  const fraco = conta(-1), craque = conta(1); expect(craque.pedalada).toBeGreaterThan(fraco.pedalada * 3); expect(craque.elastico).toBeGreaterThan(fraco.elastico * 3); expect(craque.finta).toBeGreaterThan(200);
});
test("a bola sai ao lado do marcador, para onde há campo", () => {
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12, mx = 50 + Math.sin(a) * 2, mz = 30 + Math.cos(a) * 2, s = saida(50, 30, mx, mz, (x, z) => z), {dx, dz, ux, uz} = s;
    expect(Math.hypot(ux, uz)).toBeCloseTo(1, 5); expect(dx * ux + dz * uz, "passa por ele").toBeGreaterThan(2); expect(Math.abs(dx * uz - dz * ux), "ao lado dele").toBeGreaterThan(1.5);
    const o = saida(50, 30, mx, mz, (x, z) => -z); if (Math.abs(Math.sin(a)) > 0.2) expect(o.lado).toBe(-s.lado);
  }
});
test("cada um faz a sua parte, e perto do próprio gol ninguém arrisca", () => {
  const p = partes("corte", 1, 1.4, {lado: 1, ux: 1, uz: 0}, 0); expect(p.dele.marca).toBe(false); expect(p.marca.marca).toBe(true); expect(p.dele.s).toBe(1.4); expect(Math.abs(p.marca.l)).toBe(1);
  expect(arrisca(0.9, 1, 12)).toBe(0); expect(arrisca(0.9, 1, 60)).toBeGreaterThan(arrisca(0.9, -1, 60)); expect(arrisca(1, 1, 90)).toBeLessThanOrEqual(0.9); expect(DUELO.perto).toBeLessThan(DUELO.longe);
});
