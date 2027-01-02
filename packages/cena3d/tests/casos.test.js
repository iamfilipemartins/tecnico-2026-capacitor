// Os cartões e as lesões no campinho: a falta acontece (quem a faz chega em quem está com a bola, e ele cai), o jogo para, o árbitro
// chega e mostra o cartão, o expulso deixa o campo, e a bola volta a rolar com a cobrança: ela parada no lugar, os adversários longe e o batedor. E a saída de bola: o relógio só anda quando ela sai do meio-campo.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {Vector3} from "three";
import {beforeAll, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";
import {CAMPINHO} from "@jogo/motor/campo";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const v = new Vector3(), pct = (l, f) => l.filter(f).length / l.length, FALTA = ["carrinho", "chegada", "tranco"];
let A, RITMO, casos = [], saidas = [], saltos = [], corre = [0], giro = 0;
beforeAll(async () => {
  A = await import("@jogo/motor/aovivo"); RITMO = A.ritmoDoCampo({}); const C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida, pendente} = await import("@jogo/motor/engine/rodada"), {MOT} = await import("@jogo/motor/engine/nucleo"), {BASE, setG} = await import("@jogo/motor/estado");
  aSorte(+(process.env.SEMENTE ?? 5)); const G = C.novaCarreira(BASE, "TEM", false), vv = Object.assign(A.novoAoVivo(), {casos: true, saidas: true}), mot = {...MOT}; setG(G); Object.assign(MOT, {amarelo: MOT.amarelo * 2.2, vermelho: MOT.vermelho * 5, lesao: MOT.lesao * 5});
  for (let jogos = 0; jogos < 7;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
    jogos++; A.iniciarAoVivo(vv); const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, todos: true, numero: () => 9})), {jogo} = campo; vv.noMeio = () => campo.noMeio;
    let t = 0, prox = 0, era = null, vista = "", agora = null, atual = null, c = null, saida = null; const antes = new Map();
    while (G.partida && (G.partida.min < 90 || A.casoNaTela(vv, t))) {
      t += 1000 / 60; const m0 = G.partida.min;
      if (t >= prox) { prox = t + A.msPorMinuto(G); A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (!G.partida || pendente(G)) break; }  // (sem goleiro, o relógio espera a troca: fica para o jogo seguinte)
      let f = A.festa(vv, t); const k = A.casoNaTela(vv, t), m = G.partida.min, T = A.partidaNaTela(G, vv, t), chave = m + "|" + T.ev.length; if (f && !k) A.pularFesta(vv, t);
      if (k) saida = null;  // um caso no minuto do gol vem depois da saída, e antes do minuto seguinte
      if (saida && m !== m0) { saidas.push({noMeio: saida.noMeio, saiu: !campo.noMeio, durou: t - saida.t0}); saida = null; }
      if (vista !== chave) { for (const x of quadrosDaCena(G, T, m, era, false)) { era = x.q.lance; campo.jogada(x.q, x.corte); if (x.corte) { antes.clear(); agora = null; if (era[0] === "s") saida = {t0: t, noMeio: campo.noMeio}; } } vista = chave; }
      if (k && k !== atual) { campo.ocorre(k, {falta: (k.falta - t) * RITMO / 1000, cartao: (k.cartao - k.falta) * RITMO / 1000, fim: (f.ate - k.cartao) * RITMO / 1000}); c = {...k, volta0: k.volta, volta: null}; casos.push(c); atual = k; }
      if (k?.cobra != null && c.cobra == null) { c.cobra = t; c.min = m; campo.cobra((f.ate - t) * RITMO / 1000); }
      if (!k && atual) { atual = null; c.fim = t; }
      if (k && campo.caso?.parou && c.parou == null) {
        const q = jogo.caso, {o, cai, faz} = q; A.houveCaso(vv, t); Object.assign(c, {parou: t, faz: faz?.id, cai: cai?.id, contato: faz && cai ? Math.hypot(faz.x - cai.x, faz.z - cai.z) / M.corpo : null, time: cai && cai.l !== o.l, l0: q.l, noCampo: o.x > 0 && o.x < 100}); }
      // no instante da batida: onde está a bola, onde estão os adversários e quem bateu
      const parado = k?.cobra != null && campo.caso && jogo.caso, passo = RITMO * jogo.pressa / 60; campo.passo(RITMO / 60);
      if (parado && parado.apito != null && c.apito == null) { const {bola: [x, z], bate, l} = parado; c.apito = t; c.naArea = Math.abs(z - 32) < CAMPINHO.area[1] / 2 && (c.l === "h" ? x : 100 - x) < CAMPINHO.area[0]; c.desvio = Math.hypot(jogo.bola.x - x, jogo.bola.z - z); const deles = f => Math.min(99, ...[...jogo.gente.values()].filter(g => g.l !== l && g.marca !== "vm" && f(g)).map(g => Math.hypot(g.x - x, g.z - z))), dele = g => g === parado.o || g === parado.cai || g === parado.faz; c.deles = deles(g => !dele(g)); c.culpado = deles(dele); c.atras = Math.hypot(bate.x - x, bate.z - z); c.batedor = bate.l; c.barreira = parado.barreira.length; c.aoGol = Math.hypot((l === "h" ? 100 : 0) - x, z - 32); campo.camera.updateMatrixWorld(); c.quadro = [[x, 0, z], [bate.x, 1, bate.z]].every(p => { v.set(...p).project(campo.camera); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; }); }
      // o expulso: quanto levou para sair, se a câmera foi com ele, e se já estava fora na batida
      if (jogo.caso?.o.embora && c.saiu == null) { const {o} = jogo.caso; campo.camera.updateMatrixWorld(); v.set(o.x, 1, o.z).project(campo.camera); (c.visto ??= []).push(Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95); if (campo.caso.saiu) { c.saiu = t; expect(A.expulsoSaiu(vv, t)).toBe(true); f = A.festa(vv, t); } }
      if (parado?.apito != null && c.fora == null) { c.fora = parado.o.z < 0 || parado.o.z > 64; }
      if (parado && !campo.caso) { c.bateu = t; c.v = Math.hypot(jogo.bola.x - parado.bola[0], jogo.bola.z - parado.bola[1]); expect(A.cobrouCaso(vv, t)).toBe(true); f = null; }
      const q = jogo.caso, b = jogo.bola, era0 = agora; agora = [b.x, b.y, b.z, jogo.fase];
      // a bola que saiu do campo fica lá, e outra vem
      if (era0 && !((jogo.fase === "saida" || jogo.fase === "morta") && (era0[3] === "fora" || Math.abs(era0[0] - 50) > 50 || Math.abs(era0[2] - 32) > 32))) { const s = Math.hypot(b.x - era0[0], b.z - era0[2]) / passo / M.corpo; if (s > 46) saltos.push([s, jogo.fase]); }
      if (q?.parou != null && c) {
        const u = jogo.tempo - q.parou; if (u > 0.55 && c.chao == null) { c.chao = q.cai ? !!q.cai.queda : null; if (q.cai) { campo.cena.updateMatrixWorld(true); campo.corpo(q.cai.id).ossos.cabeca.getWorldPosition(v); c.cabeca = v.y / M.corpo; } }
        // na hora do cartão: ele está na mão do árbitro, que está perto de quem o leva, e os dois na tela
        if (t >= k?.cartao && c.mao == null) {
          const mao = campo.cena.getObjectByName("cartao"); c.mao = mao.visible; c.cor = mao.material.color.getHexString(); c.perto = Math.hypot(jogo.juiz.x - q.o.x, jogo.juiz.z - q.o.z) / M.corpo; campo.camera.updateMatrixWorld();
          c.naTela = [[q.o.x, 1, q.o.z], c.mao ? mao.position.toArray() : [jogo.juiz.x, 1.8, jogo.juiz.z]].every(p => { v.set(...p).project(campo.camera); return Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.92; });
          v.set(q.o.x, 0.9, q.o.z); const de = campo.camera.position, D = de.distanceTo(v); c.livre = [...jogo.gente.values()].every(g => { if (g === q.o || g === q.cai) return true; const r = Math.hypot(de.x - q.o.x, de.z - q.o.z), ux = (de.x - q.o.x) / r, uz = (de.z - q.o.z) / r, a = (g.x - q.o.x) * ux + (g.z - q.o.z) * uz; return a < 0.3 || a > D - 1 || Math.abs((g.x - q.o.x) * -uz + (g.z - q.o.z) * ux) > 0.45; });
        }
      }
      if (!q && c && c.volta == null && c.parou != null && jogo.fase !== "morta" && jogo.fase !== "saida") c.volta = {t, l: jogo.posse, chao: [...jogo.gente.values()].filter(g => g.queda).length};
      for (const g of jogo.gente.values()) {
        const a = antes.get(g.id); v.set(g.x, 1, g.z).project(campo.camera); const naTela = Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
        if (a && naTela && a.naTela && !g.acao?.plano && !a.salto && q) { corre.push(Math.hypot(g.vx, g.vz) / g.e); const e = Math.abs(g.dir - a.dir) % (2 * Math.PI); giro = Math.max(giro, Math.min(e, 2 * Math.PI - e) / passo * 180 / Math.PI); }
        antes.set(g.id, {dir: g.dir, naTela, salto: !!g.acao?.plano});
      }
    }
    campo.livrar(); if (G.partida) A.pularParaOFim(G, vv);
  }
  Object.assign(MOT, mot);
}, 60000);

