// O goleiro e quem chuta nele, em todas as jogadas de gol, chances e cobranças: ele vai na bola de salto (nunca deslizando de
// lado, em pé) e para o lado dela, quem a narração diz que foi enganado cai para o lado errado, os chutes entram em alturas diferentes, e cada batida tem o gesto dela.
import {joga} from "./joga.js";
import {describe, expect, test, vi} from "vitest";
import {CAMPO, JOGADAS_CHANCE, frasesComJogada, montarChance, montarCena, montarCobranca} from "@jogo/motor/replay";
import {MEDIDAS, vooDa} from "../src/cena.ts";
import {instante, prepararElenco} from "../src/elenco.ts";
import {CINTURA, chutando} from "../src/movimento.ts";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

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
  test("no gol, ele se joga para o lado da bola, e a mão passa perto dela; para o outro lado, só quando a narração diz", () => {
    const ENGANA = /:(ctr|desvio)\b|^pen:(desloca|meio|cav|parad)\b|\bdriG\b/, longe = []; let n = 0;
    for (const [i, f] of frasesComJogada().entries()) for (const sd of [i * 7 + 3, i * 7 + 34]) {
      const nome = `${f.jogada} ${sd}`, r = com(montarCena(f.jogada, sd, true)), {el, g, voo, s} = abre(r), p = el.plano; n++;
      expect(p.tipo, nome).not.toBe("olha"); if (ENGANA.test(f.jogada)) { if (p.tipo === "ponte") expect(p.erra, nome).toBe(true); continue; }
      expect(p.erra ?? false, nome).toBe(false); if (p.tipo === "ponte" && !f.jogada.startsWith("reb")) expect(Math.sign(voo.bola(r.salto?.bola ?? r.tGol)[0] - p.x0), nome).toBe(p.lado);
      // a mão mais perto da bola, e o corpo (do quadril à cabeça), que ela não atravessa
      if (f.jogada.startsWith("reb")) continue; let mao = 9, corpo = 9;
      for (let t = voo.chute + 0.02 / s; t <= Math.min(1, r.tGol + 0.1 / s); t += 0.008 / s) { const [x, z, h] = el.bola(t), m = instante(el, g, t); if (m.maos) for (const q of [m.maos.E, m.maos.D]) if (q[1] > 0.3) mao = Math.min(mao, Math.hypot(q[0][0] - x, q[0][1] - h, q[0][2] - z) / E); const d = m.postura.deita ?? 0, y = m.quadril?.[1] > 0.5 ? m.quadril[0] : 0.9; if (t < r.tGol) for (const k of [0, 0.25, 0.5]) corpo = Math.min(corpo, Math.hypot(m.x + Math.sin(d) * k * E - x, (y + Math.cos(d) * k) * E - h, m.y - z) / E); }
      longe.push(mao); expect(corpo, `${nome}: pelo corpo dele`).toBeGreaterThan(0.1);
    }
    expect(pct(longe, 0.5), "a mão, da bola (m)").toBeLessThan(0.6); expect(pct(longe, 0.95), "a mão de quem chega atrasado (m)").toBeLessThan(1.35); expect(n).toBeGreaterThan(200);
  });
  test("cara a cara, ele cai aos pés de quem chuta, e não fica de pé com as pernas abertas", () => {
    const l = frasesComJogada().filter(f => /x:saida\b/.test(f.jogada)); expect(l.length).toBeGreaterThan(3);
    for (const [i, f] of l.entries()) for (let sd = 1; sd <= 3; sd++) { const r = com(montarCena(f.jogada, i * 7 + sd, true)), {el, g, voo, s} = abre(r); expect(el.plano.tipo, f.jogada).toBe("ponte"); expect(Math.abs(instante(el, g, voo.chute + 0.55 / s).postura.deita ?? 0), f.jogada).toBeGreaterThan(1.2); }
  });
  test("no jogo, ele se joga em todo chute no gol ou rente a ele, e sai para socar (ou segurar) a bola alta", async () => {
    let tiro = null, b0 = null, n0 = 0, ac = null; const perto = [], altas = [];
    await joga(8, {quadro({jogo}, corte) {
      const c = jogo.contas.chutes, b = {...jogo.bola}; if (corte || c < n0) { tiro = ac = b0 = null; n0 = c; return; } if (c > n0) { tiro = {plano: null}; n0 = c; }
      for (const g of jogo.gente.values()) if (g.s === "G" && g.acao?.tipo === "defesa" && !jogo.noLance) {
        const {t, plano: {tipo}} = g.acao; if (tipo !== "soca" && tipo !== "segura") { if (tiro) tiro.plano = tipo; } else if (ac !== g.acao && jogo.tempo >= t - 0.02) { ac = g.acao; const d = jogo.defesa(g); altas.push(Math.hypot(d.x - b.x, d.z - b.z) / E); }
      }
      if (tiro && b0 && !jogo.noLance && (b.x > 99.7 || b.x < 0.3) && b0.x <= 99.7 && b0.x >= 0.3) { if (Math.abs(b.z - 32) < M.gol / 2 + 1.5 && b.y < M.trave + 0.8) perto.push(tiro.plano); tiro = null; } else if (tiro && jogo.fase !== "voo" && jogo.fase !== "arma") { if (tiro.plano) perto.push(tiro.plano); tiro = null; } b0 = b;  // (a que ele pega à frente da linha conta também)
    }});
    expect(perto.length).toBeGreaterThan(2); for (const p of perto) expect(["ponte", "empe"]).toContain(p); for (const d of altas) expect(d, "do corpo dele até a bola alta (m)").toBeLessThan(0.9);
  }, 60000);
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
