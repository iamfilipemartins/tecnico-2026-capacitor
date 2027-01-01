// As jogadas com ideia (src/ideia.ts): de onde cada uma sai, quem corre e para onde. Depois, partidas inteiras: as ideias se completam, a jogada
// que chega ao meio do ataque acaba ali, e a bola anda para a frente.
import {joga} from "./joga.js";
import {beforeAll, describe, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {ESTILOS} from "../src/estilo.ts";
import {caminho, novaIdeia} from "../src/ideia.ts";
import {criarJogo} from "../src/jogadas.ts";
import {aSorte} from "./sorte.js";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const em = (x, z, s = "M") => ({x, z, s}), olha = (g, meus, deles, mais = {}) => novaIdeia({g, meus: [g, ...meus], deles, estilo: ESTILOS.equilibrado, t: 10, f: 1, avanco: x => x, linha: 80, meio: 32, larg: 64, sorte: () => 0.6, ...mais}), atras = [em(85, 20, "D"), em(85, 44, "D")];
describe("o módulo", () => {
  test("a tabela: ele toca para quem está ao lado, e corre para receber na frente do marcador", () => {
    const g = em(60, 32), r = em(64, 24, "A"), i = olha(g, [r], [em(63, 33, "D"), ...atras]); expect(i).toMatchObject({tipo: "tabela", com: g, para: r, depois: g}); expect(i.corre.quem).toBe(g); expect(i.corre.x).toBeGreaterThan(g.x + 4); expect(i.ate).toBeGreaterThan(10);
  });
  test("a ultrapassagem: o lateral passa por fora de quem tem a bola", () => {
    const g = em(62, 48), r = em(50, 55, "D"), i = olha(g, [r], [em(66, 46, "D"), ...atras]); expect(i).toMatchObject({tipo: "ultrapassagem", para: r, depois: null}); expect(i.corre.quem).toBe(r); expect(i.corre.x).toBeGreaterThan(g.x + 8); expect(i.corre.z).toBeGreaterThan(g.z + 6);
  });
  test("o pivô: o atacante vem buscar de costas, e um meia chega de frente", () => {
    const g = em(44, 32, "D"), a = em(62, 34, "A"), m = em(54, 28), i = olha(g, [a, m], atras, {estilo: {...ESTILOS.equilibrado, ideias: {...ESTILOS.equilibrado.ideias, tabela: 0, costas: 0}}}); expect(i).toMatchObject({tipo: "pivo", para: a, depois: m, vem: a}); expect(i.corre.x).toBeLessThan(a.x);
  });
  test("a virada: com o lado cheio, pelo meio, até quem está sozinho do outro", () => {
    const g = em(50, 54), m = em(44, 38), r = em(54, 8), deles = [em(56, 50), em(58, 58), em(54, 46), em(60, 52)], i = olha(g, [m, r], deles); expect(i).toMatchObject({tipo: "virada", para: m, depois: r});
  });
  test("com o caminho fechado, sem ninguém ou com o atacante impedido, não há ideia", () => {
    expect(olha(em(60, 32), [], atras)).toBeNull(); expect(olha(em(60, 32), [em(88, 32, "A")], atras)).toBeNull(); expect(caminho([em(50, 32.5)], 40, 32, 60, 32)).toBeCloseTo(0.5, 5); expect(caminho([em(70, 32)], 40, 32, 60, 32)).toBe(9);
  });
  test("cada estratégia tem as suas preferidas", () => { const {posse, retranca, ataque} = ESTILOS; expect(posse.ideias.tabela).toBeGreaterThan(retranca.ideias.tabela); expect(retranca.ideias.costas).toBeGreaterThan(posse.ideias.costas * 2); expect(ataque.ideias.ultrapassagem).toBeGreaterThan(posse.ideias.ultrapassagem); });
});

const W = 100, passes = [], tipos = {}; let feitas = 0;
beforeAll(async () => {
  let v = null, antes = null, era = null, tem = 0, quem = null;
  await joga(5, {quadro({jogo}, cortou) {
    const {bola, fase, dono, ideia} = jogo, av = (l, x) => l === "h" ? x : W - x; if (cortou || jogo.noLance || jogo.caso || jogo.parada) { v = antes = era = quem = null; return; }
    if (dono && fase !== "voo" && dono !== quem) { quem = dono; tem = jogo.tempo; }
    if (ideia !== antes) { if (ideia && ideia.com !== antes?.para) tipos[ideia.tipo] = (tipos[ideia.tipo] ?? 0) + 1; if (antes) era = {para: antes.para, t: jogo.tempo}; antes = ideia; }
    if (era && fase === "voo") { if (dono === era.para) feitas++; era = null; }
    if (fase === "arma" && dono) v = {de: dono, deixa: !!jogo.deixa, segura: jogo.tempo - tem}; else if (fase === "voo" && v && !v.para && dono && dono !== v.de) Object.assign(v, {para: dono, u0: av(dono.l, bola.x), z0: bola.z - 32, deixa: v.deixa || !!jogo.deixa});
    else if (v?.para && fase !== "voo") { if (dono === v.para && dono.l === v.de.l && v.de.s !== "G") passes.push({...v, u1: av(dono.l, bola.x), z1: bola.z - 32}); v = null; }
  }});
}, 60000);
const parte = (l, f) => l.filter(f).length / l.length;
describe("partidas inteiras", () => {
  test("as ideias aparecem, são várias, e boa parte delas sai", () => { if (process.env.VER) console.log(JSON.stringify(tipos), feitas, passes.length); expect(Object.keys(tipos).length).toBeGreaterThan(3); expect(feitas).toBeGreaterThan(8); });
  test("a bola anda: bem menos da metade dos passes vai para trás, e ela não fica muito tempo no pé", () => {
    const l = passes.filter(p => !p.deixa), s = l.map(p => p.segura).sort((a, b) => a - b); if (process.env.VER) console.log(l.length, parte(l, p => p.u1 < p.u0 - 4), s[s.length >> 1]); expect(l.length).toBeGreaterThan(40); expect(parte(l, p => p.u1 < p.u0 - 4)).toBeLessThan(0.4); expect(s[s.length >> 1]).toBeLessThan(1.5);
  });
});

// um atacante com a bola no meio do ataque, e um lance que começa com outro, lá na ponta: em vez de o atacante a tocar para trás, a defesa o
// trava (ou ela sai dali na jogada), e a sobra é de quem começa o lance
test("com a bola no meio do ataque, ela não volta para a ponta num passe", async () => {
  const A = await import("@jogo/motor/aovivo"), C = await import("@jogo/motor/comandos"), {quadroDoCampo, quadroVivo} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  aSorte(11); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G); while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (G.partida) A.pularParaOFim(G, vv); A.iniciarAoVivo(vv); const P = minhaPartida(G), R = A.ritmoDoCampo({}), q = quadroVivo(G, P, quadroDoCampo(G, P, 1));
  let n = 0, volta = 0, chegou = 0; for (let k = 0; k < 60; k++) {
    const jogo = criarJogo(M), l = k % 2 ? "h" : "a", lado = k % 4 < 2 ? 1 : -1, X = u => l === "h" ? u : W - u; jogo.quadro(q, true); const meus = [...jogo.gente.values()].filter(g => g.l === l), a = meus.filter(g => g.s === "A")[k % 3 % 2] ?? meus.at(-1), b = meus.filter(g => g.s === "D")[lado > 0 ? 0 : 3] ?? meus[1];
    const leva = (g, u, z) => { jogo.levaAte({l, id: g.id, bola: [X(u), 32 + z], parada: null, gente: []}, A.DEIXA_MS / 1000 * R); let de = null; for (let t = 0; t < 9 && !jogo.deixa.pronta; t += 1 / 60) { jogo.passo(1 / 60 * jogo.pressa); const {bola, fase, dono} = jogo, x = X(bola.x), z = bola.z - 32; if (g !== b) continue; if (fase === "arma" && dono?.l === l && x > 71 && Math.abs(z) < 17) de = dono; else if (fase === "pe" && de) { if (dono.l === l && dono !== de && (Math.abs(z) > 18 || x < 70) && jogo.posse === l && !tocou) volta++; de = null; } if (fase === "voo" && dono && dono.l !== l) tocou = true; else if (fase === "arma") tocou = false; } };
    let tocou = false; leva(a, 84 + k % 5, (k % 7 - 3) * 2); const {bola} = jogo; if (X(bola.x) < 74 || Math.abs(bola.z - 32) > 15 || jogo.dono?.l !== l) continue; n++; leva(b, 78, lado * 25); if (jogo.dono === b || jogo.dono?.id === b.id) chegou++;
  }
  if (process.env.VER) console.log("volta", n, volta, chegou); expect(n).toBeGreaterThan(25); expect(volta / n).toBeLessThan(0.15); expect(chegou / n).toBeGreaterThan(0.8);
}, 60000);

