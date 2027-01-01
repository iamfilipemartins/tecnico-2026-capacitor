// Antes de um escanteio (ou de um lateral), a bola tem de sair do campo numa jogada que faça sentido: o time que vai cobrar
// ataca, e ela sai num desvio de quem defende, perto do gol dele. Aqui, só a lógica (src/jogadas.ts), em situações sorteadas: a
// bola em qualquer lugar, com qualquer time e em qualquer fase da jogada, para os dois lados do campo.
import "../../motor/tests/sorte.js";  // a sorte que se repete, antes do motor
import {beforeAll, expect, test} from "vitest";
import * as A from "@jogo/motor/aovivo";
import * as C from "@jogo/motor/comandos";
import {CAMPINHO, quadroDoCampo, quadroVivo} from "@jogo/motor/campo";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {BASE, setG} from "@jogo/motor/estado";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {criarJogo} from "../src/jogadas.ts";

const {larg: W, alt: H} = CAMPINHO, MEIO = H / 2, DT = 1 / 60, RITMO = A.ritmoDoCampo({}), quadros = [];
let sd; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, entre = (a, b) => a + (b - a) * r();
beforeAll(() => {
  globalThis.reiniciarSorte(+(process.env.SEMENTE ?? 7)); sd = 4801 + +(process.env.SEMENTE ?? 7);
  const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G); while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (G.partida) A.pularParaOFim(G, vv);
  A.iniciarAoVivo(vv); const P = minhaPartida(G);
  for (let k = 0, v = -1; k < 400 && G.partida && G.partida.min < 88; k++) { if (v !== G.partida.min) { v = G.partida.min; quadros.push(quadroVivo(G, P, quadroDoCampo(G, P, v))); } A.passo(G, vv, k * 10000); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } }
});
// o que a câmera não mostra, com ela em cima da bola (na tela, criarCampo a leva um pouco à frente)
const fora = (b, x, z) => Math.max(0, Math.min(1, (Math.max(Math.abs(x - b.x) - 13, Math.abs(z - b.z) - 13) - 5.5) / 6));
// n situações: uns segundos de jogo e, no meio dele, a deixa de uma bola parada
function situacoes(parada, n) {
  const l = [], dur = (parada === "esc" ? A.DEIXA_ESC_MS : A.DEIXA_MS) / 1000;
  for (let k = 0; k < n; k++) {
    const jogo = criarJogo(M, (x, z) => fora(jogo.bola, x, z)); let m = Math.floor(r() * (quadros.length - 26)), prox = 0.25; jogo.quadro(quadros[m], true); const antes = r() < 0.15 ? entre(0, 0.6) : entre(0.6, 6);
    for (let t = 0; t < antes; t += DT) { jogo.passo(DT); if (t >= prox) { prox += 0.25; jogo.quadro(quadros[++m], false); } }
    // quem está na cena da cobrança: quem cobra, dois do time dele e quatro da defesa
    const ataca = r() < 0.5 ? "h" : "a", lado = r() < 0.5 ? 1 : -1, av = x => ataca === "h" ? x : W - x, em = (u, z) => ({x: av(u), y: MEIO + lado * z}), usa = new Set();
    const quem = (time, setor) => { const t = [...jogo.gente.values()].filter(g => (g.l === ataca) === time && g.marca !== "vm" && !usa.has(g.id)), s = t.filter(g => setor.includes(g.s)), g = s[Math.floor(r() * s.length)] ?? t.find(g => g.s !== "G"); usa.add(g.id); return {id: g.id, l: g.l}; };
    const [cu, cz] = parada === "esc" ? [98.7, 31.1] : [82.5, 31], gente = [[1, "MA", cu - 3, cz - 1], [1, "A", 88, 3], [1, "MA", 80, 8], [0, "D", 82, 1], [0, "D", 93.5, 4.5], [0, "DM", 90, 20], [0, "G", 97.8, 1]].map(([t, s, u, z]) => ({...quem(!!t, s), ...em(u, z)})), b = em(cu, cz), d0 = jogo.dono, noCanto = jogo.parada?.tipo === "esc";
    const c = {k, u0: av(jogo.bola.x), com: d0 ? d0.l === ataca : null, saiu: null, desvio: null, longe: 0, ataque: 0, pulo: 0, corre: 0}; let chuta = null, b0 = {...jogo.bola}, f0 = jogo.fase; jogo.levaAte({l: ataca, id: gente[0].id, bola: [b.x, b.y], parada, gente}, dur); if (noCanto) b0 = {...jogo.bola};  // (o escanteio que estava para ser batido é com outra bola)
    for (let t = 0; t < dur * (parada === "esc" ? 1.4 : 1) && !jogo.deixa.pronta; t += DT * RITMO) {
      const passo = DT * RITMO * jogo.pressa; jogo.passo(passo); const {bola, dono, fase} = jogo; if (jogo.desvio) c.desvio = jogo.desvio; else if (jogo.posse === ataca) c.ataque = t;
      // quem defende bateu nela, e ela foi para trás: até onde
      if (fase === "arma" && dono.l !== ataca) chuta = {u: av(bola.x)}; else if (fase === "voo" && chuta && !jogo.desvio) { chuta.para ??= dono; if (chuta.para === dono) c.longe = Math.max(c.longe, av(bola.x) - chuta.u); else chuta = null; } else if (fase !== "voo") chuta = null;
      if (!(f0 === "fora" && fase !== "fora")) { const p = Math.hypot(bola.x - b0.x, bola.y - b0.y, bola.z - b0.z) / passo / M.corpo; if (p > c.pulo) { c.pulo = p; c.onde = `${f0} ${fase} ${c.desvio?.jeito} ${t.toFixed(2)}`; } } b0 = {...bola}; f0 = fase;
      // (o que se vê na tela inteira, com a câmera de verdade, é conferido em deixa.test.js)
      for (const g of jogo.gente.values()) if (!g.acao?.plano && Math.hypot(g.x - bola.x, g.z - bola.z) < 8) c.corre = Math.max(c.corre, Math.hypot(g.vx, g.vz) / g.e);
      if (c.saiu == null && c.desvio && (parada === "esc" ? av(bola.x) > W : (bola.z - MEIO) * lado > MEIO)) { c.saiu = t; c.z = (bola.z - MEIO) * lado; c.aviso = jogo.deixa.aviso; }
      if (c.saiu == null && jogo.deixa.aviso && dur - t > 0.25) c.cedo = true;
    }
    c.fim = jogo.deixa.aviso; if (c.desvio) { const g = jogo.gente.get(c.desvio.id); Object.assign(c, {defende: g.l !== ataca, s: g.s, u: av(c.desvio.x), dist: Math.hypot(av(c.desvio.x) - W, c.desvio.z - MEIO)}); }
    l.push(c);
  }
  return l;
}
const pct = (l, f) => l.filter(f).length / l.length;

