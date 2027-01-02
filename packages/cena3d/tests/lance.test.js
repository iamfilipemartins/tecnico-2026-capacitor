// O lance no próprio campinho (src/lance.ts): o gol ou a grande chance nasce do jogo que está rolando. Ninguém que a câmera mostra salta
// de lugar nem corre mais do que uma pessoa, a bola entra onde o roteiro diz, e o jogo segue do ponto em que a chance acabou.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {Vector3} from "three";
import {beforeAll, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";
import {criarLance} from "../src/lance.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const v = new Vector3(), DT = 1000 / 60, l = [];
let A, R, saltos = [], bola = [], corre = 0, cortes = [];
beforeAll(async () => {
  A = await import("@jogo/motor/aovivo"); R = A.ritmoDoCampo({}); const C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  // numa delas, um escanteio logo depois de o goleiro se jogar; na outra, a bola está com quem começa a jogada, mas lá atrás
  for (const semente of process.env.SEMENTE ? [+process.env.SEMENTE] : [11, 17]) {
  aSorte(semente); const G = C.novaCarreira(BASE, "TEM", false), vv = Object.assign(A.novoAoVivo(), {chances: true, deixas: true, encena: () => true}); setG(G); G.rep = C.REPLAY_CHANCES;
  for (let jogos = 0; jogos < 7;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
    jogos++; A.iniciarAoVivo(vv); const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, numero: () => 9})), {jogo} = campo; vv.onde = () => new Map([...jogo.gente.values()].map(g => [g.id, [g.x, g.z]]));
    let t = 0, prox = 0, era = null, voltas = 0, vista = "", foi = null, levou = null, at = null, b0 = null, c0 = null; const antes = new Map(), esquece = () => { antes.clear(); b0 = c0 = null; };
    while (G.partida && (G.partida.min < 90 || A.festa(vv, t))) {
      if (++voltas > 40000) throw new Error(`preso aos ${G.partida.min}': ${JSON.stringify([vv.pausa, A.etapaDaFesta(vv, t), campo.lance, campo.jogo.fase])}`);
      t += DT; if (t >= prox) { prox = t + A.msPorMinuto(G); A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (!G.partida) break; }
      // (o replay curto não interessa aqui)
      if (A.cenaNaTela(vv, t)) A.pularFesta(vv, t); const d = A.deixa(vv, t), c = vv.gol?.campo, na = (d && c) || A.encenando(vv, t) || null, m = G.partida.min, T = A.partidaNaTela(G, vv, t);
      const acabou = !na && foi ? foi : null, voltou = !!acabou && !acabou.chance, seguiu = !!acabou && acabou.chance, chave = `${m}|${T.ev.length}`; foi = na ? {chance: !!vv.gol.chance} : null;
      if (era == null || (!na && (acabou || chave !== vista))) for (const {q, corte} of quadrosDaCena(G, T, m, era, voltou, seguiu)) { campo.jogada(q, corte || era == null); if (corte || era == null) { esquece(); if (acabou) cortes.push(acabou.chance); } era = q.lance; } vista = chave;
      if (d && c && levou !== d) { levou = d; campo.levaAte(d.inicio, d.dur / 1000 * R, c.rot, c.escreve); at = {rot: c.rot, chance: !!vv.gol.chance, t0: t, parada: d.inicio.parada}; l.push(at); }
      const caidos = [...jogo.gente.values()].filter(g => g.acao?.tipo === "defesa" && jogo.tempo - g.acao.t < 2); campo.passo(R / 60); campo.ouvir(); const x = campo.lance, dt = R / 60 * jogo.pressa; if (na && x?.s != null && x.rot !== c.rot) { A.mudaJogada(G, vv, x.rot); at.rot = x.rot; } if (na && x && !x.acabou) A.acertarLance(vv, c, x.s == null ? null : x.s * 1000 / R, t);
      if (!at) { esquece(); continue; } const p = jogo.noLance; if (x?.s != null && at.ini == null) { at.ini = t; at.caido = caidos.some(g => jogo.peca.ator(g.id) >= 0); } if (at.fim != null && t - at.fim > 400) { at.dono = jogo.dono?.l ?? jogo.posse; at = null; continue; }
      if (p && x.s >= x.tGol && !at.entrou) { at.entrou = p.bola(0); const so = criarLance(at.rot, false, () => 1); while (!so.prepara(50)); const [a, h, b] = so.noGol(campo.lance.s), k = at.rot.l === "h" ? 1 : -1; at.la = [k > 0 ? 100 - b : b, h, 32 + k * a]; at.suspense = A.emSuspense(vv, t + DT); }
      if (at.ini != null && !x && at.fim == null) { at.fim = t; }
      campo.camera.updateMatrixWorld(); for (const g of jogo.gente.values()) {
        const r = campo.corpo(g.id)?.raiz, a = antes.get(g.id), naTela = !!r?.visible && (v.copy(r.position).project(campo.camera), Math.abs(v.x) < 1 && Math.abs(v.y) < 1), X = r?.visible ? r.position.x : g.x, Z = r?.visible ? r.position.z : g.z;
        if (a?.naTela && naTela) { const s = Math.hypot(X - a.X, Z - a.Z), w = s / dt / M.corpo; if (s > 0.42 && w > 14) saltos.push([at.rot.jogada, g.s, x?.s, w, a.X, a.Z, X, Z, v.x, v.y, jogo.fase, t - at.t0]); else if (g.s !== "G") corre = Math.max(corre, w); } antes.set(g.id, {X, Z, naTela});
      }
      // (no tiro de meta, a que saiu fica lá fora e outra aparece na pequena área: não é um salto)
      const {x: bx, y: by, z: bz} = jogo.bola, outra = c0 === "fora" && jogo.fase === "saida"; c0 = jogo.fase; if (b0 && !outra && !(at.fim != null || x?.s == null)) { const s = Math.hypot(bx - b0[0], by - b0[1], bz - b0[2]); if (s / dt / M.corpo > 44) bola.push([at.rot.jogada, x.s, s]); } b0 = [bx, by, bz];
    }
    campo.livrar(); if (G.partida) A.pularParaOFim(G, vv);
  }
  }
}, 90000);

