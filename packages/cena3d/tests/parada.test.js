// A bola parada no meio do jogo (src/parada.ts e jogadas.ts): lateral com as mãos, escanteio e falta comum, cobrados em uns 2 s. Se um lance do
// motor vem aí, a cobrança acaba na hora.
import "../../motor/tests/sorte.js";  // a sorte que se repete, antes do motor
import {beforeAll, expect, test} from "vitest";
import * as A from "@jogo/motor/aovivo";
import * as C from "@jogo/motor/comandos";
import {CAMPINHO, quadroDoCampo, quadroVivo} from "@jogo/motor/campo";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {BASE, setG} from "@jogo/motor/estado";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {criarJogo} from "../src/jogadas.ts";
import {TEMPO, arremesso, cabeFalta, canto, naArea} from "../src/parada.ts";

const {larg: W, alt: H} = CAMPINHO, DT = 1 / 60, partidas = [], l = [], cortadas = []; let saltos = [], tempo = 0, parado = 0;
// o que a câmera não mostra, com ela em cima da bola
const fora = (b, x, z) => Math.max(0, Math.min(1, (Math.max(Math.abs(x - b.x) - 13, Math.abs(z - b.z) - 13) - 5.5) / 6));
beforeAll(() => {
  globalThis.reiniciarSorte(9); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G);
  let agora = 0;
  for (let n = 0; n < 12;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; } n++; A.iniciarAoVivo(vv); const P = minhaPartida(G), q = []; partidas.push(q);
    for (let k = 0, v = -1; k < 400 && G.partida && G.partida.min < 88; k++) { if (v !== G.partida.min) { v = G.partida.min; q.push(quadroVivo(G, P, quadroDoCampo(G, P, v))); } A.passo(G, vv, agora += 10000); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } } if (G.partida) A.pularParaOFim(G, vv);
  }
  for (let volta = 0; volta < 2; volta++) for (const [n, q] of partidas.entries()) {
    const jogo = criarJogo(M, (x, z) => fora(jogo.bola, x, z)); let p = null, b = null, corta = 0;
    q.forEach((x, i) => {
      jogo.quadro(x, !i);
      for (let t = 0; t < A.MIN_MS / 1000 * A.ritmoDoCampo({}); t += DT) {
        jogo.passo(DT); tempo += DT; const a = jogo.parada, B = jogo.bola; if (a) parado += DT;
        if (a && (!p || p.a !== a)) { p = {a, tipo: a.tipo, l: a.l, t0: jogo.tempo, x: B.x, z: B.z, alto: 0, apito: jogo.barulhos.some(k => k.tipo === "falta")}; l.push(p); }
        if (a) { p.alto = Math.max(p.alto, B.y); p.fim = {x: B.x, z: B.z}; p.perto = a.bate ? Math.hypot(a.bate.x - B.x, a.bate.z - B.z) : 9; p.deles = Math.min(...[...jogo.gente.values()].filter(g => g.l !== a.l && g.marca !== "vm").map(g => Math.hypot(g.x - B.x, g.z - B.z))); }
        else if (p && p.dura == null) { p.dura = jogo.tempo - p.t0; p.sai = jogo.posse; }
        jogo.barulhos.length = 0;
        if (b && Math.hypot(B.x - b.x, B.y - b.y, B.z - b.z) > 1.6 && !(a?.tipo === "esc" && a.vem) && b.fase !== "fora") saltos.push(`${b.fase} ${jogo.fase} ${Math.hypot(B.x - b.x, B.z - b.z).toFixed(1)}`); b = {...B, fase: jogo.fase};
        // na segunda vez, um lance do motor interrompe cada cobrança no meio (a da falta ele espera: ninguém cobra sem os adversários longe)
        if (volta && a && jogo.tempo - p.t0 > 0.3 + 0.3 * (corta % 5)) { corta++; const g = [...jogo.gente.values()].find(g => g.l === a.l && g.s === "M"); jogo.levaAte({l: a.l, id: g.id, bola: [W / 2, H / 2], parada: null, gente: []}, 2); cortadas.push(a.tipo === "fal" ? jogo.parada === a : jogo.parada == null && jogo.fase !== "morta"); p.dura = -1; for (let k = 0; k < (a.tipo === "fal" ? 560 : 200) && !jogo.deixa?.pronta; k++) jogo.passo(DT); cortadas.push(!!jogo.deixa?.pronta || jogo.dono?.l === a.l); jogo.quadro(x, true); b = null; p = null; }
      }
    });
  }
});
const inteiras = () => l.filter(p => p.dura > 0);

test("há laterais, escanteios e faltas comuns, e a cobrança é rápida", () => {
  const c = inteiras(); for (const t of ["lat", "esc", "fal"]) expect(c.filter(p => p.tipo === t).length, t).toBeGreaterThan(0);
  for (const p of c) expect(p.dura, p.tipo).toBeLessThan(TEMPO[p.tipo][1] + 1.1); expect(c.reduce((s, p) => s + p.dura, 0) / c.length, "em média (s)").toBeLessThan(3.3); expect(parado / tempo).toBeLessThan(0.2);
});
test("a bola volta com o time certo, de onde saiu, com os adversários longe", () => {
  const c = inteiras(); expect(c.filter(p => p.sai !== p.l)).toEqual([]);
  for (const p of c) { if (p.tipo === "lat") expect(Math.min(p.fim.z, H - p.fim.z), "na linha").toBeLessThan(1); if (p.tipo === "esc") expect(Math.hypot(p.fim.x - canto(p.l, p.fim.z)[0], p.fim.z - canto(p.l, p.fim.z)[1]), "no canto").toBeLessThan(0.5); }
  expect(c.filter(p => p.tipo === "lat" && p.alto > 1.7 * M.corpo).length, "com as mãos, acima da cabeça").toBeGreaterThan(0); expect(c.filter(p => p.deles > 2.5).length / c.length).toBeGreaterThan(0.85); expect(saltos).toEqual([]);
});
test("o árbitro apita a falta; o lateral e o escanteio, não", () => { for (const p of l) expect(p.apito, p.tipo).toBe(p.tipo === "fal"); });
test("se um lance vem aí, a cobrança acaba na hora (a da falta, não: ele espera), e a bola chega a ele", () => { expect(cortadas.length).toBeGreaterThan(8); expect(cortadas.filter(x => !x)).toEqual([]); });
test("os lugares: falta comum longe das áreas, todos dentro do campo, e o arremesso é curto", () => {
  expect([5, 15, 75, 95].some(cabeFalta)).toBe(false); expect(cabeFalta(50)).toBe(true); const gente = (x, n) => Array.from({length: n}, (_, i) => ({id: x * 100 + i, x, z: 10 + i * 5}));
  for (const s of ["h", "a"]) for (const lado of [-1, 1]) { const x = s === "h" ? 85 : 15, r = naArea(s, lado, gente(x, 6), gente(x + 1, 8)); expect(r.size).toBeGreaterThan(8); for (const [a, b] of r.values()) { expect(s === "h" ? W - a : a).toBeLessThan(20); expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(W); expect(Math.abs(b - H / 2)).toBeLessThan(14); } }
  for (const d of [2, 9, 20]) { const a = arremesso(d); expect(d / a.dur).toBeLessThan(20); expect(a.alto).toBeLessThan(2); }
});
