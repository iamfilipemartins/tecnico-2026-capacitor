// Os cartões, as lesões e a saída de bola no campinho (src/aovivo.ts): o relógio para enquanto o caso acontece, a tela só o conta quando
// o cartão aparece, e o minuto não anda antes de a bola sair do meio-campo. Nada disso muda a partida.
import {beforeAll, describe, expect, test, vi} from "vitest";
import {motorNovo} from "../motor.js";
vi.mock("../../src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

let M, A, C, R, F, N, MOT;
beforeAll(async () => {
  M = await motorNovo(); MOT = M.MOT;
  A = await import("../../src/aovivo.ts"); C = await import("../../src/comandos.ts"); R = await import("../../src/engine/rodada.ts"); F = await import("../../src/campo.ts"); N = await import("../../src/narrador.ts");
});
const RELOGIO = 50, doCaso = e => e[1] === "am" || e[1] === "vm" || e[1] === "les";
// uma partida até o fim, com mais cartões e lesões do que o normal e o relógio de uma tela (um disparo a cada 50 ms); faz(…) antes de cada
// disparo e viu(…) depois; devolve os casos
function partida(semente, {casos = true, saidas = false, mexe = () => {}, faz = () => {}, viu = () => {}} = {}) {
  const era = {...MOT}; Object.assign(MOT, {amarelo: MOT.amarelo * 2, vermelho: MOT.vermelho * 4, lesao: MOT.lesao * 4});
  try {
    globalThis.reiniciarSorte(semente); const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; C.proximoPasso(G); const P = R.minhaPartida(G), vv = Object.assign(A.novoAoVivo(), {casos, saidas}), rel = {t: 0}, vistos = []; mexe(G, vv); A.iniciarAoVivo(vv);
    for (let n = 0; n < 20000 && G.partida && (G.partida.min < 90 || vv.porVer || A.festa(vv, rel.t)); n++) {
      const m0 = G.partida.min, tinha = A.festa(vv, rel.t + RELOGIO); rel.t += RELOGIO; faz(G, vv, rel, P); const r = A.passo(G, vv, rel.t); if (!G.partida) break;
      if (tinha && A.festa(vv, rel.t) === tinha) expect(G.partida.min).toBe(m0);
      const c = A.casoNaTela(vv, rel.t); if (r.lance && c) vistos.push({...c, ate: vv.gol.ate, t: rel.t, min: G.partida.min, i: vv.gol.antes.ev.length});
      viu(G, vv, rel, P, r); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } if (R.pendente(G)) break; }
    }
    return {G, P, vv, casos: vistos};
  } finally { Object.assign(MOT, era); }
}
const SEMENTES = [3, 8, 21, 40];

