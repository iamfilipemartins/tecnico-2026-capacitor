// As cenas andam na velocidade da vida real (src/replay.ts, "o tempo de verdade"): um segundo da cena é um segundo de jogo. Em
// todas as jogadas de gol, de grande chance e de pênalti, cada passe, cruzamento, lançamento e chute leva o tempo que levaria num
// jogo, e a bola que vai pelo ar sobe e cai na gravidade.
import {beforeAll, describe, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let R, cenas;
beforeAll(async () => {
  await motorNovo(); R = await import("../../src/replay.ts"); cenas = [];
  for (const sd of [3, 11, 57]) {
    for (const j of new Set(Object.values(R.JOGADAS).flat())) for (const b of [true, false]) cenas.push({onde: `${j} (${sd})`, fim: "gol", ...R.montarCena(j, sd, b)});
    for (const [fim, x] of Object.entries(R.JOGADAS_CHANCE)) for (const j of [...x.txt, ...x.zag]) cenas.push({onde: `${fim} ${j} (${sd})`, ...R.montarChance(j, fim, sd)});
  }
});
// as bolas soltas de uma cena, até o lance se decidir: de um toque ao seguinte
function voos(c) {
  const s = c.dur / 1000, ts = [...new Set([...c.toques, c.tGol])].sort((a, b) => a - b);
  return ts.slice(1).map((t, i) => {
    const de = ts[i], p = R.quadroEm(c, de).bola, q = R.quadroEm(c, t).bola, d = Math.hypot(p[0] - q[0], p[1] - q[1]) * R.METRO, T = (t - de) * s;
    return {c, de, ate: t, d, T, v: d / T, ultimo: i === ts.length - 2, alto: Math.max(0, ...c.bola.filter(b => b[0] > de + 1e-6 && b[0] < t - 1e-6).map(b => b[3])) * R.ALTURA};
  });
}
const chuteDe = c => c.jogada.match(/x:(\w+)/)?.[1] ?? c.jogada.split(":")[0];

describe("a velocidade de verdade", () => {
  test("cada chute vai na velocidade dele, e a cobertura e a cavadinha demoram o tempo de subir e cair", () => {
    let n = 0;
    for (const c of cenas) for (const v of voos(c).filter(v => v.ultimo && v.d > 4)) {
      const tipo = chuteDe(c), cob = tipo === "cob"; n++;
      if (cob || c.jogada === "pen:cav") { expect(v.T, c.onde).toBeGreaterThan(1.05); expect(v.T, c.onde).toBeLessThan(1.55); expect(v.alto, c.onde).toBeGreaterThan(2.2); continue; }
      // o chute que sai de um drible ou de um domínio começa a contar no toque anterior: pode parecer mais lento, nunca mais rápido
      expect(v.v, c.onde).toBeLessThan(30.5); if (tipo === "cab") expect(v.v, c.onde).toBeLessThan(15.5);
      if (tipo === "bomba") expect(v.v, c.onde).toBeGreaterThan(25);
      if (tipo === "pen") { expect(v.T, c.onde).toBeGreaterThan(0.4); expect(v.T, c.onde).toBeLessThan(0.66); }
    }
    expect(n).toBeGreaterThan(300);
  });
  test("lançamentos, cruzamentos e escanteios ficam no ar o tempo de uma bola de verdade", () => {
    // a primeira bola pelo alto de cada jogada: a distância (m) e o tempo no ar (s)
    const faixa = {"pas:lanca:": [1.7, 2.25], "pas:lanca40:": [2.15, 2.5], "pas:vira:": [2.35, 2.75], "cruz:ponta:A": [1.45, 1.85], "cruz:esc:A": [1.5, 2], "cruz:fal:A": [1.4, 1.85]}, vistos = new Set();
    for (const c of cenas) for (const [k, [a, b]] of Object.entries(faixa)) if (c.jogada.startsWith(k) && !/casq|curto/.test(c.jogada)) {
      const [i, j] = c.arcos[0], T = (c.bola[j][0] - c.bola[i][0]) * c.dur / 1000; vistos.add(k);
      expect(T, c.onde).toBeGreaterThan(a); expect(T, c.onde).toBeLessThan(b);
    }
    expect(vistos.size).toBe(Object.keys(faixa).length);
  });
  test("a bola rasteira não corre mais do que um passe forte", () => {
    let n = 0; for (const c of cenas) for (const v of voos(c)) if (!v.ultimo && v.alto < 0.2 && v.d > 3) { n++; expect(v.v, `${c.onde} em ${v.de}`).toBeLessThan(21.5); }
    expect(n).toBeGreaterThan(300);
  });
  test("o passe rasteiro sai forte e perde força na grama", () => {
    let n = 0; for (const c of cenas) for (const [i, j] of c.rolos) {
      const de = c.bola[i][0], ate = c.bola[j][0];
      const [a, b, d, e] = [0, 0.2, 0.8, 1].map(k => R.quadroEm(c, de + (ate - de) * k).bola), anda = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); n++;
      expect(anda(d, e), `${c.onde} em ${de}`).toBeLessThan(anda(a, b) * 0.85); expect(anda(d, e), `${c.onde} em ${de}`).toBeGreaterThan(anda(a, b) * 0.35);
    }
    expect(n).toBeGreaterThan(300);
  });
  test("pelo ar, a bola sobe e cai na gravidade, e quanto mais tempo no ar, mais alta", () => {
    let n = 0;
    for (const c of cenas) for (const [i, j] of c.arcos) {
      const a = c.bola[i], b = c.bola[j], m = c.bola[(i + j) / 2]; expect(m, c.onde).toBeDefined(); if (m[3] === 0 && b[3] === 0) continue;  // rasteira, com curva
      const T = (b[0] - a[0]) * c.dur / 1000, sobe = (m[3] - (a[3] + b[3]) / 2) * R.ALTURA, g = 8 * sobe / (T * T); n++;
      // a falta que cai atrás da barreira gira para a frente e cai mais; a de efeito, menos
      if (T > 0.35) { expect(g, `${c.onde} em ${a[0]}`).toBeGreaterThan(R.GRAVIDADE * (c.jogada.startsWith("fal") ? 0.55 : 0.9)); expect(g, `${c.onde} em ${a[0]}`).toBeLessThan(R.GRAVIDADE * (/fal/.test(c.jogada) ? 1.4 : 1.1)); }
    }
    expect(n).toBeGreaterThan(300);
  });
});
