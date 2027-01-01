// Como um time perde a bola (src/perda.ts): sempre com um adversário na jogada, e com um companheiro para quem ela ia. Primeiro, o módulo
// sozinho; depois, partidas inteiras, como a tela joga.
import {joga} from "./joga.js";
import {beforeAll, describe, expect, test, vi} from "vitest";
import {ateAParte, escapada, ondePerde} from "../src/perda.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const alguem = (x, z, s = "M") => ({x, z, vx: 0, vz: 0, s}), demora = (g, x, z) => Math.hypot(g.x - x, g.z - z) / 6, W = 100, H = 64;
const situacao = (meus, deles, mais = {}) => ({x: 40, z: 32, espera: 0.36, meus, deles, demora, depois: g => [g.x, g.z], avanco: x => x, rasteira: n => 0.17 + n / 24, longa: n => 0.32 * Math.sqrt(n), grama: 0.9, aperto: 2.5, pressa: 0, custo: () => 0, sorte: () => 0, dentro: (x, z) => x > 2 && x < W - 2 && z > 1.5 && z < H - 1.5, ...mais});
describe("o módulo", () => {
  test("o passe é para um companheiro, e quem está perto do caminho chega antes dele", () => {
    const r = alguem(58, 32), o = alguem(52, 35.5), p = ondePerde(situacao([r], [o])); expect(p).toMatchObject({jeito: "corte", quem: o, alvo: r}); expect(p.px).toBeGreaterThan(43); expect(p.px).toBeLessThan(58); expect(Math.abs(p.pz - 32)).toBeLessThan(0.01);
    expect(demora(o, p.px, p.pz) - 0.36).toBeLessThanOrEqual(p.dur + 1e-6);
  });
  test("sem adversário por perto, ninguém entrega a bola; nem sem companheiro", () => {
    expect(ondePerde(situacao([alguem(52, 30)], [alguem(80, 60), alguem(20, 5)]))).toBeNull(); expect(ondePerde(situacao([], [alguem(50, 32)]))).toBeNull();
  });
  test("livre, o passe cortado vale menos: melhor esperar alguém apertar", () => {
    const meus = [alguem(58, 32)], deles = [alguem(52, 35.5)], nota = aperto => ondePerde(situacao(meus, deles, {aperto})).nota; expect(nota(9)).toBeGreaterThan(nota(2.5) + 0.4);
  });
  test("o chutão só sai apertado, e do próprio campo", () => {
    const deles = [alguem(48, 30, "D")], q = mais => ondePerde(situacao([], deles, {x: 16, ...mais})); expect(q({})?.jeito).toBe("chutao"); expect(q({aperto: 8})).toBeNull(); expect(q({x: 62})).toBeNull();
  });
  test("a bola perde força no caminho, e o domínio ruim escapa para o lado de quem aperta", () => {
    expect(ateAParte(0.5, 1, 0.9)).toBeLessThan(0.5); expect(ateAParte(1 - 1e-9, 1, 0.9)).toBeCloseTo(1, 5); const [x, z] = escapada(50, 32, 1, 0, 50, 35, 2); expect(Math.hypot(x - 50, z - 32)).toBeCloseTo(2, 5); expect(z).toBeGreaterThan(32.5);
  });
});

// (o bote, o domínio ruim e a bola para fora não são passe)
const perdas = [], saltos = [], jeitos = new Set(), PASSE = j => !["desarme", "dominio", "drible", "fora"].includes(j); let parado = 0, quadros = 0;
beforeAll(async () => {
  let v = null, b = null, tem = null;
  await joga(5, {quadro({jogo}, cortou) {
    const {bola, fase, dono} = jogo, gente = [...jogo.gente.values()]; if (cortou || jogo.noLance || jogo.caso) { v = b = tem = null; return; } quadros++; if (jogo.perda) jeitos.add(jogo.perda);
    if (b && fase === "voo" && b.fase === "voo") { const s = Math.hypot(bola.x - b.x, bola.z - b.z) / (jogo.tempo - b.t || 1); if (s > 44) saltos.push(s); } b = {x: bola.x, z: bola.z, t: jogo.tempo, fase};
    // de quem passa até quem fica com ela
    if (fase === "arma" && dono) v = {de: dono, l: dono.l, x: bola.x, z: bola.z, aperto: Math.min(...gente.filter(g => g.l !== dono.l).map(g => Math.hypot(g.x - bola.x, g.z - bola.z)))};
    else if (fase === "voo" && v && !v.para && dono) { v.para = dono; v.x = bola.x; v.z = bola.z; }
    else if (v?.para && fase !== "voo") {
      if (dono && dono === v.para && dono.l !== v.l && v.de.s !== "G" && PASSE(jogo.perda)) { const meus = gente.filter(g => g.l === v.l && g !== v.de), n = Math.hypot(bola.x - v.x, bola.z - v.z) || 1, ux = (bola.x - v.x) / n, uz = (bola.z - v.z) / n; perdas.push({jeito: jogo.perda, n, aperto: v.aperto, perto: Math.min(...meus.map(g => Math.hypot(g.x - bola.x, g.z - bola.z))), adiante: Math.min(99, ...meus.map(g => { const k = (g.x - bola.x) * ux + (g.z - bola.z) * uz; return k > 0 && k < 24 ? Math.abs((g.x - bola.x) * uz - (g.z - bola.z) * ux) - 0.25 * k : 99; }))}); } v = null;
    }
    if (dono && fase === "pe" && !jogo.deixa?.pronta) { if (tem?.dono !== dono) tem = {dono, t: jogo.tempo}; else if (jogo.tempo - tem.t > 2.5 && Math.hypot(dono.vx, dono.vz) < 0.5) parado++; }
  }});
}, 60000);
const parte = (l, f) => l.filter(f).length / l.length;
describe("partidas inteiras", () => {
  test("quem perde a bola num passe tocava para um companheiro: ela não vai no pé do adversário", () => {
    if (process.env.VER) console.log(perdas.map(p => `${p.jeito} ${p.n.toFixed(0)} ap ${p.aperto.toFixed(1)} perto ${p.perto.toFixed(1)} adiante ${p.adiante.toFixed(1)}`).join("\n"));
    expect(perdas.length).toBeGreaterThan(3); expect(parte(perdas, p => p.perto < 5 || p.adiante < 3 || p.jeito === "chutao"), "com um companheiro na jogada").toBeGreaterThan(0.8); expect(parte(perdas, p => p.jeito === "direto"), "de presente").toBeLessThan(0.08);
  });
  test("há mais de um jeito de perdê-la, ninguém fica parado à espera de quem a tome, e a bola não salta", () => { if (process.env.VER) console.log([...jeitos].join(), (parado / quadros).toFixed(5)); expect(jeitos.size).toBeGreaterThan(2); expect(parado / quadros).toBeLessThan(0.002); expect(saltos).toEqual([]); });
});
