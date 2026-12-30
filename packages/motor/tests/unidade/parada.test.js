// O jogo para nas substituições (src/aovivo.ts), nas bases com o campinho ao vivo (ligado aqui, na base fictícia): o relógio
// espera a cena, as trocas do mesmo momento ficam numa parada só, um toque pula, e nada disso muda a partida.
import {beforeAll, describe, expect, test, vi} from "vitest";
import {motorNovo} from "../motor.js";
vi.mock("../../src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

let M, A, C, R, F;
beforeAll(async () => {
  M = await motorNovo();
  A = await import("../../src/aovivo.ts"); C = await import("../../src/comandos.ts"); R = await import("../../src/engine/rodada.ts"); F = await import("../../src/campo.ts");
});
// uma partida até o fim, com o relógio de uma tela; faz(…) a cada disparo; devolve os lances e as paradas
function partida(semente, {trocas = true, mexe = () => {}, faz = () => {}} = {}) {
  globalThis.reiniciarSorte(semente); const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; C.proximoPasso(G); const P = R.minhaPartida(G), vv = Object.assign(A.novoAoVivo(), {trocas}), rel = {t: 0}, paradas = []; mexe(G, vv); A.iniciarAoVivo(vv);
  for (let n = 0; n < 20000 && G.partida && G.partida.min < 90; n++) {
    const m0 = G.partida.min, tinha = A.parada(vv, rel.t); rel.t += 50; faz(G, vv, rel, P); const r = A.passo(G, vv, rel.t);
    if (tinha && A.parada(vv, rel.t)) expect(G.partida.min).toBe(m0);
    if (r.troca) paradas.push({...vv.parada, min: G.partida.min, festa: !!A.festa(vv, rel.t)});
    if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } }
  }
  return {G, P, vv, paradas, subs: P.ev.filter(e => e[1] === "sub" && e[0] !== 45 && e[0] < 90)};
}

