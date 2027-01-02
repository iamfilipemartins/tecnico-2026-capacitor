// A deixa: antes da cena de um gol ou de uma grande chance, o campinho leva a bola até quem a começa, no lugar dela. Quando a
// cena abre, o time certo tem de estar com a bola, com o jogador certo; e, no caminho, ninguém que a câmera mostra corre mais do
// que uma pessoa, o pé encosta na bola em todo toque e ela não salta.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {Vector3} from "three";
import {beforeAll, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const v = new Vector3(), pct = (l, f) => l.filter(f).length / l.length;
let A, RITMO, cenas = [], tocou = [], saltos = [], corre = 0, giro = 0;
beforeAll(async () => {
  A = await import("@jogo/motor/aovivo"); RITMO = A.ritmoDoCampo({}); const C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  // (duas carreiras: numa só, um tiro de meta a mais ou a menos já muda as contas)
  for (const semente of process.env.SEMENTE ? [+process.env.SEMENTE] : [5, 7]) {
  aSorte(semente); const G = C.novaCarreira(BASE, "TEM", false), vv = Object.assign(A.novoAoVivo(), {chances: true, deixas: true}); setG(G); G.rep = C.REPLAY_CHANCES;
  for (let jogos = 0; jogos < 8;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
    jogos++; A.iniciarAoVivo(vv); const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, todos: true, numero: () => 9})), {jogo} = campo; vv.onde = () => new Map([...jogo.gente.values()].map(g => [g.id, [g.x, g.z]]));
    let t = 0, prox = 0, era = null, vista = -1, saiu = false, agora = null, cena = null; const antes = new Map();
    while (G.partida && G.partida.min < 90) {
      t += 1000 / 60;
      if (t >= prox) { prox = t + A.msPorMinuto(G); A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (!G.partida) break; }
      const d = A.deixa(vv, t), m = G.partida.min;
      if (A.cenaNaTela(vv, t)) {
        if (cena) { const {i} = cena, b = jogo.bola, q = i.id != null ? jogo.gente.get(i.id) : null; Object.assign(cena, {time: (jogo.dono?.l ?? jogo.posse) === i.l, dono: jogo.dono?.id === i.id, longe: q ? Math.hypot(q.x - i.bola[0], q.z - i.bola[1]) : 99, bola: Math.hypot(b.x - i.bola[0], b.z - i.bola[1]), durou: t - cena.t0, fase: jogo.fase, aviso: jogo.deixa.aviso}); cenas.push(cena); cena = null; }
        A.pularFesta(vv, t); saiu = true; continue;
      }
      if (vista !== m || saiu) { for (const x of quadrosDaCena(G, A.partidaNaTela(G, vv, t), m, era, saiu)) { era = x.q.lance; campo.jogada(x.q, x.corte); if (x.corte) { antes.clear(); agora = null; } } vista = m; saiu = false; }
      if (d && !cena) { cena = {i: d.inicio, t0: t, max: d.dur}; campo.levaAte(d.inicio, d.dur / 1000 * RITMO); antes.clear(); }
      const passo = RITMO * (d ? jogo.pressa : 1) / 60; campo.passo(RITMO / 60); if (!d) { if (A.festa(vv, t)) A.pularFesta(vv, t); agora = null; continue; }
      campo.cena.updateMatrixWorld(true); const {x, y, z} = jogo.bola, era0 = agora; agora = {p: [x, y, z], fase: jogo.fase};
      // no tiro de meta, a que saiu fica lá fora e outra aparece na pequena área: não é um salto
      if (era0 && !(era0.fase === "fora" && jogo.fase === "saida")) { const s = Math.hypot(x - era0.p[0], z - era0.p[2]) / passo / M.corpo; if (s > 43) saltos.push([s, jogo.fase]); }
      for (const g of jogo.gente.values()) {
        const c = campo.corpo(g.id), a = antes.get(g.id); v.set(g.x, 1, g.z).project(campo.camera); const naTela = Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
        if (a && naTela && a.naTela && !g.acao?.plano && !a.salto) { corre = Math.max(corre, Math.hypot(g.vx, g.vz) / g.e); const k = Math.abs(g.dir - a.dir) % (2 * Math.PI); giro = Math.max(giro, Math.min(k, 2 * Math.PI - k) / passo * 180 / Math.PI); }
        if (a && g.toque && g.toque !== a.toque && jogo.tempo - g.toque.t < 1 / 50) { let f = 9; const q = g.toque; for (let k = -0.08; k <= 0.19; k += 0.03) { c.ossos[q.pe ? "peD" : "peE"].localToWorld(v.set(0, -0.03, k)); f = Math.min(f, Math.hypot(v.x - q.x, v.y - q.y, v.z - q.z)); } tocou.push([Math.max(0, (f - M.bola) / M.corpo - 0.04), g.acao?.tipo ?? "conduz"]); }
        antes.set(g.id, {toque: g.toque, dir: g.dir, naTela, salto: !!g.acao?.plano});
      }
      if (campo.deixa?.pronta) A.abrirCena(vv, t);
    }
    campo.livrar(); if (G.partida) A.pularParaOFim(G, vv);
  }
  }
}, 90000);

