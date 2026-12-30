// O lance no próprio campinho e o replay curto do gol (src/aovivo.ts e trechoDoGol, em src/replay.ts): as etapas que seguram o relógio,
// o que a tela conta em cada uma e o toque que pula de uma para a outra. Nada disso muda a partida.
import {beforeAll, describe, expect, test, vi} from "vitest";
import {motorNovo} from "../motor.js";
vi.mock("../../src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

let M, A, C, R, F, Q;
beforeAll(async () => {
  M = await motorNovo();
  A = await import("../../src/aovivo.ts"); C = await import("../../src/comandos.ts"); R = await import("../../src/engine/rodada.ts"); F = await import("../../src/campo.ts"); Q = await import("../../src/replay.ts");
});
const SEMENTES = [3, 8, 21, 40];
// uma partida até o fim, com o relógio de uma tela que encena os lances (um disparo a cada 50 ms)
function partida(semente, {encena = () => true, mexe = () => {}, faz = () => {}} = {}) {
  globalThis.reiniciarSorte(semente); const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; C.proximoPasso(G); const P = R.minhaPartida(G), vv = Object.assign(A.novoAoVivo(), {chances: true, deixas: true, encena}), rel = {t: 0}, l = []; G.rep = C.REPLAY_CHANCES; mexe(G, vv); A.iniciarAoVivo(vv);
  for (let n = 0; n < 20000 && G.partida && G.partida.min < 90; n++) {
    rel.t += 50; faz(G, vv, rel, P); const r = A.passo(G, vv, rel.t); if (r.gol || r.lance) l.push({g: vv.gol, t: rel.t, min: G.partida.min, gol: r.gol});
    if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } }
  }
  return {G, P, vv, l};
}

