// Como um time perde a bola (src/perda.ts): sempre com um adversário na jogada, e com um companheiro para quem ela ia. Primeiro, o módulo
// sozinho; depois, partidas inteiras, como a tela joga.
import {joga} from "./joga.js";
import {beforeAll, describe, expect, test, vi} from "vitest";
import {ateAParte, escapada, ondePerde} from "../src/perda.ts";
import {criarJogo} from "../src/jogadas.ts";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {aSorte} from "./sorte.js";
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
  test("o goleiro quase nunca entrega um passe curto: só a bola longa, disputada no alto", () => {
    const meus = [alguem(58, 32)], deles = [alguem(52, 35.5)], nota = mais => ondePerde(situacao(meus, deles, mais)).nota; expect(nota({goleiro: true})).toBeGreaterThan(nota({}) + 1);
    const longe = {x: 10, aperto: 9}, alvo = [alguem(40, 34, "A")], marca = [alguem(41.5, 35, "D")]; expect(ondePerde(situacao(alvo, marca, {...longe, goleiro: true}))?.jeito).toBe("aerea");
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
  await joga(21, {quadro({jogo}, cortou) {
    const {bola, fase, dono} = jogo, gente = [...jogo.gente.values()]; if (cortou || jogo.noLance || jogo.caso) { v = b = tem = null; return; } quadros++; if (jogo.perda) jeitos.add(jogo.perda);
    if (b && fase === "voo" && b.fase === "voo") { const s = Math.hypot(bola.x - b.x, bola.z - b.z) / (jogo.tempo - b.t || 1); if (s > 44) saltos.push(s); } b = {x: bola.x, z: bola.z, t: jogo.tempo, fase};
    // de quem passa até quem fica com ela
    if (fase === "arma" && dono) v = {de: dono, l: dono.l, x: bola.x, z: bola.z, aperto: Math.min(...gente.filter(g => g.l !== dono.l).map(g => Math.hypot(g.x - bola.x, g.z - bola.z)))};
    else if (fase === "voo" && v && !v.para && dono) { v.para = dono; v.x = bola.x; v.z = bola.z; }
    else if (v?.para && fase !== "voo") {
      if (dono && dono === v.para && dono.l !== v.l && v.de.s !== "G" && dono.s !== "G" && PASSE(jogo.perda)) {  // (o goleiro que sai num cruzamento e o pega não conta)
        const meus = gente.filter(g => g.l === v.l && g !== v.de), n = Math.hypot(bola.x - v.x, bola.z - v.z) || 1, ux = (bola.x - v.x) / n, uz = (bola.z - v.z) / n; perdas.push({jeito: jogo.perda, n, aperto: v.aperto, perto: Math.min(...meus.map(g => Math.hypot(g.x - bola.x, g.z - bola.z))), adiante: Math.min(99, ...meus.map(g => { const k = (g.x - bola.x) * ux + (g.z - bola.z) * uz; return k > 0 && k < 24 ? Math.abs((g.x - bola.x) * uz - (g.z - bola.z) * ux) - 0.25 * k : 99; }))}); } v = null;
    }
    if (dono && fase === "pe" && !jogo.deixa?.pronta) { if (tem?.dono !== dono) tem = {dono, t: jogo.tempo}; else if (jogo.tempo - tem.t > 2.5 && Math.hypot(dono.vx, dono.vz) < 0.5) parado++; }
  }});
}, 200000);
const parte = (l, f) => l.filter(f).length / l.length;
describe("partidas inteiras", () => {
  test("quem perde a bola num passe tocava para um companheiro: ela não vai no pé do adversário", () => {
    if (process.env.VER) console.log(perdas.map(p => `${p.jeito} ${p.n.toFixed(0)} ap ${p.aperto.toFixed(1)} perto ${p.perto.toFixed(1)} adiante ${p.adiante.toFixed(1)}`).join("\n"));
    expect(perdas.length).toBeGreaterThan(3); expect(parte(perdas, p => p.perto < 5 || p.adiante < 3 || p.jeito === "chutao"), "com um companheiro na jogada").toBeGreaterThan(0.8); /* (são poucas perdas: uma só não diz nada) */ expect(perdas.filter(p => p.jeito === "direto").length, "de presente").toBeLessThanOrEqual(Math.max(1, perdas.length * 0.08));
  });
  test("há mais de um jeito de perdê-la, ninguém fica parado à espera de quem a tome, e a bola não salta", () => { if (process.env.VER) console.log([...jeitos].join(), (parado / quadros).toFixed(5)); expect(jeitos.size).toBeGreaterThan(2); expect(parado / quadros).toBeLessThan(0.002); expect(saltos).toEqual([]); });
});

// a bola está com um time, com quem a tem livre, e vem aí um lance do outro: em vez de uma bola entregue de longe de todos, ele toca para um
// companheiro marcado, e é em cima deste que a bola se perde
test("antes de um lance do outro time, quem perde a bola tem alguém em cima", async () => {
  const A = await import("@jogo/motor/aovivo"), C = await import("@jogo/motor/comandos"), {quadroDoCampo, quadroVivo} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  aSorte(+(process.env.SEMENTE ?? 11)); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G); while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (G.partida) A.pularParaOFim(G, vv); A.iniciarAoVivo(vv); const P = minhaPartida(G), R = A.ritmoDoCampo({}), q = quadroVivo(G, P, quadroDoCampo(G, P, 1)), D = A.DEIXA_MS / 1000 * R;
  let n = 0, livre = 0, chegou = 0, demora = 0; for (let k = 0; k < 240; k++) {
    const jogo = criarJogo(M), l = k % 2 ? "h" : "a", outro = l === "h" ? "a" : "h", X = u => l === "h" ? u : W - u; jogo.quadro(q, true); const gente = [...jogo.gente.values()], meus = gente.filter(g => g.l === l && g.s !== "G"), deles = gente.filter(g => g.l === outro && g.s !== "G"), perto = g => Math.min(...deles.map(o => Math.hypot(o.x - g.x, o.z - g.z)));
    const leva = (lado, g, x, z) => { jogo.levaAte({l: lado, id: g.id, bola: [x, z], parada: null, gente: []}, D); let t = 0; for (; t < 9 && !jogo.deixa.pronta; t += 1 / 60) { jogo.passo(1 / 60 * jogo.pressa); olha?.(); } return t; }; let olha = null;
    const a = meus.filter(g => g.s !== "A")[k % 6]; leva(l, a, X(26 + k % 5 * 7), 14 + k % 7 * 6); if (jogo.dono !== a || perto(a) < 8) continue; n++;
    // o último de quem tinha a bola que a tocou, e o quanto ele estava apertado; a bola parada não conta
    let v = null, feito = false; olha = () => { const {fase, dono} = jogo; if (feito) return; if (fase === "arma" && dono?.l === l) v = {ap: perto(dono)}; else if (fase !== "voo" && dono?.l === l) v = null; else if (fase !== "voo" && dono?.l === outro) { feito = true; if (v && v.ap > 4) livre++; } };
    const b = deles[(k * 3 + 1) % deles.length]; demora += leva(outro, b, X(30 + k % 4 * 12), 12 + k % 5 * 10); if (jogo.dono === b) chegou++;
  }
  if (process.env.VER) console.log("livre", n, livre, chegou, (demora / n).toFixed(2)); expect(n).toBeGreaterThan(40); expect(livre / n).toBeLessThan(0.28); expect(chegou / n).toBeGreaterThan(0.85);
}, 60000);