test("quando a cena abre, a bola está com o time certo e com quem a começa, perto do lugar", () => {
  const l = cenas.filter(c => !c.i.parada); expect(l.length).toBeGreaterThan(20);
  // (é o caminho de reserva: no jogo, a jogada nasce de onde a bola está, e não há um lugar marcado. Ver lance.test.js)
  expect(pct(l, c => c.time), "o time").toBeGreaterThan(0.95); expect(pct(l, c => c.dono), "o jogador").toBeGreaterThan(0.9); expect(pct(l, c => c.dono && c.longe < 15), "o lugar").toBeGreaterThan(0.6);
});
test("na bola parada, a tela diz qual é antes de a cena abrir", () => {
  const l = cenas.filter(c => c.i.parada); expect(l.length).toBeGreaterThan(3); for (const c of l) expect(c.aviso).toBe(c.i.parada);
});
test("a deixa dura no máximo o combinado, e a cena abre antes quando a bola chega antes", () => {
  for (const c of cenas) { expect(c.max).toBe(Math.round(A.duraDeixa(c.i) / RITMO)); expect(c.durou).toBeLessThan(c.max + 40); } expect(cenas.some(c => c.durou < c.max * 0.85)).toBe(true);
});
test("um quadro sem tempo (o primeiro da tela) não estraga o corpo de ninguém", async () => {
  const C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE} = await import("@jogo/motor/estado");
  const G = C.novaCarreira(BASE, "TEM", false); while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (G.partida) A.pularParaOFim(G, A.novoAoVivo());
  const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, todos: true, numero: () => 9})), {jogo: j} = campo; for (const {q} of quadrosDaCena(G, P, 0, null)) campo.jogada(q, true);
  for (const dt of [0, 1 / 60, 0, 1 / 60, 1 / 60]) campo.passo(dt);
  campo.cena.updateMatrixWorld(true); for (const g of j.gente.values()) for (const o of ["cabeca", "peE", "peD"]) expect(campo.corpo(g.id).ossos[o].matrixWorld.elements.every(Number.isFinite), o).toBe(true); campo.livrar();
});
test("na tela, ninguém corre ou vira mais do que uma pessoa, o pé encosta na bola e ela não salta", () => {
  expect(corre, "a corrida (m/s)").toBeLessThan(9.5); expect(giro, "o giro (graus por segundo)").toBeLessThan(450);
  expect(tocou.length).toBeGreaterThan(40); expect(tocou.filter(([f, a]) => a !== "bote" && f > 0.08).length, "do pé à bola, mais de 8 cm").toBeLessThan(2); expect(Math.max(...tocou.map(([f]) => f)), "do pé à bola (m)").toBeLessThan(0.12); expect(saltos, "a bola saltou").toEqual([]);
});