describe("o jogo para nas substituições", () => {
  test("cada troca aparece uma vez, no minuto dela, e o relógio espera a cena toda; as do intervalo não param o jogo", () => {
    let total = 0, juntas = 0;
    for (const s of [3, 8, 21]) {
      const {P, paradas, subs} = partida(s); total += subs.length;
      expect(paradas.flatMap(p => p.duplas).map(d => [d.l, d.entra.id, d.sai.id])).toEqual(subs.map(e => [e[3], e[2], e[4]]));
      for (const p of paradas) {
        expect(p.dur).toBe(A.TROCA_MS + A.TROCA_MAIS_MS * (p.duplas.length - 1)); expect(p.ate - p.t0).toBe(p.dur); expect(p.festa).toBe(false); juntas += p.duplas.length > 1 ? 1 : 0;
        for (const d of p.duplas) { expect(P.L[d.l].on.concat(P.ev.filter(e => e[1] === "sub").map(e => e[4]))).toContain(d.entra.id); expect(P.L[d.l].on).not.toContain(d.sai.id); }
      }
    }
    expect(total).toBeGreaterThan(8); expect(juntas).toBeGreaterThan(0);
  });
  test("a partida é a mesma com e sem as paradas; elas não existem com o campinho desligado, em 4x, sem animação ou numa tela que não as mostra", () => {
    const com = partida(8); expect(com.paradas.length).toBeGreaterThan(0);
    for (const op of [{trocas: false}, {mexe: G => { G.semCampo = true; }}, {mexe: G => { G.vel = 4; }}, {mexe: (G, vv) => { vv.semReplay = true; }}]) { const sem = partida(8, op); expect(sem.paradas).toEqual([]); expect(sem.P.ev).toEqual(com.P.ev); }
    // em 2x, a cena anda mais depressa
    const dois = partida(8, {mexe: G => { G.vel = 2; }}); expect(dois.P.ev).toEqual(com.P.ev); expect(dois.paradas[0].dur).toBe(Math.round(com.paradas[0].dur * A.TROCA_2X));
  });
  test("com o campinho em 3D no ar, a cena aparece e some com a tela coberta pela transição, e o relógio espera as duas", () => {
    const G3 = (G, vv) => { vv.encena = () => true; }, {paradas, P} = partida(8, {mexe: G3}); expect(P.ev).toEqual(partida(8).P.ev); expect(paradas.length).toBeGreaterThan(0);
    for (const p of paradas) {
      const vv = {parada: p}, abre = p.t0 + p.vin; expect(p.vin).toBeGreaterThan(0); expect(p.dur).toBe(A.TROCA_MS + A.TROCA_MAIS_MS * (p.duplas.length - 1) + p.vin); expect(A.trocaNaTela(vv, abre - 1)).toBe(null); expect(A.trocaNaTela(vv, abre)).toBe(p);
      for (const t of [abre, p.ate]) expect(A.vinheta(vv, t)).toEqual({l: p.duplas[0].l, k: 0.5}); expect(A.vinheta(vv, abre + p.vin + 1)).toBe(null);
    }
    // o toque: a cena sai também com a transição
    let n = 0; partida(8, {mexe: G3, faz(G, vv, rel) { const p = A.trocaNaTela(vv, rel.t); if (!p || A.vinheta(vv, rel.t)) return; n++; A.pularParada(vv, rel.t); expect(p.ate).toBe(rel.t + p.vin); expect(A.vinheta(vv, p.ate).k).toBe(0.5); }}); expect(n).toBe(paradas.length);
  });
  test("quem entra e sai na mesma parada não aparece na cena", () => {
    let visto = null; partida(8, {faz(G, vv, rel) {
      if (visto || G.partida.min !== 20 || A.parada(vv, rel.t)) return;
      A.abrirTrocas(vv); A.selecionar(vv, A.painelTrocas(G, vv).sai.at(-1)); const sai = vv.sel, meio = A.painelTrocas(G, vv).entram[0].id; expect(A.substituir(G, vv, meio)).toBe(true);
      A.selecionar(vv, meio); const fim = A.painelTrocas(G, vv).entram[0].id; expect(A.substituir(G, vv, fim)).toBe(true); A.continuar(G, vv); expect(A.passo(G, vv, rel.t).troca).toBe(true);
      visto = vv.parada.duplas.map(d => [d.sai.id, d.entra.id]); expect(visto).toEqual([[sai, fim]]); expect(vv.parada.dur).toBe(A.TROCA_MS);
    }}); expect(visto).toHaveLength(1);
  });
  test("as trocas do técnico, feitas com o jogo parado, aparecem juntas quando ele continua; um toque pula a cena", () => {
    let fez = 0, pulou = false; const {paradas, vv} = partida(8, {faz(G, vv, rel, P) {
      if (!fez && G.partida.min === 20 && !A.parada(vv, rel.t)) {
        A.abrirTrocas(vv); for (let k = 0; k < 2; k++) { A.selecionar(vv, A.painelTrocas(G, vv).sai.at(-1 - k)); const T = A.painelTrocas(G, vv); fez += A.substituir(G, vv, T.entram[0].id) ? 1 : 0; }
        expect(A.passo(G, vv, rel.t)).toMatchObject({o: "nada"}); expect(A.parada(vv, rel.t)).toBe(null);
        expect(A.continuar(G, vv)).toBe(true); const r = A.passo(G, vv, rel.t); expect(r).toMatchObject({o: "nada", troca: true}); const p = A.parada(vv, rel.t);
        expect(p.duplas.map(d => d.entra.id)).toEqual(P.ev.slice(-2).map(e => e[2])); expect(p.dur).toBe(A.TROCA_MS + A.TROCA_MAIS_MS);
        // quem entrou já está no quadro do minuto, para a cena
        const q = F.quadroVivo(G, P, F.quadroDoCampo(G, P, 20)); for (const d of p.duplas) { expect(q.jog.some(j => j.id === d.entra.id)).toBe(true); expect(q.jog.some(j => j.id === d.sai.id)).toBe(false); expect(q.tatica[d.entra.id]).toBeTruthy(); }
        expect(A.passo(G, vv, rel.t + 1000)).toMatchObject({o: "nada"}); A.pularParada(vv, rel.t + 1000); rel.t += 1000; expect(A.parada(vv, rel.t)).toBe(null); expect(A.passo(G, vv, rel.t).o).not.toBe("nada"); expect(G.partida.min).toBe(21); pulou = true;
      }
    }});
    expect(fez).toBe(2); expect(pulou).toBe(true); expect(paradas.every(p => p.min !== 20)).toBe(true); expect(vv.gol?.chance).toBeFalsy();
  });
});
