// O goleiro e quem chuta nele, em todas as jogadas de gol, chances e cobranças: ele vai na bola de salto (nunca deslizando de
// lado, em pé), quem é enganado cai para o lado errado, os chutes entram em alturas diferentes, e cada batida tem o gesto dela.
import {describe, expect, test} from "vitest";
import {CAMPO, JOGADAS_CHANCE, frasesComJogada, montarChance, montarCena, montarCobranca} from "@jogo/motor/replay";
import {MEDIDAS, vooDa} from "../src/cena.ts";
import {instante, prepararElenco} from "../src/elenco.ts";
import {CINTURA, chutando} from "../src/movimento.ts";

const E = MEDIDAS.corpo, com = c => ({...c, i: 1, l: "h"}), VARIAS = ["ang", "alto", "meio", "desloca", "firme", "parad", "cav", "quase", "dist"];
const gols = frasesComJogada().map((f, i) => com(montarCena(f.jogada, i + 3, true)));
const outras = [...Object.entries(JOGADAS_CHANCE).flatMap(([fim, l]) => [...l.txt, ...l.zag].map((j, i) => com(montarChance(j, fim, i + 5)))), ...["gol", "def", "trave", "fora"].flatMap(fim => VARIAS.map((v, i) => com(montarCobranca(fim, v, i + 1))))];
const abre = r => { const voo = vooDa(r), el = prepararElenco(r, E, voo); return {r, voo, el, g: r.atores.findIndex(a => a.papel === "g"), s: r.dur / 1000}; };
const noChao = m => Math.abs(m.postura.deita ?? 0) > 0.12 || (m.quadril?.[1] ?? 0) > 0.05;
const pct = (l, p) => [...l].sort((a, b) => a - b)[Math.floor(p * (l.length - 1))];

describe("o goleiro", () => {
  test("vai na bola de salto: em pé, ninguém desliza de lado", () => {
    const l = [...gols, ...outras].map(r => {
      const c = abre(r), {el, g, s} = c; let m = 0;
      for (let t = Math.max(0.1, c.voo.chute * s - 1); t < Math.min(s - 0.1, r.tGol * s + 0.6); t += 0.033) { const a = instante(el, g, t / s), b = instante(el, g, (t + 0.1) / s); if (!noChao(a)) m = Math.max(m, Math.abs(b.x - a.x) / 0.1 / E); }
      return m;
    });
    expect(pct(l, 1), "a mais rápida (m/s)").toBeLessThan(3.8); expect(pct(l, 0.95), "quase todas (m/s)").toBeLessThan(2.8);
  });
  test("na paradinha, ele pula antes do chute, para um lado, e a bola vai para o outro", () => {
    for (let sd = 1; sd <= 12; sd++) {
      const {r, voo, el, g} = abre(com(montarCobranca("gol", "parad", sd))), antes = instante(el, g, 0.02), chute = instante(el, g, voo.chute), fim = instante(el, g, r.tGol);
      expect(el.plano.tipo, `${sd}`).toBe("ponte"); expect(noChao(chute), `${sd}: no ar ou no chão quando a bola sai`).toBe(true);
      const caiu = fim.x - antes.x, bola = voo.bola(r.tGol)[0] - antes.x; expect(Math.abs(caiu) / E, `${sd}`).toBeGreaterThan(0.7); expect(Math.sign(caiu), `${sd}`).toBe(-Math.sign(bola));
    }
  });
  test("num pênalti, ele nunca fica em pé vendo a bola entrar no canto", () => {
    for (const v of VARIAS) for (let sd = 1; sd <= 6; sd++) { const {el} = abre(com(montarCobranca("gol", v, sd))); expect(["ponte", "encobre"], `${v} ${sd}`).toContain(el.plano.tipo); }
  });
});

describe("o chute", () => {
  test("os gols entram rasteiros, à meia altura e no alto, dos dois lados, dentro das traves", () => {
    const [p0, p1] = CAMPO.gol, l = gols.map(r => vooDa(r).bola(r.tGol)), h = l.map(b => (b[2] - MEDIDAS.bola) / E), parte = f => h.filter(f).length / h.length;
    expect(parte(x => x < 0.15), "rasteiros").toBeGreaterThan(0.2); expect(parte(x => x >= 0.15 && x < 1.2), "à meia altura").toBeGreaterThan(0.2); expect(parte(x => x >= 1.2), "no alto").toBeGreaterThan(0.06);
    expect(new Set(h.map(x => x.toFixed(2))).size, "alturas diferentes").toBeGreaterThan(20);
    for (const b of l) { expect(b[0]).toBeGreaterThan(p0 + MEDIDAS.bola * 0.5); expect(b[0]).toBeLessThan(p1 - MEDIDAS.bola * 0.5); }
  });
  test("cada batida tem o gesto dela: o passe é curto, a finalização não é um passe, e o lançamento vai por baixo da bola", () => {
    const jeitos = {};
    for (const r of [...gols, ...outras]) { const {el, voo} = abre(r); el.atores.forEach((a, i) => { if (r.atores[i].papel !== "g") for (const q of a.toques) if (q.tipo === "chute") { jeitos[q.jeito] = (jeitos[q.jeito] || 0) + 1; if (Math.abs(q.s / el.dura - voo.chute) < 1e-3) expect(q.jeito, r.jogada).not.toBe("passe"); } }); }
    for (const k of ["passe", "chapa", "forte", "alto"]) expect(jeitos[k], k).toBeGreaterThan(5);
    // a perna que bate vai muito mais atrás no chute do que no passe
    const arma = j => chutando(CINTURA, -0.14, 1.6, true, j); expect(arma("forte").jD).toBeGreaterThan(arma("passe").jD * 1.4); expect(arma("forte").qD).toBeLessThan(arma("passe").qD - 0.2);
  });
});

test("a barreira fica ombro a ombro, e a bola passa por cima, ao lado ou por baixo dela, nunca por dentro de alguém", () => {
  for (const v of ["ang", "cima", "efeito", "baixo", "cantog", "cai", "quica"]) for (let sd = 1; sd <= 6; sd++) {
    const {r, voo, el} = abre(com(montarCena(`fal:${v}`, sd, true))), b = r.barreira.map(k => r.atores.findIndex(a => a.k === k)), x = b.map(i => instante(el, i, 0).x / E).sort((p, q) => p - q);
    for (let i = 1; i < x.length; i++) { expect(x[i] - x[i - 1], `${v} ${sd}`).toBeGreaterThan(0.6); expect(x[i] - x[i - 1], `${v} ${sd}`).toBeLessThan(1); }
    if (v !== "baixo") for (let t = voo.chute; t < r.tGol; t += 0.002) { const [bx, bz, bh] = voo.bola(t); if (bh / E < 1.95) for (const i of b) { const p = instante(el, i, t); expect(Math.hypot(p.x - bx, p.y - bz) / E, `${v} ${sd} ${t.toFixed(2)}`).toBeGreaterThan(0.45); } }
  }
});