// a bola correndo, sem nenhum lance do motor no meio: cada posse passa por vários jogadores, e a parte de cada time continua a do motor
test("a posse passa por vários jogadores antes de se perder", async () => {
  const A = await import("@jogo/motor/aovivo"), C = await import("@jogo/motor/comandos"), {quadroDoCampo, quadroVivo} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  aSorte(11); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G); while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (G.partida) A.pularParaOFim(G, vv); A.iniciarAoVivo(vv); const P = minhaPartida(G), base = quadroVivo(G, P, quadroDoCampo(G, P, 1));
  const posses = []; let meu = 0, motor = 0, n = 0; for (let k = 0; k < 12; k++) {
    const jogo = criarJogo(M); let de = null, toques = 0, t0 = 0, quem = null; for (let t = 0; t < 70; t += 1 / 60) {
      // (o motor dá a bola a um time e ao outro, por uns 8 segundos: um pouco mais ou menos, para cada jogo ser diferente)
      const posse = Math.floor(t / (6.5 + k * 0.25) + k / 2) % 2 ? "a" : "h"; if (t === 0) jogo.quadro({...base, posse}, true); else if (Math.floor(t * 60) % 60 === 0) jogo.quadro({...base, posse}, false); jogo.passo(1 / 60); n++; meu += jogo.posse === "h" ? 1 : 0; motor += posse === "h" ? 1 : 0;
      const {dono, fase} = jogo; if (!dono || fase === "voo" || dono === quem) continue; if (dono.l !== de) { if (de && t - t0 > 2.5) posses.push(toques); de = dono.l; toques = 0; t0 = t; } quem = dono; toques++;
    }
  }
  const media = posses.reduce((s, x) => s + x, 0) / posses.length; if (process.env.VER) console.log("posses", posses.length, media.toFixed(2), posses.sort((a, b) => a - b).join(), (meu / n).toFixed(2), (motor / n).toFixed(2));
  expect(posses.length).toBeGreaterThan(20); expect(media).toBeGreaterThan(7); expect(parte(posses, x => x < 4)).toBeLessThan(0.12); expect(Math.abs(meu - motor) / n).toBeLessThan(0.1);
}, 60000);
