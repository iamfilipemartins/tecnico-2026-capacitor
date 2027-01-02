// Os movimentos, quadro a quadro, no campinho ao vivo e nos replays: o pé de apoio não patina, nenhuma junta salta, ninguém
// corre, arranca ou vira mais do que uma pessoa consegue, e o pé encosta na bola em todo toque. Fora do salto do goleiro, que
// tem o corpo dele (src/goleiro.ts).
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {Vector3} from "three";
import {beforeAll, describe, expect, test} from "vitest";
import * as A from "@jogo/motor/aovivo";
import {quadrosDaCena} from "@jogo/motor/campo";
import * as C from "@jogo/motor/comandos";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {BASE, setG} from "@jogo/motor/estado";
import {JOGADAS_CHANCE, frasesComJogada, montarChance, montarCena, montarCobranca} from "@jogo/motor/replay";
import {MEDIDAS_CAMPO as M, criarCampo} from "../src/campo.ts";
import {MEDIDAS, vooDa} from "../src/cena.ts";
import {aparenciaDe} from "../src/aparencia.ts";
import {criarJogador} from "../src/corpo.ts";
import {instante, prepararElenco} from "../src/elenco.ts";
import {assentar, posar} from "../src/movimento.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";

const JUNTAS = ["coxaE", "joelhoE", "peE", "coxaD", "joelhoD", "peD", "ombroE", "ombroD", "cotoveloE", "cotoveloD", "coluna"], v = new Vector3(), LISO = {textura: null, calcao: "#111", meia: "#111", gola: "#111"};
const pct = (l, p) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(p * l.length))], volta = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };
// o ponto da sola em que o pé pisa e, para o toque, a distância da chuteira à bola (m)
const sola = (j, n, E) => { j.ossos[n].localToWorld(v.set(0, -0.08, 0.115)); return [v.x / E, v.y / E, v.z / E]; };
const folga = (j, pe, [x, y, z], raio, E) => { let m = 9; for (let k = -0.08; k <= 0.19; k += 0.03) { j.ossos[pe ? "peD" : "peE"].localToWorld(v.set(0, -0.03, k)); m = Math.min(m, Math.hypot(v.x - x, v.y - y, v.z - z)); } return Math.max(0, (m - raio) / E - 0.04); };
const naTela = (campo, g) => [0, 1.8 * M.corpo].some(y => { v.set(g.x, y, g.z).project(campo.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; });
const novas = () => ({tranco: [], estalos: 0, pernas: 0, apoio: [], junta: [], giro: [], v: [], ac: [], toque: [], bote: []});

function confere(P) {
  if (process.env.VER) console.log('NUM apoio', pct(P.apoio, 0.5).toFixed(3), pct(P.apoio, 0.9).toFixed(3), 'junta', pct(P.junta, 0.99).toFixed(1), pct(P.junta, 0.9995).toFixed(1), pct(P.junta, 1).toFixed(0), 'giro', pct(P.giro, 1).toFixed(0), 'v', pct(P.v, 1).toFixed(1), 'ac', pct(P.ac, 0.99).toFixed(1), 'toque', pct(P.toque, 0.95).toFixed(3), pct(P.toque, 1).toFixed(3));
  expect(P.apoio.length).toBeGreaterThan(5000); expect(P.toque.length).toBeGreaterThan(12);
  expect(pct(P.apoio, 0.9), "o pé de apoio (m/s)").toBeLessThan(0.22);  // (na corrida ele escorrega um pouco mais que no trote)
  expect(pct(P.junta, 0.99), "a junta mais rápida (rad/s)").toBeLessThan(16); expect(pct(P.junta, 0.9995), "a junta mais rápida (rad/s)").toBeLessThan(32); expect(pct(P.junta, 1), "salto de uma junta (rad/s)").toBeLessThan(62);
  expect(pct(P.giro, 1), "o giro do corpo (graus por segundo)").toBeLessThan(400);
  expect(pct(P.v, 1), "a corrida (m/s)").toBeLessThan(9); expect(pct(P.ac, 0.99), "a arrancada e a freada (m/s²)").toBeLessThan(13);
  expect(pct(P.toque, 1), "do pé à bola no passe, no chute e no domínio (m)").toBeLessThan(0.06); if (P.bote.length) expect(pct(P.bote, 1), "do pé à bola no bote (m)").toBeLessThan(0.1);
}

describe("o campinho", () => {
  const P = novas(), saltos = [];
  beforeAll(() => {
    aSorte(5); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G);
    while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (C.proximoPasso(G) === "jogo") A.pularParaOFim(G, vv);
    A.iniciarAoVivo(vv); const Pt = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, Pt, {proporcao: 1.5, sombra: 64, todos: true, numero: () => 9})), {jogo} = campo, antes = new Map(); let t = 0, era = null, vista = -1, bola = null, bote = -9;
    for (let k = 0; k < 150 && G.partida && G.partida.min < 90; k++) {
      if (vista !== G.partida.min) { vista = G.partida.min; for (const x of quadrosDaCena(G, Pt, vista, era, false)) { era = x.q.lance; campo.jogada(x.q, x.corte); if (x.corte) { antes.clear(); bola = null; } } }
      for (let s = 0; s < 15; s++) {
        campo.passo(1 / 60); campo.cena.updateMatrixWorld(true); const {x, y, z} = jogo.bola, agora = {p: [x, y, z], fase: jogo.fase, v: null};
        // longe de todos (e do gol), a bola não muda de velocidade de repente (no bote, o pé vai buscá-la longe do corpo)
        if (jogo.fase === "bote") bote = jogo.tempo;
        if (bola) { agora.v = [(x - bola.p[0]) * 60 / M.corpo, (z - bola.p[2]) * 60 / M.corpo]; const d = bola.v && bola.fase === agora.fase && !["fora", "maos"].includes(agora.fase) ? Math.hypot(agora.v[0] - bola.v[0], agora.v[1] - bola.v[1]) : 0; if (d > 3 && jogo.tempo - bote > 0.06 && x > 2 && x < 98 && [...jogo.gente.values()].every(g => Math.hypot((jogo.defesa(g) ?? g).x - x, (jogo.defesa(g) ?? g).z - z) / M.corpo > (jogo.defesa(g) ? 1.8 : 1.1) && !(g.toque && jogo.tempo - g.toque.t < 0.04))) saltos.push(`${agora.fase} ${d.toFixed(1)}`); }
        bola = agora;
        for (const g of jogo.gente.values()) {
          const c = campo.corpo(g.id); if (!c?.raiz.visible) { antes.delete(g.id); continue; }
          const pes = ["peE", "peD"].map(n => sola(c, n, M.corpo)), rot = JUNTAS.map(n => c.ossos[n].rotation.x), cur = {pes, rot, dir: g.dir, vx: g.vx, vz: g.vz, defesa: g.acao?.tipo === "defesa", maos: g.acao?.tipo === "segura", toque: g.toque, chao: g.passos.pes.map(p => p.chao), cena: !!jogo.noLance && jogo.noLance.ator(g.id) >= 0, perto: naTela(campo, g), x: g.x, z: g.z}, a = antes.get(g.id); antes.set(g.id, cur); if (!a || a.defesa || cur.defesa || a.maos || cur.maos) continue;
          // só quem está fora da tela pode ser posto em outro lugar
          if (Math.hypot(g.x - a.x, g.z - a.z) > 2) { if (cur.perto || a.perto) saltos.push(`${g.id} apareceu em outro lugar`); continue; }
          P.v.push(Math.hypot(g.vx, g.vz) / g.e); P.ac.push(Math.hypot(g.vx - a.vx, g.vz - a.vz) * 60 / g.e); P.giro.push(volta(g.dir, a.dir) * 60 * 180 / Math.PI); rot.forEach((r, i) => P.junta.push(Math.abs(r - a.rot[i]) * 60));
          // na tela e fora de um lance: a mudança da aceleração (m/s³) e os estalos do joelho (a velocidade dele muda mais de 14 rad/s de um quadro para o outro)
          cur.ac = [(g.vx - a.vx) * 60 / g.e, (g.vz - a.vz) * 60 / g.e]; cur.joelho = [1, 4].map(i => (rot[i] - a.rot[i]) * 60);
          if (a.ac && cur.perto && a.perto && !cur.cena && !a.cena && Math.hypot(g.vx, g.vz) / g.e < 9) { P.tranco.push(Math.hypot(cur.ac[0] - a.ac[0], cur.ac[1] - a.ac[1]) * 60); cur.joelho.forEach((w, i) => { P.pernas++; if (Math.abs(w - a.joelho[i]) > 14) P.estalos++; }); }
          for (const e of [0, 1]) if (cur.chao[e] && a.chao[e] && !(g.prox?.pe === e && g.prox.t - jogo.tempo < 0.24) && !(g.toque?.pe === e && jogo.tempo - g.toque.t < 0.24) && !(g.acao?.direita != null && +g.acao.direita === e)) P.apoio.push(Math.hypot(pes[e][0] - a.pes[e][0], pes[e][2] - a.pes[e][2]) * 60);
          if (g.toque && g.toque !== a.toque && jogo.tempo - g.toque.t < 1 / 60 + 1e-6) P.toque.push(folga(c, g.toque.pe, [g.toque.x, g.toque.y, g.toque.z], M.bola, M.corpo));
        }
      }
      t += A.MIN_MS + 9000; A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; Pt.pend.length = 0; } }
    }
    campo.livrar();
  }, 60000);
  test("os corpos se mexem como gente, e o pé encosta na bola", () => confere(P));
  test("ninguém arranca, freia ou vira de um quadro para o outro, e o joelho amortece a pisada", () => {
    const s = P.pernas / 60; if (process.env.VER) console.log("NUM tranco", pct(P.tranco, 0.9).toFixed(0), pct(P.tranco, 0.99).toFixed(0), "estalos", (P.estalos / s).toFixed(2), "em", s.toFixed(0), "s de perna");
    expect(s).toBeGreaterThan(250); expect(pct(P.tranco, 0.99), "a mudança da aceleração (m/s³)").toBeLessThan(150); expect(P.estalos / s, "estalos do joelho, por segundo e perna").toBeLessThan(0.7);
  });
  test("a bola só muda de velocidade no pé de alguém", () => expect(saltos).toEqual([]));
});