describe("os cartões e as lesões", () => {
  test("cada um tem a sua vez, na ordem, com o relógio parado: a falta, o cartão e a volta do jogo", () => {
    let total = 0; const tipos = new Set();
    for (const s of SEMENTES) {
      const {G, P, casos} = partida(s), gols = new Set(P.ev.filter(e => e[1] === "gol").map(e => e[0])), l = P.ev.flatMap((e, i) => doCaso(e) && !(gols.has(e[0]) && (e[0] === 45 || e[0] >= 90)) ? [i] : []);
      expect(casos.map(c => c.i)).toEqual(l); total += l.length;
      for (const c of casos) {
        const [min, tipo, id, lado, x] = P.ev[c.i]; expect(c).toMatchObject({tipo, id, l: lado, seg: tipo === "vm" && x === 1, t0: c.t, min}); tipos.add(tipo);
        const u = ms => Math.round(ms / A.RITMO_CAMPO[1]); expect(c.falta - c.t0).toBe(u(G.P[id].s === "G" ? A.CASO_MS.doGoleiro : A.CASO_MS.falta)); expect(c.cartao - c.falta).toBe(u(A.CASO_MS.cartao)); expect(c.ate - c.cartao).toBe(u(A.CASO_MS.fim));
      }
    }
    expect(total).toBeGreaterThan(20); expect([...tipos].sort()).toEqual(["am", "les", "vm"]);
  });
  test("até o cartão aparecer, nada o entrega: os lances, quem está em campo e o narrador; a partir daí, a tela o conta", () => {
    let antes = 0, depois = 0, narra = 0;
    for (const s of SEMENTES) partida(s, {viu(G, vv, rel, P) {
      const T = A.partidaNaTela(G, vv, rel.t), c = A.casoNaTela(vv, rel.t), n = A.cartaoNarrador(G, vv, rel.t); if (!c) { if (!vv.porVer && !A.festa(vv, rel.t)) expect(T).toBe(P); return; }
      const i = vv.gol.antes.ev.length, etapa = A.etapaDaFesta(vv, rel.t);
      if (rel.t < c.cartao) { antes++; expect(etapa.e).toBe(rel.t < c.falta ? "falta" : "cena"); expect(T.ev).toEqual(P.ev.slice(0, i)); if (c.tipo === "vm") expect(T.L[c.l].on).toContain(c.id); globalThis.__n = n?.k; }
      else { depois++; expect(etapa).toEqual({e: "festa", ate: vv.gol.ate}); expect(T.ev.length).toBeGreaterThan(i); expect(T.ev[i][2]).toBe(c.id); if (c.tipo === "vm") expect(T.L[c.l].on).not.toContain(c.id); if (n?.k !== globalThis.__n) narra++; }
    }});
    expect(antes).toBeGreaterThan(300); expect(depois).toBeGreaterThan(100); expect(narra).toBeGreaterThan(20);
  });
  test("a tela diz quando a falta aconteceu: o cartão vem mais cedo ou mais tarde, uma vez só; um toque pula", () => {
    let cedo = 0, tarde = 0, pulou = 0;
    for (const s of SEMENTES) partida(s, {viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t), g = vv.gol; if (!c) return; if (r.lance) g.k = (cedo + tarde + pulou) % 3;
      if (g.k === 2) { if (rel.t - c.t0 >= 400) { pulou++; A.pularFesta(vv, rel.t); expect(A.casoNaTela(vv, rel.t)).toBe(null); expect(A.partidaNaTela(G, vv, rel.t).ev.length).toBeGreaterThan(g.antes.ev.length); } return; }
      const quando = g.k ? c.falta + 300 : c.t0 + 800; if (c.houve || rel.t < quando) return; const {cartao, falta} = c, {ate} = g, d = rel.t - falta;
      expect(A.houveCaso(vv, rel.t)).toBe(true); expect(c).toMatchObject({falta: rel.t, cartao: cartao + d}); expect(g.ate).toBe(ate + d); expect(A.houveCaso(vv, rel.t)).toBe(false); expect(c.cartao).toBe(cartao + d); if (d < 0) cedo++; else tarde++;
    }});
    expect(cedo).toBeGreaterThan(5); expect(tarde).toBeGreaterThan(5); expect(pulou).toBeGreaterThan(5);
  });
  test("uma lesão do seu time: o jogo só para na troca obrigatória depois da cena dela", () => {
    let vistas = 0;
    for (const s of [3, 8, 21, 40, 52, 60]) { let foi = null; partida(s, {viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t); if (c?.tipo === "les" && P[c.l] === G.clube) { foi = c; expect(vv.pausa).not.toBe("lesao"); }
      if (r.o === "lesao" && P.golPend == null) { vistas++; expect(foi?.id).toBe(P.pend[0]); expect(c).toBe(null); expect(vv.painel).toBe(true); expect(rel.t).toBeGreaterThan(foi.cartao); foi = null; }
    }}); }
    expect(vistas).toBeGreaterThan(1);
  });
  test("a partida é a mesma com e sem eles; não existem com o campinho desligado, em 4x, sem animação ou numa tela que não os mostra", () => {
    const com = partida(8, {saidas: true}); expect(com.casos.length).toBeGreaterThan(3);
    for (const op of [{casos: false}, {mexe: G => { G.semCampo = true; }}, {mexe: G => { G.vel = 4; }}, {mexe: (G, vv) => { vv.semReplay = true; }}]) { const sem = partida(8, op); expect(sem.casos).toEqual([]); expect(sem.P.ev).toEqual(com.P.ev); expect([sem.P.gh, sem.P.ga]).toEqual([com.P.gh, com.P.ga]); }
    const dois = partida(8, {mexe: G => { G.vel = 2; }}); expect(dois.P.ev).toEqual(com.P.ev); expect(dois.casos.length).toBe(com.casos.length); expect(dois.casos[0].ate - dois.casos[0].t0).toBeLessThan((com.casos[0].ate - com.casos[0].t0) * 0.7);
  });
  test("o campinho encena o que o narrador diz", () => {
    const vistos = {}; for (const s of [...SEMENTES, 52, 60, 71, 77]) {
      const {G, P} = partida(s); P.ev.forEach((e, i) => {
        if (!doCaso(e)) return; const n = N.narraEvento(G, P, i), txt = JSON.stringify(n), jeito = N.jeitoDoCaso(G, P, i); vistos[jeito] = (vistos[jeito] ?? 0) + 1;
        if (e[1] === "les") { expect(["dividida", "sozinho"]).toContain(jeito); return; } expect(["dividida", "sozinho"]).not.toContain(jeito);
        if (/simul/i.test(txt)) expect(jeito, txt).toBe("simula"); else if (/reclam/i.test(txt)) expect(jeito, txt).toBe("reclama"); else if (/\bcera\b/i.test(txt)) expect(jeito, txt).toBe("cera"); else if (/carrinho/i.test(txt)) expect(jeito, txt).toBe("carrinho");
        if (A.foiFalta({tipo: e[1], jeito})) expect(txt).not.toMatch(/simul|reclam|\bcera\b/i);
      });
    }
    expect(Object.keys(vistos).length).toBeGreaterThanOrEqual(6);
    expect([{tipo: "am"}, {tipo: "vm"}, {tipo: "vm", seg: true}, {tipo: "les"}].map(A.nomeDoCaso)).toEqual(["Cartão amarelo", "Cartão vermelho", "Segundo amarelo: expulso", "Lesão"]);
  });
  test("no campo visto de cima, os dois e a bola se encontram, dentro do campo; o goleiro, na área dele", () => {
    let faltas = 0, sos = 0, goleiros = 0;
    for (const s of SEMENTES) partida(s, {viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t); if (!c || !r.lance) return; const antes = F.quadroDoCampo(G, A.partidaNaTela(G, vv, rel.t), G.partida.min), q = F.quadroDoCaso(antes, c), o = q.jog.find(j => j.id === c.id), perto = q.jog.filter(j => j.l !== c.l && Math.hypot(j.x - o.x, j.y - o.y) < 3.2);
      expect(o).toBeTruthy(); expect(q.jog.length).toBe(antes.jog.length); expect(q.lance).not.toBe(antes.lance); for (const j of [...q.jog, q.bola]) { expect(j.x).toBeGreaterThanOrEqual(0); expect(j.x).toBeLessThanOrEqual(100); expect(j.y).toBeGreaterThanOrEqual(0); expect(j.y).toBeLessThanOrEqual(64); }
      expect(Math.hypot(q.bola.x - o.x, q.bola.y - o.y)).toBeLessThan(4); if (o.s === "G") { goleiros++; expect(o.l === "h" ? o.x : 100 - o.x).toBeLessThan(17); }
      if (A.foiFalta(c) || c.jeito === "dividida") { faltas++; expect(perto.length).toBeGreaterThan(0); } else sos++;
    }});
    expect(faltas).toBeGreaterThan(8); expect(sos).toBeGreaterThan(5);
  });
});