test("o escanteio nasce de um ataque: quem defende desvia a bola perto do próprio gol, e ela sai do lado certo, a tempo", () => {
  const l = situacoes("esc", 200), com = l.filter(c => c.desvio); expect(pct(l, c => c.com === false), "a bola começa com a defesa").toBeGreaterThan(0.2);
  // (o campo é grande: do outro lado dele, ela não chega à área num chute só, e a jogada leva até 1,5 s a mais)
  expect(com.length / l.length, "há desvio").toBeGreaterThan(0.9); expect(pct(l, c => c.saiu != null), "saiu a tempo").toBeGreaterThan(0.88); expect(pct(l, c => c.saiu < 4.4), "em 4 s, mais ou menos").toBeGreaterThan(0.6); expect(pct(l.filter(c => c.com && c.u0 > 25), c => c.saiu < 4.4), "com a bola já no time certo, fora do próprio quarto do campo").toBeGreaterThan(0.9);
  // o último toque é da defesa, na área dela ou ao lado
  expect(com.filter(c => !c.defende || c.u < 72 || c.dist > 36)).toEqual([]); expect(com.filter(c => c.s === "G" && c.desvio.jeito !== "defesa")).toEqual([]);
  // ela sai pela linha de fundo, do lado da cobrança e fora do gol
  expect(l.filter(c => c.saiu != null && !(c.z > M.gol / 2 + 0.5 && c.z < MEIO))).toEqual([]);
  // ninguém manda a bola de longe para trás, contra o próprio gol
  expect(l.filter(c => c.longe > 28)).toEqual([]);
  for (const j of ["cruzamento", "chute", "cabeca", "defesa"]) expect(pct(com, c => c.desvio.jeito === j), j).toBeGreaterThan(0.04);
  // a tarja só depois de a bola sair (ou no fim do tempo), e a cena não abre sem ela
  expect(l.filter(c => c.cedo || c.fim !== "esc")).toEqual([]);
});
test("o lateral: quem marca corta pela linha do lado, e ninguém manda a bola de longe para trás", () => {
  const l = situacoes("lat", 120), com = l.filter(c => c.desvio); expect(pct(l, c => c.saiu != null)).toBeGreaterThan(0.35); expect(com.filter(c => !c.defende)).toEqual([]); expect(l.filter(c => c.longe > 28)).toEqual([]);
});
test("nessas jogadas, a bola não salta e ninguém corre mais do que uma pessoa", () => {
  const l = [...situacoes("esc", 60), ...situacoes("lat", 30)]; expect(l.filter(c => c.pulo > 46).map(c => `${c.pulo.toFixed(0)} m/s: ${c.onde}`), "a bola salta").toEqual([]); expect(Math.max(...l.map(c => c.corre)), "a corrida (m/s)").toBeLessThan(9.5);
});
