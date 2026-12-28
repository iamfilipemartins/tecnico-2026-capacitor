// A deixa (src/aovivo.ts): antes da cena de um gol ou de uma grande chance, o relógio espera o campinho levar a bola até quem a
// começa, e a tela só conta o que houve quando a jogada se resolve. Nada disso muda a partida.
import {beforeAll, describe, expect, test, vi} from "vitest";
import {motorNovo} from "../motor.js";
vi.mock("../../src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

let M, A, C, R, F, Q;
beforeAll(async () => {
  M = await motorNovo();
  A = await import("../../src/aovivo.ts"); C = await import("../../src/comandos.ts"); R = await import("../../src/engine/rodada.ts"); F = await import("../../src/campo.ts"); Q = await import("../../src/replay.ts");
});
// uma partida até o fim, com o relógio de uma tela (um disparo a cada 50 ms); faz(…) a cada disparo; devolve as cenas
function partida(semente, {deixas = true, mexe = () => {}, faz = () => {}} = {}) {
  globalThis.reiniciarSorte(semente); const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; C.proximoPasso(G); const P = R.minhaPartida(G), vv = Object.assign(A.novoAoVivo(), {chances: true, deixas}), rel = {t: 0}, cenas = []; G.rep = C.REPLAY_CHANCES; mexe(G, vv); A.iniciarAoVivo(vv);
  for (let n = 0; n < 20000 && G.partida && G.partida.min < 90; n++) {
    rel.t += 50; faz(G, vv, rel, P); const antes = {gh: P.gh, ga: P.ga, ev: P.ev.length, ch: P.ch?.length ?? 0, narra: A.cartaoNarrador(G, vv, rel.t)?.k}, r = A.passo(G, vv, rel.t);
    if (r.gol || r.lance) cenas.push({g: vv.gol, t: rel.t, min: G.partida.min, antes, gol: r.gol});
    if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } }
  }
  return {G, P, vv, cenas};
}

