// As cenas das cobranças da disputa de pênaltis (src/replay.ts, montarCobranca): só o cobrador e o goleiro, os tempos andam
// para a frente, ninguém sai do campo, e a bola termina onde a cobrança diz: na rede, no goleiro, na trave ou fora.
import {beforeAll, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let R;
beforeAll(async () => { await motorNovo(); R = await import("../../src/replay.ts"); });

const JEITOS = {gol: ["desloca", "firme", "meio", "cav", "alto", "ang", "quase", "dist", "parad"], def: ["firme"], trave: ["desloca", "firme"], fora: ["firme", "alto"]};
test("cada cobrança fecha e termina como deve", () => {
  const [p0, p1] = R.CAMPO.gol;
  for (const [fim, jeitos] of Object.entries(JEITOS)) for (const v of jeitos) for (let sd = 1; sd <= 40; sd++) {
    const cena = R.montarCobranca(fim, v, sd * 7919), onde = `${fim} ${v} ${sd}`, {atores, bola, tGol, dur} = cena;
    expect(cena.fim, onde).toBe(fim);
    expect(atores.map(a => a.papel).sort(), onde).toEqual(["a", "g"]);
    expect(dur, onde).toBeGreaterThan(2600); expect(dur, onde).toBeLessThan(5900);
    expect(tGol, onde).toBeGreaterThan(0.3); expect(tGol, onde).toBeLessThan(0.8);
    for (const a of atores) for (let j = 0; j < a.q.length; j++) {
      const [t, x, y] = a.q[j];
      if (j) expect(t, onde).toBeGreaterThanOrEqual(a.q[j - 1][0]);
      expect(t, onde).toBeLessThanOrEqual(1);
      expect(x, onde).toBeGreaterThanOrEqual(1); expect(x, onde).toBeLessThanOrEqual(99);
      expect(y, onde).toBeGreaterThanOrEqual(a.papel === "g" ? 0.4 : 1.4); expect(y, onde).toBeLessThanOrEqual(R.CAMPO.fundo);
    }
    for (let j = 1; j < bola.length; j++) expect(bola[j][0], `${onde} bola`).toBeGreaterThanOrEqual(bola[j - 1][0]);
    // a bola sai da marca do pênalti
    expect(bola[0][1], onde).toBeCloseTo(50, 0); expect(bola[0][2], onde).toBeCloseTo(R.CAMPO.marca, 0);
    const naHora = R.quadroEm(cena, tGol).bola, f = bola[bola.length - 1];
    if (fim === "gol") {  // cruza a linha entre as traves e morre na rede
      expect(Math.abs(naHora[1]), onde).toBeLessThan(0.3); expect(naHora[0], onde).toBeGreaterThan(p0); expect(naHora[0], onde).toBeLessThan(p1);
      expect(f[2], onde).toBeLessThan(0); expect(f[2], onde).toBeGreaterThan(-R.CAMPO.rede);
      // do jeito que é desenhada (grande; menor dentro do gol), a bola não encosta nas traves e para no fundo do gol
      const {bola: rb, dentro} = R.DESENHO;
      expect(naHora[0] - rb, onde).toBeGreaterThan(p0); expect(naHora[0] + rb, onde).toBeLessThan(p1);
      expect(f[1] - rb * dentro, onde).toBeGreaterThan(p0); expect(f[1] + rb * dentro, onde).toBeLessThan(p1); expect(f[2], onde).toBeLessThan(-R.CAMPO.rede / 2);
      expect(R.estufaCena(cena)?.x, onde).toBeCloseTo(bola.find(p => p[0] > tGol + 1e-6)[1], 5);
    } else if (fim === "def") {  // para no goleiro, antes da linha, e volta para o campo
      const ig = atores.findIndex(a => a.papel === "g"), g = R.quadroEm(cena, tGol).atores[ig];
      expect(naHora[1], onde).toBeGreaterThan(0.5); expect(Math.hypot(g[0] - naHora[0], g[1] - naHora[1]), onde).toBeLessThan(3);
      expect(f[2], onde).toBeGreaterThan(2);
    } else if (fim === "trave") {  // bate numa das traves e volta
      expect(Math.min(Math.abs(naHora[0] - p0), Math.abs(naHora[0] - p1)), onde).toBeLessThan(0.3); expect(f[2], onde).toBeGreaterThan(5);
    } else {  // sai pela linha de fundo: ao lado do gol ou por cima dele
      expect(f[2], onde).toBeLessThan(-R.CAMPO.rede);
      if (v === "alto") expect(naHora[2], onde).toBeGreaterThan(1.1); else expect(naHora[0] < p0 - 1 || naHora[0] > p1 + 1, onde).toBe(true);
    }
    if (fim !== "gol") expect(R.estufaCena(cena), onde).toBeNull();
    // a mesma cobrança, a mesma cena
    expect(R.montarCobranca(fim, v, sd * 7919), onde).toEqual(cena);
  }
});