test("todo gol e toda grande chance começa no campinho, sem demorar", () => {
  expect(l.length).toBeGreaterThan(20); expect(l.some(x => x.chance) && l.some(x => !x.chance) && l.some(x => x.parada)).toBe(true);
  // (a bola parada pode ter de atravessar o campo antes: o escanteio de um time logo depois do do outro)
  for (const x of l) { expect(x.ini, x.rot.jogada).toBeDefined(); expect((x.ini - x.t0) * R / 1000, x.rot.jogada).toBeLessThan(x.parada === "pen" ? 13 + A.PENALTI_MS / 1000 : x.parada ? 17 : 14); }
  // (14 é o limite do relógio: aí vale a jogada mais próxima. É raro: uma falta bem na hora, por exemplo)
  const solta = l.filter(x => !x.parada); expect(solta.filter(x => (x.ini - x.t0) * R / 1000 > 12).length, "no limite").toBeLessThanOrEqual(Math.max(1, solta.length * 0.08));
  const e = l.filter(x => x.parada !== "pen").map(x => (x.ini - x.t0) / 1000).sort((a, b) => a - b); expect(e[e.length >> 1]).toBeLessThan(5.2);
});
test("ninguém salta de lugar nem corre mais do que uma pessoa, e a bola não salta", () => { expect(saltos).toEqual([]); expect(bola).toEqual([]); expect(corre).toBeLessThan(12.5); });
test("o lance espera o goleiro se levantar da defesa de antes", () => { expect(l.filter(x => x.caido).map(x => [x.rot.jogada, x.parada])).toEqual([]); });
test("a bola chega aonde o roteiro diz, e só daí a tela conta o que houve", () => {
  for (const x of l) { expect(x.entrou, x.rot.jogada).toBeDefined(); expect(Math.hypot(...x.la.map((q, i) => q - x.entrou[i])), x.rot.jogada).toBeLessThan(0.2); expect(x.suspense, x.rot.jogada).toBe(false); }
});
test("depois de um gol, a saída de bola; depois de uma chance perdida, o jogo segue sem corte, com a bola do outro time", () => {
  expect(cortes.length).toBeGreaterThan(5); expect(cortes.every(c => !c)).toBe(true);
  const perdidas = l.filter(x => x.chance && x.dono); expect(perdidas.length).toBeGreaterThan(5); expect(perdidas.filter(x => x.dono === x.rot.l).map(x => [x.rot.jogada, x.rot.fim])).toEqual([]);
});