describe("a saída de bola", () => {
  // meio: a tela diz que a bola fica no meio por tantos ms depois de cada saída (null: ela não sabe)
  const comMeio = (s, meio, op = {}) => {
    const esperas = []; let m = -1, desde = 0, preso = null;
    const r = partida(s, {casos: false, saidas: true, ...op, mexe(G, vv) { op.mexe?.(G, vv); if (meio != null) vv.noMeio = () => preso != null && globalThis.__t - preso < meio; }, faz(G, vv, rel, P) {
      globalThis.__t = rel.t; const n = G.partida.min; if (n !== m && F.saidaDeBola(P, n)) preso = rel.t; if (n !== m) { m = n; desde = rel.t; }
      // depois de um gol, a saída só começa quando a comemoração acaba
      if (F.saidaDeBola(P, n) && A.festa(vv, rel.t)) preso = desde = rel.t;
    }, viu(G, vv, rel, P, p) { if (p.o !== "nada" && G.partida && G.partida.min !== m && F.saidaDeBola(P, m)) esperas.push([m, rel.t - desde]); }}); return {...r, esperas};
  };
  test("o minuto só anda quando a bola sai do meio-campo: no começo de cada tempo e depois de cada gol", () => {
    let gols = 0; for (const s of SEMENTES) {
      const {P, esperas} = comMeio(s, 1700), ms = new Set([0, 45, ...P.ev.filter(e => e[1] === "gol" && e[0] < 90).map(e => e[0])]); gols += ms.size - 2;
      expect(new Set(esperas.map(e => e[0]))).toEqual(ms); for (const [, d] of esperas) { expect(d).toBeGreaterThanOrEqual(1700); expect(d).toBeLessThanOrEqual(1700 + 3 * RELOGIO); }
    }
    expect(gols).toBeGreaterThan(3);
  });
  test("numa tela que não sabe da bola, espera um tempo fixo; e nunca mais do que o limite", () => {
    const u = ms => Math.round(ms / A.RITMO_CAMPO[1]); for (const [meio, quanto] of [[null, u(A.SAIDA_MS)], [1e9, u(A.SAIDA_MAX_MS)]]) { const {esperas} = comMeio(8, meio); expect(esperas.length).toBeGreaterThan(1); for (const [, d] of esperas) { expect(d).toBeGreaterThanOrEqual(quanto); expect(d).toBeLessThanOrEqual(quanto + 3 * RELOGIO); } }
  });
  test("a partida é a mesma com e sem a espera; ela não existe com o campinho desligado, sem animação ou numa tela que não a pede", () => {
    const com = comMeio(8, 1700); for (const op of [{saidas: false}, {mexe: G => { G.semCampo = true; }}, {mexe: (G, vv) => { vv.semReplay = true; }}]) { const sem = comMeio(8, 1700, op); expect(Math.max(...sem.esperas.map(e => e[1]))).toBeLessThanOrEqual(3 * RELOGIO); expect(sem.P.ev).toEqual(com.P.ev); }
  });
});
