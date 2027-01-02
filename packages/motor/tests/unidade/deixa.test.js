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
  test("todo lance com cena tem a sua: até 2,8 s (3,8 s antes de um escanteio; no pênalti, mais uns 10 s da falta à cobrança), menos em 2x, com o time e quem começa a cena, no campo", () => {
    let total = 0, paradas = 0;
    for (const s of [3, 8, 21, 40]) {
      const {G, P, cenas} = partida(s);
      for (const {g, t, antes} of cenas) {
        total++; const {deixa: d, rep} = g, i = d.inicio; expect(d).toMatchObject({t0: t, dur: Math.round(A.duraDeixa(i) / A.RITMO_CAMPO[1])}); expect(d.dur).toBeLessThanOrEqual(i.parada === "esc" ? 3800 : i.parada === "pen" ? 13000 : 2800); expect(d.max).toBeGreaterThan(d.dur + 8000); expect(d.max).toBeLessThan(d.dur + 9500); expect(rep.t0).toBe(t + d.dur); expect(g.ate).toBe(rep.t0 + rep.dur + 150);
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
  });
  test("o campinho, a deixa e a cena andam no mesmo ritmo, e mais depressa em 2x, como o relógio", () => {
    for (const vel of [1, 2]) {
      const {G, cenas} = partida(8, {mexe: G => { G.vel = vel; }}), ritmo = A.ritmoDoCampo(G); expect(ritmo).toBe(A.RITMO_CAMPO[vel]); expect(cenas.length).toBeGreaterThan(0);
      for (const {g} of cenas) { expect(g.deixa.dur).toBe(Math.round(A.duraDeixa(g.deixa.inicio) / ritmo)); expect(g.rep.dur).toBe(Math.round(g.rep.rot.dur / ritmo)); }
    }
    const [um, dois, quatro] = [1, 2, 4].map(vel => A.ritmoDoCampo({vel})); expect(um).toBeGreaterThanOrEqual(1); expect(dois / um).toBeGreaterThan(1.5); expect(quatro).toBeGreaterThan(dois); expect(A.ritmoDoCampo({})).toBe(um);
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
  test("no campo visto de cima, antes de um pênalti há a falta e a área se esvazia; antes de um escanteio, quem cobra ataca primeiro, com um marcador na frente, e só daí a bola sai", () => {
    const vistos = {}; for (const s of [3, 8, 21, 40, 52, 60, 71]) {
      const {G, P, cenas} = partida(s); for (const {g, min} of cenas) {
        const i = g.deixa.inicio, l = F.quadrosDaDeixa(F.quadroDoCampo(G, P, min), i), av = x => i.l === "h" ? x : 100 - x, p = i.parada ?? "-"; vistos[p] = (vistos[p] ?? 0) + 1; expect(l.reduce((t, e) => t + e.parte, 0)).toBeLessThanOrEqual(1);
        for (const {q} of l) for (const j of q.jog) { expect(j.x).toBeGreaterThanOrEqual(0); expect(j.x).toBeLessThanOrEqual(100); expect(j.y).toBeGreaterThanOrEqual(0); expect(j.y).toBeLessThanOrEqual(64); }
        if (p === "pen") {
          // a falta dentro da área, com quem a sofreu e quem a fez; depois, todos fora da área, atrás da bola, que está na marca; e a batida
          expect(l).toHaveLength(3); const [a, b, c] = l.map(e => e.q), [fx, fy] = i.falta, area = (x, y) => 100 - av(x) < F.CAMPINHO.area[0] && Math.abs(y - 32) < F.CAMPINHO.area[1] / 2; expect(area(fx, fy), `${fx} ${fy}`).toBe(true); expect(Math.hypot(a.bola.x - fx, a.bola.y - fy)).toBeLessThan(0.1); expect(new Set([a, b, c].map(e => e.lance)).size).toBe(3);
          expect(a.jog.find(j => j.id === a.bola.dono).l).toBe(i.l); expect(a.bola.dono).not.toBe(i.id); expect(a.jog.some(j => j.l !== i.l && j.s !== "G" && Math.hypot(j.x - fx, j.y - fy) < 2.5)).toBe(true); expect(F.avisoDaDeixa(i)).toBeGreaterThan(l[0].parte);
          for (const e of [b, c]) { expect(Math.hypot(e.bola.x - i.bola[0], e.bola.y - i.bola[1])).toBeLessThan(0.1); for (const j of e.jog) { if (j.id === i.id || (j.s === "G" && j.l !== i.l)) continue; expect(area(j.x, j.y), `${j.s} ${j.x} ${j.y}`).toBe(false); expect(Math.hypot(j.x - i.bola[0], j.y - i.bola[1])).toBeGreaterThan(F.CAMPINHO.raio); expect(av(j.x)).toBeLessThan(100 - F.CAMPINHO.marca); for (const o of e.jog) if (o !== j && o.id !== i.id) expect(Math.hypot(o.x - j.x, o.y - j.y)).toBeGreaterThan(1.5); } }
          continue;
        }
        if (p !== "esc" && p !== "lat") { expect(l).toHaveLength(1); expect(Math.hypot(l[0].q.bola.x - i.bola[0], l[0].q.bola.y - i.bola[1])).toBeLessThan(1.5); continue; }
        const [a, b] = l.map(e => e.q), lado = Math.sign(i.bola[1] - 32); expect(l).toHaveLength(2); expect(a.lance).not.toBe(b.lance); expect(l[0].parte + l[1].parte).toBeGreaterThan(F.avisoDaDeixa(i)); expect(F.avisoDaDeixa(i)).toBeGreaterThan(l[0].parte);
        // com a bola no campo de ataque, do lado da cobrança; o marcador entre ela e o gol; e ela sai pela linha certa
        const quem = a.jog.find(j => j.id === a.bola.dono); expect(quem.l).toBe(i.l); expect(av(a.bola.x)).toBeGreaterThan(75); expect((a.bola.y - 32) * lado).toBeGreaterThan(12); expect(a.jog.some(j => j.l !== i.l && Math.hypot(j.x - a.bola.x, j.y - a.bola.y) < 4 && av(j.x) > av(a.bola.x))).toBe(true);
        expect(b.bola.dono).toBe(null); if (p === "esc") expect(av(b.bola.x)).toBeGreaterThan(100); else expect((b.bola.y - 32) * lado).toBeGreaterThan(32);
      }
    }
    expect(vistos.esc).toBeGreaterThan(0); expect(vistos.pen).toBeGreaterThan(0); expect(vistos["-"]).toBeGreaterThan(5);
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