const cartoes = () => casos.filter(c => c.tipo !== "les"), faltas = () => casos.filter(c => FALTA.includes(c.jeito));
test("todo cartão e toda lesão acontecem: o jogo para, e quem sofre a falta (ou se machuca) cai", () => {
  expect(casos.length).toBeGreaterThan(30); expect(new Set(casos.map(c => c.jeito)).size).toBeGreaterThanOrEqual(6); expect(casos.filter(c => c.parou == null).map(c => c.jeito)).toEqual([]); expect(casos.every(c => c.noCampo)).toBe(true);
  // até a falta, o combinado (o goleiro pode estar longe da bola: um pouco mais)
  for (const c of casos) expect(c.parou - c.t0, c.jeito).toBeLessThan(A.CASO_MS.doGoleiro / RITMO + 800); expect(pct(casos, c => c.parou - c.t0 < A.CASO_MS.falta / RITMO + 800)).toBeGreaterThan(0.9);
  // quase sempre quem faz a falta chega mesmo no adversário; sem tempo para isso, cai quem está ao lado dele
  expect(faltas().length).toBeGreaterThan(15); expect(pct(faltas(), c => c.contato != null && c.contato < 2.2), "a falta acontece").toBeGreaterThan(0.75); expect(pct(faltas(), c => c.time)).toBeGreaterThan(0.9);
  const caem = casos.filter(c => c.cai != null); expect(caem.every(c => c.chao)).toBe(true); expect(Math.max(...caem.map(c => c.cabeca)), "a altura da cabeça (m)").toBeLessThan(0.75);
});
test("o árbitro mostra o cartão certo, perto de quem o leva, sem ninguém na frente da câmera; na lesão, não há cartão", () => {
  expect(cartoes().every(c => c.mao)).toBe(true); expect(casos.filter(c => c.tipo === "les").every(c => !c.mao)).toBe(true); expect(new Set(cartoes().filter(c => c.tipo === "am").map(c => c.cor)).size).toBe(1); expect(cartoes().some(c => c.tipo === "vm")).toBe(true);
  const amarelo = cartoes().find(c => c.tipo === "am").cor; expect(cartoes().filter(c => c.tipo === "vm").every(c => c.cor !== amarelo)).toBe(true);
  expect(pct(casos, c => c.perto < 5.5), "o árbitro perto").toBeGreaterThan(0.9); expect(pct(casos, c => c.naTela), "na tela").toBeGreaterThan(0.93); expect(pct(casos, c => c.livre), "à vista").toBeGreaterThan(0.93);
});
test("a falta é cobrada: a bola parada, fora da área de quem a fez, os adversários a 9,15 m, a barreira perto do gol, e o batedor na tela", () => {
  const l = cartoes(); expect(l.filter(c => c.bateu == null).length / l.length, "sem cobrança").toBeLessThan(0.05); const b = l.filter(c => c.bateu); expect(b.every(c => !c.naArea || c.volta0 === "meta")).toBe(true);
  expect(pct(b, c => c.desvio < 0.6), "a bola no lugar").toBeGreaterThan(0.93); expect(pct(b, c => c.deles > 7.9), "os adversários longe").toBeGreaterThan(0.88); expect(pct(b, c => c.culpado > 5.3), "e quem fez a falta, indo para longe").toBeGreaterThan(0.93); expect(pct(b, c => c.atras < 3.6), "o batedor atrás dela").toBeGreaterThan(0.93); expect(b.every(c => c.batedor === (c.volta0 === "meta" ? c.l : c.l === "h" ? "a" : "h"))).toBe(true); expect(pct(b, c => c.quadro), "na tela").toBeGreaterThan(0.9);
  for (const c of b) { expect(c.barreira > 0).toBe(c.volta0 !== "meta" && c.aoGol <= 34); expect(c.bateu - c.cobra, "da preparação à batida (ms)").toBeLessThan(A.CASO_MS.cobranca / RITMO + 50); }
  expect(b.reduce((s, c) => s + c.bateu - c.cobra, 0) / b.length, "em média (ms)").toBeLessThan(2700);
});
test("o expulso deixa o campo antes da cobrança, com a câmera nele", () => {
  const l = casos.filter(c => c.tipo === "vm" && c.bateu); expect(l.length).toBeGreaterThan(2); expect(l.every(c => c.saiu && c.fora && c.cobra >= c.saiu)).toBe(true); expect(casos.some(c => c.tipo !== "vm" && c.saiu)).toBe(false);
  for (const c of l) expect(c.saiu - c.parou, "da falta à saída (ms)").toBeLessThan((A.CASO_MS.cartao + A.CASO_MS.ler + A.CASO_MS.sair) / RITMO); expect(pct(l.flatMap(c => c.visto), x => x), "na tela").toBeGreaterThan(0.95);
});
test("depois, a bola volta a rolar com o time que sofreu a falta", () => {
  const l = casos.filter(c => c.volta); expect(l.length / casos.length).toBeGreaterThan(0.7); expect(pct(l, c => c.volta.l === c.l0)).toBeGreaterThan(0.95); for (const c of l) expect(c.volta.t - (c.fim ?? c.volta.t), "da volta do relógio à bola rolando (ms)").toBeLessThan(2600);
});
test("no caminho, ninguém corre ou vira mais do que uma pessoa, e a bola não salta", () => {
  expect(corre.reduce((a, b) => Math.max(a, b), 0), "a corrida (m/s)").toBeLessThan(9.5); expect(giro, "o giro (graus por segundo)").toBeLessThan(450); expect(saltos, "a bola saltou").toEqual([]);
});
test("o relógio só anda quando a bola sai do meio-campo: no começo de cada tempo e depois de um gol", () => {
  expect(saidas.length).toBeGreaterThan(15); for (const s of saidas) { expect(s.noMeio).toBe(true); expect(s.saiu, "ela já tinha saído").toBe(true); expect(s.durou).toBeGreaterThan(900); expect(s.durou).toBeLessThan(A.SAIDA_MAX_MS / RITMO + 700); }
});