describe("a deixa", () => {
  test("todo lance com cena tem a sua: até 2 s, menos em 2x, com o time e quem começa a cena, no campo", () => {
    let total = 0, paradas = 0;
    for (const s of [3, 8, 21, 40]) {
      const {G, P, cenas} = partida(s);
      for (const {g, t, antes} of cenas) {
        total++; const {deixa: d, rep} = g, i = d.inicio; expect(d).toMatchObject({t0: t, dur: A.DEIXA_MS}); expect(rep.t0).toBe(t + d.dur); expect(g.ate).toBe(rep.t0 + rep.dur + 150);
        expect(i.bola[0]).toBeGreaterThanOrEqual(0); expect(i.bola[0]).toBeLessThanOrEqual(100); expect(i.bola[1]).toBeGreaterThanOrEqual(0); expect(i.bola[1]).toBeLessThanOrEqual(64);
        // no campo de ataque de quem faz a jogada
        expect(rep.rot.l === "h" ? i.bola[0] : 100 - i.bola[0]).toBeGreaterThanOrEqual(50); expect(["h", "a"]).toContain(i.l);
        const quem = i.gente.find(x => x.id === i.id); expect(quem.l).toBe(i.l); if (!i.parada) expect(Math.hypot(quem.x - i.bola[0], quem.y - i.bola[1])).toBeLessThan(6);
        expect(i.parada != null).toBe(/^(pen|fal)|:(esc|fal|lat|bp)/.test(rep.rot.jogada.split(" ")[0])); paradas += i.parada ? 1 : 0;
        for (const x of i.gente) expect(P.L[x.l].ini.concat(P.ev.filter(e => e[1] === "sub").map(e => e[2]))).toContain(x.id);
        expect(g.antes.gh + g.antes.ga).toBe(antes.gh + antes.ga);
      }
      expect(G.partida == null || G.partida.min >= 90).toBe(true);
    }
    expect(total).toBeGreaterThan(12); expect(paradas).toBeGreaterThan(0);
    const [dois] = partida(8, {mexe: G => { G.vel = 2; }}).cenas; expect(dois.g.deixa.dur).toBe(Math.round(A.DEIXA_MS * A.REPLAY_2X));
  });
  test("a partida é a mesma com e sem ela; não existe com o campinho ou o replay desligado, em 4x, sem animação ou numa tela que não a mostra", () => {
    const com = partida(8); expect(com.cenas.length).toBeGreaterThan(0);
    for (const op of [{deixas: false}, {mexe: G => { G.semCampo = true; }}, {mexe: G => { G.rep = C.REPLAY_DESLIGADO; }}, {mexe: G => { G.vel = 4; }}, {mexe: (G, vv) => { vv.semReplay = true; }}]) {
      const sem = partida(8, op); expect(sem.cenas.every(c => !c.g.deixa)).toBe(true); expect(sem.P.ev).toEqual(com.P.ev); expect(sem.P.ch).toEqual(com.P.ch);
    }
  });
  test("nada entrega o lance antes da hora: o placar, os lances, as estatísticas e o narrador só mudam quando a jogada se resolve", () => {
    let vistos = 0, fim = 0, ant = null;
    partida(3, {faz(G, vv, rel, P) {
      const g = vv.gol, T = A.partidaNaTela(G, vv, rel.t), n = A.cartaoNarrador(G, vv, rel.t);
      if (g?.rep && A.festa(vv, rel.t)) {
        const cruzou = rel.t - g.rep.t0 >= g.rep.rot.tGol * g.rep.dur; expect(A.emSuspense(vv, rel.t)).toBe(!cruzou);
        if (!cruzou) { vistos++; expect(T).toBe(g.antes); expect([T.gh, T.ga, T.ev.length, T.ch?.length ?? 0, T.st.h.fin + T.st.a.fin]).toEqual(ant.placar); expect(n?.k).toBe(ant.n); }
        else { fim++; expect(T).toBe(P); }
        return;
      }
      expect(T).toBe(P); ant = {placar: [T.gh, T.ga, T.ev.length, T.ch?.length ?? 0, T.st ? T.st.h.fin + T.st.a.fin : 0], n: n?.k};
    }});
    expect(vistos).toBeGreaterThan(20); expect(fim).toBeGreaterThan(10);
  });
  test("a bola chegou (ou um toque): a cena abre já, inteira; outro toque pula a cena", () => {
    let fez = 0; partida(3, {faz(G, vv, rel) {
      const d = A.deixa(vv, rel.t); if (!d) return; const g = vv.gol, dur = g.rep.dur;
      if (rel.t - d.t0 < 500) { expect(A.cenaNaTela(vv, rel.t)).toBe(null); expect(A.festa(vv, rel.t)).toBe(g); return; }
      fez++; A.abrirCena(vv, rel.t); expect(A.deixa(vv, rel.t)).toBe(null); expect(A.cenaNaTela(vv, rel.t)).toBe(g.rep); expect(A.tempoDaCena(g.rep, rel.t)).toBe(0); expect(g.ate).toBe(rel.t + dur + 150);
      const {ate} = g; A.abrirCena(vv, rel.t); expect(g.ate).toBe(ate); if (fez === 2) { A.pularFesta(vv, rel.t); expect(A.festa(vv, rel.t)).toBe(null); expect(A.cenaNaTela(vv, rel.t)).toBe(null); }
    }}); expect(fez).toBeGreaterThan(1);
  });
  test("sem saber onde cada um está, a cena de um lance é a mesma na hora dele e no fim do jogo", () => {
    const faz = (G, P, r) => JSON.stringify(r.ch != null ? Q.roteiroChance(G, P, r.ch) : P.ev[r.i][1] === "pp" ? Q.roteiroPenaltiPerdido(G, P, r.i) : Q.roteiroGol(G, P, r.i)); let total = 0;
    for (const s of [3, 8, 21, 40]) {
      const feitas = new Map(), {G, P} = partida(s, {faz(G, vv, rel, P) { const r = vv.gol?.rep?.rot; if (r && !feitas.has(r)) feitas.set(r, faz(G, P, r)); }});
      for (const [r, na] of feitas) { total++; expect(faz(G, P, r), r.jogada).toBe(na); }
    }
    expect(total).toBeGreaterThan(12);
  });
  test("a cena escolhe quem está mais perto de onde ela começa", () => {
    const {G, P, cenas} = partida(3), c = cenas.find(c => c.g.rep.rot.atores.some(a => a.papel === "c")), rot = c.g.rep.rot, i = rot.i, j = rot.ch, faz = onde => j != null ? Q.roteiroChance(G, P, j, onde) : Q.roteiroGol(G, P, i, onde);
    const k = rot.atores.find(a => a.papel === "c"), ini = Q.inicioDaCena(rot), lugar = ini.gente.find(x => x.id === k.id), outro = Q.emCampoNoLance(P, rot.l, j != null ? P.ch[j][5] - 1 : i).find(id => !rot.atores.some(a => a.id === id) && G.P[id].s !== "G");
    // um companheiro que não estava na cena, em cima do lugar, com todos os outros longe
    const onde = new Map([...P.L.h.on, ...P.L.a.on].map(id => [id, [rot.l === "h" ? 0 : 100, 32]])); onde.set(outro, [lugar.x, lugar.y]);
    expect(faz(onde).atores.map(a => a.id)).toContain(outro);
  });
  test("depois de uma chance, a bola fica com quem a cena mostrou: o goleiro ou, na trave e em cima da linha, um defensor", () => {
    const vistos = new Set(); for (const s of [3, 8, 21, 40, 52]) partida(s, {faz(G, vv, rel, P) {
      const g = vv.gol; if (!g?.chance || !A.festa(vv, rel.t) || g.visto) return; g.visto = true; const m = G.partida.min, {rot} = g.rep; if (P.ev.some(e => e[0] === m && e[1] === "gol")) return;
      const [{q, corte}] = F.quadrosDaCena(G, P, m, "t1", true), o = rot.l === "h" ? "a" : "h", d = q.jog.find(x => x.id === q.bola.dono); expect(corte).toBe(true); if (q.lance[0] === "s") return;
      vistos.add(rot.fim); expect(q.posse).toBe(o); expect(d.l).toBe(o); expect(d.s).toBe(rot.fim === "trave" || rot.fim === "linha" ? "D" : "G"); expect(Math.abs(q.bola.x - (o === "h" ? 0 : 100))).toBeLessThan(20);
    }}); expect(vistos.size).toBeGreaterThan(1);
  });
});
