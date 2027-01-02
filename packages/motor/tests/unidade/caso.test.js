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
    for (let n = 0; n < 20000 && G.partida && (G.partida.min < 90 || vv.porVer || vv.cobrar || A.festa(vv, rel.t)); n++) {
      const m0 = G.partida.min, tinha = A.festa(vv, rel.t + RELOGIO); rel.t += RELOGIO; faz(G, vv, rel, P); const r = A.passo(G, vv, rel.t); if (!G.partida) break;
      if (tinha && A.festa(vv, rel.t) === tinha) expect(G.partida.min).toBe(m0);
      const c = A.casoNaTela(vv, rel.t); if (r.lance && c && c.cobra == null) vistos.push({...c, ate: vv.gol.ate, t: rel.t, min: G.partida.min, i: vv.gol.antes.ev.length});
      viu(G, vv, rel, P, r); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } if (R.pendente(G)) break; }
    }
    return {G, P, vv, casos: vistos, parou: !!G.partida && !!R.pendente(G)};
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
        const u = ms => Math.round(ms / A.RITMO_CAMPO[1]); expect(c.falta - c.t0).toBe(u(G.P[id].s === "G" ? A.CASO_MS.doGoleiro : A.CASO_MS.falta)); expect(c.cartao - c.falta).toBe(u(tipo === "les" ? A.CASO_MS.atende : A.CASO_MS.cartao)); expect(c.sai).toBe(tipo === "vm" ? c.cartao + u(A.CASO_MS.ler) : null); expect(c.ate - (c.sai ?? c.cartao)).toBe(u(tipo === "les" ? A.CASO_MS.fim : tipo === "vm" ? A.CASO_MS.sair : A.CASO_MS.ler));
        expect(c.volta).toBe(tipo === "les" ? null : A.foiFalta(c) ? "fal" : c.jeito === "cera" && G.P[id].s === "G" ? "meta" : "livre");
      }
    }
    expect(total).toBeGreaterThan(20); expect([...tipos].sort()).toEqual(["am", "les", "vm"]);
  });
  test("até o cartão aparecer, nada o entrega: os lances, quem está em campo e o narrador; a partir daí, a tela o conta", () => {
    let antes = 0, depois = 0, narra = 0;
    for (const s of SEMENTES) partida(s, {viu(G, vv, rel, P) {
      const T = A.partidaNaTela(G, vv, rel.t), c = A.casoNaTela(vv, rel.t), n = A.cartaoNarrador(G, vv, rel.t); if (!c) { if (!vv.porVer && !A.festa(vv, rel.t)) expect(T).toBe(P); return; }
      const etapa = A.etapaDaFesta(vv, rel.t), i = c.cobra == null ? globalThis.__i = vv.gol.antes.ev.length : globalThis.__i;
      if (rel.t < c.cartao) { antes++; expect(etapa.e).toBe(rel.t < c.falta ? "falta" : "cena"); expect(T.ev).toEqual(P.ev.slice(0, i)); if (c.tipo === "vm") expect(T.L[c.l].on).toContain(c.id); globalThis.__n = n?.k; }
      else { depois++; if (A.festa(vv, rel.t)) expect(etapa).toEqual(c.cobra != null ? {e: "cobranca", ate: vv.gol.ate} : c.sai != null && rel.t < c.sai ? {e: "festa", ate: c.sai} : {e: c.sai != null ? "saida" : "festa", ate: vv.gol.ate}); else { expect(etapa).toBe(null); expect(vv.cobrar.caso).toBe(c); } expect(T.ev.length).toBeGreaterThan(i); expect(T.ev[i][2]).toBe(c.id); if (c.tipo === "vm") expect(T.L[c.l].on).not.toContain(c.id); if (n?.k !== globalThis.__n) narra++; }
    }});
    expect(antes).toBeGreaterThan(300); expect(depois).toBeGreaterThan(100); expect(narra).toBeGreaterThan(20);
  });
  test("a tela diz quando a falta aconteceu: o cartão vem mais cedo ou mais tarde, uma vez só; um toque pula", () => {
    let cedo = 0, tarde = 0, pulou = 0;
    for (const s of SEMENTES) partida(s, {viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t), g = vv.gol; if (!c || c.cobra != null || !A.festa(vv, rel.t)) return; if (r.lance) g.k = (cedo + tarde + pulou) % 3;
      if (g.k === 2) { if (rel.t - c.t0 >= 400) { pulou++; A.pularFesta(vv, rel.t); expect(A.casoNaTela(vv, rel.t)).toBe(null); expect(A.partidaNaTela(G, vv, rel.t).ev.length).toBeGreaterThan(g.antes.ev.length); } return; }
      const quando = g.k ? c.falta + 300 : c.t0 + 800; if (c.houve || rel.t < quando) return; const {cartao, falta, sai} = c, {ate} = g, d = rel.t - falta;
      expect(A.houveCaso(vv, rel.t)).toBe(true); expect(c).toMatchObject({falta: rel.t, cartao: cartao + d, sai: sai == null ? null : sai + d}); expect(g.ate).toBe(ate + d); expect(A.houveCaso(vv, rel.t)).toBe(false); expect(c.cartao).toBe(cartao + d); if (d < 0) cedo++; else tarde++;
    }});
    expect(cedo).toBeGreaterThan(5); expect(tarde).toBeGreaterThan(5); expect(pulou).toBeGreaterThan(5);
  });
  test("depois do cartão, o jogo só recomeça com a cobrança: o minuto não anda antes dela, e as trocas vêm antes", () => {
    let cobradas = 0, limite = 0, trocas = 0;
    for (const s of [...SEMENTES, 52, 60]) {
      let era = null, bate = 0, min = null, k = 0, fez = false; const cartoes = [], cobrancas = [];
      const {casos, parou} = partida(s, {mexe: (G, vv) => { vv.trocas = true; }, faz(G, vv, rel) {
        // uma troca do técnico com o cartão na tela
        const c = A.casoNaTela(vv, rel.t); if (fez || !c?.volta || c.cobra != null || rel.t < c.cartao || G.partida.min === 45 || G.partida.min > 80) return; A.abrirTrocas(vv); A.selecionar(vv, A.painelTrocas(G, vv).sai.at(-1)); fez = A.substituir(G, vv, A.painelTrocas(G, vv).entram[0].id); expect(fez).toBe(true); A.continuar(G, vv);
      }, viu(G, vv, rel, P, r) {
        const c = A.casoNaTela(vv, rel.t); if (c && c !== era && c.tipo !== "les") { cartoes.push(c); min = G.partida.min; } era = c;
        if (!c || c.tipo === "les") return; expect(G.partida.min).toBe(min); if (r.troca) { trocas++; expect(c.cobra).toBe(null); expect(rel.t).toBeGreaterThan(c.cartao); }
        if (c.cobra == null) return; expect(r.troca).toBeFalsy(); if (r.lance) { cobrancas.push(c); bate = k++ % 3 ? rel.t + 700 : Infinity; expect(c.cobra).toBe(rel.t); expect(vv.gol.ate - rel.t).toBe(Math.round(A.CASO_MS.cobranca / A.RITMO_CAMPO[1])); }
        if (bate === Infinity) limite++; else if (rel.t >= bate) { cobradas++; expect(A.cobrouCaso(vv, rel.t)).toBe(true); expect(A.casoNaTela(vv, rel.t)).toBe(null); expect(A.cobrouCaso(vv, rel.t)).toBe(false); }
      }}); expect(cobrancas).toEqual(parou ? cartoes.slice(0, -1) : cartoes);  // (sem goleiro no banco da vez, o teste para na troca obrigatória, que vem antes da cobrança)
      expect(cartoes.length).toBe(casos.filter(c => c.tipo !== "les").length);
    }
    expect(cobradas).toBeGreaterThan(10); expect(limite).toBeGreaterThan(50); expect(trocas).toBeGreaterThan(4); expect(Object.keys(A.COBRANCAS)).toEqual(["fal", "livre", "meta"]);
  });
  test("numa expulsão, a cobrança (e a troca do goleiro) espera ele deixar o campo; a tela diz quando foi, ou vale o prazo", () => {
    let vistas = 0, prazo = 0;
    for (const s of [...SEMENTES, 52, 60, 71, 77]) { let quando = null; partida(s, {mexe: (G, vv) => { vv.trocas = true; }, viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t); if (c?.tipo === "am") expect(A.expulsoSaiu(vv, rel.t)).toBe(false); if (c?.tipo !== "vm") return; if (rel.t < c.cartao) { quando = null; expect(A.expulsoSaiu(vv, rel.t)).toBe(false); return; }
      if (quando == null) quando = (vistas + prazo) % 3 ? c.sai + 1500 : Infinity;
      if (c.cobra == null && !c.saiu && A.festa(vv, rel.t)) { expect(r.troca).toBeFalsy(); expect(vv.pausa).not.toBe("lesao"); if (rel.t >= quando) { vistas++; expect(A.expulsoSaiu(vv, rel.t)).toBe(true); expect(A.expulsoSaiu(vv, rel.t)).toBe(false); expect(A.festa(vv, rel.t)).toBe(null); expect(A.casoNaTela(vv, rel.t)).toBe(c); } }
      if (c.cobra != null && r.lance) { if (!c.saiu) { prazo++; expect(c.cobra - c.sai).toBeGreaterThanOrEqual(Math.round(A.CASO_MS.sair / A.RITMO_CAMPO[1])); } expect(A.expulsoSaiu(vv, rel.t)).toBe(false); }
      if (!r.lance) return;
      // no campo visto de cima: ele vai para fora da lateral, e fica lá na cobrança
      const q = F.quadroNoCaso(G, A.partidaNaTela(G, vv, rel.t), G.partida.min, c), fora = F.quadroDoExpulso(q, c), o = fora.jog.find(j => j.id === c.id); expect(F.comoSeVe(fora).jog.find(j => j.id === c.id).y).toBeLessThan(0); expect(o.marca).toBe("vm"); expect(fora.lance).not.toBe(q.lance); expect(fora.jog.filter(j => j !== o)).toEqual(q.jog.filter(j => j.id !== c.id));
      expect(F.quadroDaCobranca(q, c).jog.find(j => j.id === c.id)).toEqual(o);
      // o vermelho não muda a falta de lugar, e ninguém salta por haver um a menos
      const era = F.quadroDoCaso(F.quadroDoCampo(G, c.antes, G.partida.min), c); expect(q.bola).toEqual(era.bola); expect(q.lance).toBe(era.lance); for (const j of q.jog) { const e = era.jog.find(e => e.id === j.id); if (e) expect([j.x, j.y]).toEqual([e.x, e.y]); }
    }}); }
    expect(vistas).toBeGreaterThan(2); expect(prazo).toBeGreaterThan(0);
  });
  test("no campo visto de cima, quem já foi expulso no mesmo minuto segue fora na falta seguinte", () => {
    let c = null; partida(5, {viu(G, vv, rel) { const k = A.casoNaTela(vv, rel.t); if (!c && k) c = {G, k, m: G.partida.min, T: A.partidaNaTela(G, vv, rel.t)}; }}); expect(c).toBeTruthy();
    const {k, m, T} = c, o = F.quadroNoCaso(c.G, T, m, k).jog.find(j => j.id !== k.id && j.s === "M" && j.y > 5), L = {...T.L, [o.l]: {...T.L[o.l], on: T.L[o.l].on.filter(i => i !== o.id)}}, ev = [...T.ev, [m, "vm", o.id, o.l]];
    for (const q of [F.quadroNoCaso(c.G, {...T, L, ev}, m, k), F.quadroNoCaso(c.G, {...T, L, ev}, m, {...k, antes: {...k.antes, L, ev}})]) expect(q.jog.find(j => j.id === o.id)).toMatchObject({marca: "vm", y: F.quadroDoExpulso(q, o).jog.find(j => j.id === o.id).y});
  });
  test("na cobrança, no campo visto de cima: a bola fora da área de quem fez a falta, o batedor atrás dela, os adversários a 9,15 m", () => {
    let n = 0, metas = 0;
    for (const s of [...SEMENTES, 52, 60, 71, 77]) partida(s, {viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t); if (!c || c.cobra == null || !r.lance) return; n++; const caso = F.quadroNoCaso(G, A.partidaNaTela(G, vv, rel.t), G.partida.min, c), q = F.quadroDaCobranca(caso, c), {x, y} = q.bola, o = q.jog.find(j => j.id === c.id); expect(q.lance).not.toBe(caso.lance); expect(q.jog.length).toBe(caso.jog.length);
      const l = c.volta === "meta" ? c.l : c.l === "h" ? "a" : "h", b = q.jog.find(j => j.id === q.bola.dono), f = l === "h" ? 1 : -1; expect(b.l).toBe(l); expect(b.id === c.id).toBe(c.volta === "meta"); expect((x - b.x) * f).toBeGreaterThan(0.9); expect(Math.hypot(b.x - x, b.y - y)).toBeLessThan(2.5);
      for (const j of q.jog) { if (j.marca === "vm") { expect(q.virado ? 64 - j.y : j.y).toBeLessThan(0); continue; } expect(j.x).toBeGreaterThanOrEqual(1); expect(j.x).toBeLessThanOrEqual(99); if (j.l !== l && j.s !== "G" && j.x > 1 && j.x < 99 && j.y > 1 && j.y < 63) expect(Math.hypot(j.x - x, j.y - y)).toBeGreaterThan(F.CAMPINHO.raio); }
      if (c.volta === "meta") { metas++; expect(l === "h" ? x : 100 - x).toBeLessThan(6); } else expect(Math.abs(y - 32) < 19.1 && (o.l === "h" ? x : 100 - x) < 15.6, `${x} ${y}`).toBe(false);
    }}); expect(n).toBeGreaterThan(20);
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
  test("no campo visto de cima, os dois e a bola se encontram, dentro do campo; quem faz a falta, fora da área dele", () => {
    let faltas = 0, sos = 0, goleiros = 0;
    for (const s of SEMENTES) partida(s, {viu(G, vv, rel, P, r) {
      const c = A.casoNaTela(vv, rel.t); if (!c || !r.lance || c.cobra != null) return; const antes = F.quadroDoCampo(G, A.partidaNaTela(G, vv, rel.t), G.partida.min), q = F.quadroDoCaso(antes, c), o = q.jog.find(j => j.id === c.id), perto = q.jog.filter(j => j.l !== c.l && Math.hypot(j.x - o.x, j.y - o.y) < 3.2);
      expect(o).toBeTruthy(); expect(q.jog.length).toBe(antes.jog.length); expect(q.lance).not.toBe(antes.lance); for (const j of [...q.jog, q.bola]) { expect(j.x).toBeGreaterThanOrEqual(0); expect(j.x).toBeLessThanOrEqual(100); expect(j.y).toBeGreaterThanOrEqual(0); expect(j.y).toBeLessThanOrEqual(64); }
      expect(Math.hypot(q.bola.x - o.x, q.bola.y - o.y)).toBeLessThan(4); const u = o.l === "h" ? o.x : 100 - o.x; if (o.s === "G") { goleiros++; expect(u).toBeLessThan(21); } if (A.foiFalta(c)) expect(u < 15.6 && Math.abs(o.y - 32) < 19.1).toBe(false);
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