// com todos de 1,82 m, com o jogador mais baixo (1,63 m) e com o mais alto (2 m)
describe.each([1, 1.63 / 1.82, 2 / 1.82])("os replays (altura × %f)", alt => {
  const P = novas(), E = MEDIDAS.corpo * alt;
  beforeAll(() => {
    const cenas = [...frasesComJogada().map((f, i) => montarCena(f.jogada, i + 3, true)), ...Object.entries(JOGADAS_CHANCE).flatMap(([fim, l]) => [...l.txt, ...l.zag].map((q, i) => montarChance(q, fim, i + 5))), ...["gol", "def", "trave", "fora"].flatMap(fim => ["ang", "alto", "meio"].map((q, i) => montarCobranca(fim, q, i + 1)))].filter((_, i) => i % (alt === 1 ? 5 : 9) === 0);
    const j = criarJogador(aparenciaDe(1), LISO); j.raiz.scale.setScalar(E);
    const poe = m => { j.raiz.position.set(m.x, 0, m.y); j.raiz.rotation.y = m.dir; posar(j, m.postura, m.quadril, m.alt, m.solo?.[0]); if (m.solo) assentar(j, ...m.solo); j.raiz.updateMatrixWorld(true); };
    for (const r of cenas) {
      const el = prepararElenco(r, MEDIDAS.corpo, vooDa(r), r.atores.map(() => alt)), n = Math.round(el.dura * 60);
      el.atores.forEach((ator, i) => {
        let a = null; for (let k = 0; k <= n; k++) {
          const s = k / n * el.dura, m = instante(el, i, k / n), salta = r.atores[i].papel === "g" && k / n > Math.min(r.tGol - 0.9 / el.dura, (r.salto?.t ?? 1) - 0.3 / el.dura); if (salta) break; poe(m);
          const cur = {pes: ["peE", "peD"].map(o => sola(j, o, E)), rot: JUNTAS.map(o => j.ossos[o].rotation.x), dir: m.dir, x: m.x, y: m.y, v: null}; if (a) {
            cur.v = [(m.x - a.x) * 60 / MEDIDAS.corpo, (m.y - a.y) * 60 / MEDIDAS.corpo]; P.v.push(Math.hypot(...cur.v)); P.giro.push(volta(m.dir, a.dir) * 60 * 180 / Math.PI); if (a.v) P.ac.push(Math.hypot(cur.v[0] - a.v[0], cur.v[1] - a.v[1]) * 60);
            cur.rot.forEach((q, o) => P.junta.push(Math.abs(q - a.rot[o]) * 60));
            for (const e of [0, 1]) if (cur.pes[e][1] < 0.012 && a.pes[e][1] < 0.012 && !ator.toques.some(q => q.contato?.pe === e && Math.abs(s - q.s) < 0.24)) P.apoio.push(Math.hypot(cur.pes[e][0] - a.pes[e][0], cur.pes[e][2] - a.pes[e][2]) * 60);
          } a = cur;
        }
        for (const q of ator.toques) if (q.contato) { poe(instante(el, i, q.s / el.dura)); const [bx, bz, by] = el.bola(q.s / el.dura); P[q.tipo === "bote" ? "bote" : "toque"].push(folga(j, q.pe, [bx, by, bz], MEDIDAS.bola, E)); }
      });
    }
  }, 60000);
  test("os corpos se mexem como gente, e o pé encosta na bola", () => confere(P));
});