describe("o lance no campinho", () => {
  test("o gol acontece nele e depois tem um replay curto; a chance perdida, só nele", () => {
    let gols = 0, chances = 0;
    for (const s of SEMENTES) { const {G, l} = partida(s), ritmo = A.ritmoDoCampo(G); for (const {g, t} of l) {
      const {campo: c, rep, deixa: d} = g, na = ms => Math.round(ms / ritmo), entra = c.t0 + c.rot.tGol * c.dur; expect(d.t0).toBe(t); expect(c.t0).toBe(t + d.dur); expect(c.dur).toBe(na(c.rot.dur));
      if (g.chance) { chances++; expect(rep).toBeUndefined(); expect(g.ate - entra).toBeCloseTo(na(A.LANCE_MS.chance), -1); continue; }
      gols++; expect(rep.rot).toBe(c.rot); expect(rep.trecho).toBeDefined(); expect(rep.t0 - entra).toBeCloseTo(na(A.LANCE_MS.festa), -1); expect(g.ate).toBe(rep.t0 + rep.dur); expect(rep.dur).toBe(na(rep.trecho.dur + 2 * A.VINHETA_MS)); expect(rep.dur).toBeGreaterThan(2000); expect(rep.dur).toBeLessThan(4800);
    } }
    expect(gols).toBeGreaterThan(4); expect(chances).toBeGreaterThan(4);
  });
  test("a partida é a mesma; sem o campinho em 3D no ar, ficam as cenas separadas; em 4x, nenhuma das duas coisas", () => {
    const com = partida(8); expect(com.l.length).toBeGreaterThan(0);
    for (const op of [{encena: null}, {encena: () => false}, {mexe: G => { G.semCampo = true; }}, {mexe: G => { G.vel = 4; }}, {mexe: (G, vv) => { vv.semReplay = true; }}]) {
      const sem = partida(8, op); expect(sem.l.every(x => !x.g.campo && !x.g.rep?.trecho)).toBe(true); expect(sem.P.ev).toEqual(com.P.ev); expect(sem.P.ch).toEqual(com.P.ch);
    }
    expect(partida(8, {encena: () => false}).l.some(x => x.g.rep)).toBe(true);
  });
  test("com o replay desligado, ou só dos gols do seu time, o lance ainda acontece no campinho", () => {
    for (const s of SEMENTES) {
      for (const {g} of partida(s, {mexe: G => { G.rep = C.REPLAY_DESLIGADO; }}).l) { expect(g.campo).toBeDefined(); expect(g.rep).toBeUndefined(); }
      const {G, P, l} = partida(s, {mexe: G => { G.rep = C.REPLAY_MEUS; }}), meu = P.h === G.clube ? "h" : "a"; for (const {g} of l) { expect(g.campo).toBeDefined(); expect(!!g.rep).toBe(!g.chance && g.l === meu); }
    }
  });
  test("as etapas, na ordem; e nada entrega o lance antes da hora", () => {
    const vistas = new Map(); let ant = null;
    for (const s of SEMENTES) partida(s, {faz(G, vv, rel, P) {
      const e = A.etapaDaFesta(vv, rel.t), g = vv.gol, T = A.partidaNaTela(G, vv, rel.t); if (!e || !g?.campo) { ant = null; return; }
      const l = vistas.get(g) ?? []; vistas.set(g, l); if (l.at(-1) !== e.e) l.push(e.e); expect(e.ate).toBeGreaterThan(rel.t);
      const entrou = rel.t >= g.campo.t0 + g.campo.rot.tGol * g.campo.dur; expect(A.emSuspense(vv, rel.t)).toBe(!entrou); expect(T).toBe(entrou ? P : g.antes);
      expect(!!A.deixa(vv, rel.t)).toBe(e.e === "deixa"); expect(!!A.encenando(vv, rel.t)).toBe(e.e === "cena" || e.e === "festa"); expect(!!A.cenaNaTela(vv, rel.t)).toBe(e.e === "replay");
      // em nenhuma delas o relógio anda
      if (ant?.g === g) expect(G.partida.min).toBe(ant.min); ant = {g, min: G.partida.min};
    }});
    expect(vistas.size).toBeGreaterThan(10); for (const [g, l] of vistas) expect(l).toEqual(["deixa", "cena", "festa", ...(g.rep ? ["replay"] : [])]);
  });
  test("o relógio acompanha o campinho: espera a bola chegar, sem esperar para sempre, e segue o ponto em que o lance está", () => {
    let esperou = 0, seguiu = 0, soltou = 0;
    partida(3, {faz(G, vv, rel) {
      const g = vv.gol, c = g?.campo; if (!c || !A.festa(vv, rel.t)) return; const antes = {t0: c.t0, ate: g.ate, rep: g.rep?.t0}, d = g.deixa, no = rel.t - d.t0;
      // esta tela demora 6 s para começar o primeiro lance, e nunca começa o segundo
      const n = (vv.n ??= new Map()).get(g) ?? vv.n.size; vv.n.set(g, n); if (n > 1) return; const x = A.deixa(vv, rel.t);
      if (n === 0 && no < 6000) { A.acertarLance(vv, c, null, rel.t); expect(A.deixa(vv, rel.t)).toBe(d); esperou++; }
      else if (n === 0) { vv.ini ??= rel.t; A.acertarLance(vv, c, (rel.t - vv.ini) * 0.9, rel.t); if (!A.festa(vv, rel.t) || (g.rep && rel.t >= g.rep.t0)) return; expect(Math.abs(rel.t - c.t0 - (rel.t - vv.ini) * 0.9)).toBeLessThan(26); seguiu++; }
      else { if (x) A.acertarLance(vv, c, null, rel.t); if (!A.deixa(vv, rel.t)) { soltou ||= no; } expect(no).toBeLessThan(g.campo.dur + d.dur * 4 + 9000); }
      // tudo o que vem depois muda junto
      expect(g.ate - c.t0).toBeCloseTo(antes.ate - antes.t0, 5); if (g.rep) expect(g.rep.t0 - c.t0).toBeCloseTo(antes.rep - antes.t0, 5);
    }});
    expect(esperou).toBeGreaterThan(50); expect(seguiu).toBeGreaterThan(20); expect(soltou).toBeGreaterThan(9000); expect(soltou).toBeLessThan(16000);
  });
  test("um toque pula para a etapa seguinte: o lance, o replay e o jogo", () => {
    const feitos = new Map(); for (const s of SEMENTES) partida(s, {faz(G, vv, rel) {
      const g = vv.gol, l = feitos.get(g) ?? []; if (!g?.campo || !A.festa(vv, rel.t) || A.vinheta(vv, rel.t)) return; feitos.set(g, l); const era = A.etapaDaFesta(vv, rel.t).e, foi = A.pularEtapa(vv, rel.t); l.push([era, foi]);
      if (foi === "lance") expect(A.encenando(vv, rel.t)).toBe(g.campo); // o que vem depois começa com a tela coberta pela transição
      const cobre = rel.t + g.vin, v = A.vinheta(vv, cobre); if (foi === "replay") { expect(A.cenaNaTela(vv, cobre)).toBe(g.rep); expect(A.tempoDaCena(g.rep, cobre)).toBe(0); expect(g.ate).toBe(cobre + g.rep.dur); expect(v).toEqual({l: g.l, k: 0.5}); }
      if (foi === "segue") { const viu = g.chance && !g.pulou; expect(A.festa(vv, viu ? rel.t : cobre)).toBe(null); if (viu) expect(v).toBe(null); else expect(v).toEqual({l: g.l, k: 0.5}); }
    }});
    expect(feitos.size).toBeGreaterThan(10); for (const [g, l] of feitos) expect(l).toEqual(g.rep ? [["deixa", "lance"], ["cena", "replay"], ["replay", "segue"]] : [["deixa", "lance"], ["cena", "segue"]]);
  });
  test("depois da chance no campinho, o jogo segue sem corte, com a bola do outro time; depois do gol, a saída de bola", () => {
    let n = 0; for (const s of SEMENTES) partida(s, {faz(G, vv, rel, P) {
      const g = vv.gol; if (!g?.campo || !A.festa(vv, rel.t) || g.visto || A.emSuspense(vv, rel.t)) return; g.visto = true; n++; const m = G.partida.min;
      if (g.chance) { const [{q, corte}, ...mais] = F.quadrosDaCena(G, P, m, "t1", false, true); expect(mais).toEqual([]); expect(corte).toBe(false); if (q.lance[0] !== "s") expect(q.posse).not.toBe(g.l); }
      else expect(F.quadrosDaCena(G, P, m, "t1", true)[0].corte).toBe(true);
    }}); expect(n).toBeGreaterThan(10);
  });
});
describe("a transição", () => {
  test("cobre a tela quando o replay entra e quando ele sai; depois de uma chance que se viu inteira, não há", () => {
    let n = 0; for (const s of SEMENTES) for (const {g} of partida(s).l) {
      const vv = {gol: g}, k = t => A.vinheta(vv, t)?.k ?? null; if (g.chance) { expect(k(g.ate)).toBe(null); continue; } n++;
      for (const t of [g.rep.t0, g.ate]) { expect(k(t)).toBe(0.5); expect(k(t - g.vin - 1)).toBe(null); expect(k(t + g.vin + 1)).toBe(null); expect(k(t - g.vin / 2)).toBeCloseTo(0.25, 5); expect(A.vinheta(vv, t).l).toBe(g.l); }
      // o replay anda da entrada até a saída, sem voltar e sem parar no meio
      let ant = -1; for (let t = g.rep.t0 + g.vin; t <= g.ate - g.vin; t += 20) { const i = A.instanteDoReplay(g.rep, t); expect(i).toBeGreaterThan(ant); ant = i; } expect(A.instanteDoReplay(g.rep, g.ate) - g.rep.trecho.ate * g.rep.rot.dur / 1000).toBeCloseTo(1.5 * A.VINHETA_MS / 1000, 1);
    } expect(n).toBeGreaterThan(4);
  });
});
describe("o replay curto de um gol", () => {
  test("vai do último passe até a bola na rede, com a finalização em câmera lenta", () => {
    let n = 0; for (const s of SEMENTES) for (const {g} of partida(s).l) {
      if (!g.rep) continue; n++; const {rot, trecho: t} = g.rep, S = rot.dur / 1000, chute = Math.max(...rot.toques.filter(q => q < rot.tGol - 1e-3)), v = ms => (t.em(ms + 20) - t.em(ms - 20)) * rot.dur / 40;
      expect(t.em(0)).toBeCloseTo(t.de, 5); expect(t.em(t.dur)).toBeCloseTo(t.ate, 5); expect((chute - t.de) * S).toBeGreaterThan(0.7); expect((chute - t.de) * S).toBeLessThan(1.25); expect((t.ate - rot.tGol) * S).toBeCloseTo(0.6, 1);
      let ant = -1; for (let ms = 0; ms <= t.dur; ms += 10) { const e = t.em(ms); expect(e).toBeGreaterThanOrEqual(ant); ant = e; }
      const quando = e => { let a = 0, b = t.dur; while (b - a > 0.5) { const m = (a + b) / 2; if (t.em(m) < e) a = m; else b = m; } return a; }; expect(v(quando(chute))).toBeCloseTo(0.5, 1); expect(v(100)).toBeCloseTo(1, 1);
    } expect(n).toBeGreaterThan(4);
  });
});
