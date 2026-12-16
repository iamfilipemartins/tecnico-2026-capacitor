// Teste de equivalência da partida ao vivo (tests/unidade/aovivo-equivalencia*.test.js): a partida ao vivo do motor
// (src/aovivo.ts e src/narrador.ts) faz o mesmo que a interface web fazia antes de ela ir para o motor (a cópia do código
// antigo está em tests/referencia/). Temporadas inteiras são jogadas ao vivo, minuto a minuto, por um técnico automático
// que pausa, troca, muda a estratégia e a velocidade, resolve lesões e goleiro expulso, assiste à Copa e ao playoff, pula
// para o fim e pula a disputa de pênaltis. Os dois lados (antigo e novo) começam do mesmo jogo, com a mesma sorte e as
// mesmas decisões. A cada disparo do relógio são registrados o minuto, o estado da tela, o placar, os eventos, a narração
// (P.narr, P.nst e o card do jogo ao vivo) e o painel de trocas; a cada salvamento e no fim de cada jogo, o jogo compactado
// inteiro (compactar). Os dois registros têm de ser iguais.
import {expect} from "vitest";
import {createHash} from "node:crypto";
import {motorNovo} from "./motor.js";

let M, A, C, R, VA, EM, MOT, numerarClube, conferir;
export let CLUBES;
const MOT0 = {};
/** carrega o motor e a cópia do código antigo (no beforeAll do teste) */
export async function preparar() {
  M = await motorNovo();
  A = await import("../src/aovivo.ts");
  C = await import("../src/comandos.ts");
  R = await import("../src/engine/rodada.ts");
  ({EM} = await import("../src/estado.ts"));
  ({MOT} = await import("../src/engine/nucleo.ts"));
  ({CLUBES} = await import("../src/data/base.ts"));
  ({numerarClube} = await import("../src/engine/mercado.ts"));
  VA = await import("./referencia/vivo-antigo.js");
  Object.assign(MOT0, MOT);
  // a conferência do índice de elencos (tests/sorte.js) é cara e não muda nada aqui
  conferir = globalThis.conferirIndiceElenco; globalThis.conferirIndiceElenco = false;
}
/** volta as constantes do motor e a conferência do índice (no afterAll) */
export function restaurar() { Object.assign(MOT, MOT0); globalThis.conferirIndiceElenco = conferir; }

// ---------- os dois lados, com a mesma forma: relógio virtual (tela), estado da tela (vv) e os toques ----------
// o painel de trocas nos dois lados: o que ele mostra, com quem entra pelos ids
const painel = o => o && {tipo: o.tipo, pode: o.pode, lesionados: o.lesionados, golPend: o.golPend, expulso: o.expulso, contagem: o.contagem, forca: o.forca,
  sai: o.sai, entram: o.entram.map(p => p.id), gol: o.gol, sugerido: o.sugerido, motivo: o.motivo};

// o código antigo (tests/referencia/vivo-antigo.js), do jeito que estava na interface web
function ladoAntigo() {
  for (const k of ["gol", "intPend", "golP", "golN", "toque"]) delete VA.vv[k];
  Object.assign(VA.vv, {timer: 0, pausa: "retomar", painel: false, sel: null});
  Object.assign(VA.tela, {agora: 0, ms: 0, prox: Infinity, aoSalvar: null});
  return {nome: "antigo", tela: VA.tela, vv: VA.vv, tick: VA.tick, comecar: VA.comecar, clicar: VA.clicar, estrategia: VA.estrategia, voltar: VA.voltar, render: VA.render,
    opcoes: () => painel(VA.opcoes()), cartao: VA.cartao};
}
// o motor novo, chamado como a interface web nova chama (apps/web/src/ui/vivo.js, acoes.js e voltar.js), com os timers e o
// desenho trocados pelo relógio virtual
function ladoNovo() {
  const tela = {agora: 0, ms: 0, prox: Infinity, aoSalvar: null}, vv = Object.assign(A.novoAoVivo(), {timer: 0});
  const setInterval = (_, ms) => { tela.ms = ms; tela.prox = tela.agora + ms; return 1; }, clearInterval = () => { tela.prox = Infinity; };
  const salvar = () => { if (!M.G) return; M.G.t = Date.now(); tela.aoSalvar?.(); };
  // vivo.js
  const iniciarRelogio = () => { pararRelogio(); A.iniciarAoVivo(vv); vv.timer = setInterval(tick, A.msPorMinuto(M.G)); };
  const pararRelogio = () => { clearInterval(vv.timer); vv.timer = 0; };
  const continuar = () => { if (!A.continuar(M.G, vv)) return; if (!vv.timer) vv.timer = setInterval(tick, A.msPorMinuto(M.G)); atualizarVivo(); };
  const apitoFinal = () => { A.apitoFinal(M.G, vv); fimNaTela(); };
  const fimNaTela = () => { pararRelogio(); render(); salvar(); };
  const render = () => {
    const G = M.G; if (G && G.clube) numerarClube(G, G.clube, false);
    if (!G.partida) return;
    if (!R.minhaPartida(G)) { if (vv.pausa) iniciarRelogio(); return; }  // pAssistir
    A.abrirAoVivo(G, vv); atualizarVivo();  // pAoVivo
  };
  const atualizarVivo = () => { if (M.G.partida && R.minhaPartida(M.G) && vv.painel) A.painelTrocas(M.G, vv); };  // trocaHTML
  function tick() {
    const G = M.G; if (!G || vv.toque) return;
    const r = A.passo(G, vv, tela.agora);
    if (r.o === "nada") return;
    if (r.o === "fim") { fimNaTela(); return; }
    if (r.o === "cobranca") { atualizarVivo(); if (r.salvar) salvar(); return; }
    if (r.salvar) salvar();
    if (r.o === "disputa") { atualizarVivo(); return; }
    if (!vv.pausa) atualizarVivo(); else render();
  }
  // acoes.js: começar os jogos e os toques do jogo ao vivo
  const comecar = () => { iniciarRelogio(); render(); salvar(); };
  function clicar(t) {
    const G = M.G, d = t.dataset ||= {};
    if (!G || !G.partida) return;
    if (t.id === "vivoPausa") { A.pausar(vv, "manual"); atualizarVivo(); return; }
    if (t.id === "vivoDisp") { if (A.pularDisputa(G, vv)) fimNaTela(); return; }
    if (t.id === "vivoVel") { const ms = A.mudarVelocidade(G); if (vv.timer) { clearInterval(vv.timer); vv.timer = setInterval(tick, ms); } atualizarVivo(); salvar(); return; }
    if (t.id === "vivoPular") { A.pularParaOFim(G, vv); fimNaTela(); return; }
    if (t.id === "vivoSeguir") { continuar(); return; }
    if (t.id === "vivoTrocas") { A.abrirTrocas(vv); atualizarVivo(); return; }
    if (t.id === "vivoFechar") { A.fecharTrocas(vv); atualizarVivo(); return; }
    if (d.sai) { A.selecionar(vv, +d.sai); atualizarVivo(); return; }
    if (d.entra && vv.sel != null) { if (A.substituir(G, vv, +d.entra)) salvar(); atualizarVivo(); return; }
    if (t.id === "vivoSem") { if (A.ficarSemTroca(G, vv)) salvar(); atualizarVivo(); return; }
    if (d.saig) { A.selecionar(vv, +d.saig); atualizarVivo(); return; }
    if (d.entrag || d.gol || t.id === "vivoSemGol") {
      const feito = t.id === "vivoSemGol" ? A.seguirSemGoleiro(G, vv) : d.gol ? A.improvisarNoGol(G, vv, +d.gol) : A.goleiroDoBanco(G, vv, +d.entrag);
      if (feito) salvar();
      atualizarVivo();
    }
  }
  const estrategia = v => { if (M.G.partida) { C.mudarEstrategiaAoVivo(M.G, v); salvar(); atualizarVivo(); } };
  const voltar = () => { if (!M.G.partida) return false; if (!A.voltarAoVivo(vv)) return false; atualizarVivo(); return true; };  // voltar.js
  return {nome: "novo", tela, vv, tick, comecar, clicar, estrategia, voltar, render,
    opcoes: () => painel(A.painelTrocas(M.G, vv)), cartao: () => M.G.partida ? A.cartaoNarrador(M.G, vv, tela.agora) : null};
}

// ---------- o técnico automático ----------
// as decisões vêm de uma sorte própria (a do jogo continua só do motor), a mesma nos dois lados
function mulberry(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ESTS = ["equilibrado", "posse", "retranca", "ataque"];
const hash = x => createHash("sha1").update(x).digest("hex").slice(0, 16);
const compacto = () => { const c = M.compactar(M.G); return hash(c.meta + "|" + c.jog); };

/** uma temporada inteira jogada ao vivo pelo técnico automático, primeiro com o código antigo e depois com o motor novo, a
 *  partir do mesmo jogo: clube, semente da sorte, em mais, constantes do motor (MOT) multiplicadas e, com pularCopa false,
 *  os jogos do seu time na Copa vão até o fim (com a disputa de pênaltis ao vivo, se houver). Devolve, de cada
 *  lado, o registro (log) e quantas vezes cada situação apareceu (cont) */
export function temporada({semente, clube, mais = null, pularCopa = true}) {
  // jogo novo, com a sorte e o estado do motor do começo
  Object.assign(MOT, MOT0); if (mais) for (const [k, f] of Object.entries(mais)) MOT[k] *= f;
  Object.assign(EM, {compSus: null, diaJogo: null, salvoIncompat: false});
  globalThis.reiniciarSorte(semente);
  const G0 = C.novaCarreira(M.BASE, clube, false);
  const rodar = T => {
    globalThis.reiniciarSorte(semente + 1);
    Object.assign(EM, {compSus: null, diaJogo: null, salvoIncompat: false});
    const G = structuredClone(G0); M.G = G;
    const dec = mulberry(semente * 7 + 1), pick = xs => xs[Math.floor(dec() * xs.length)];
    const log = [], cont = {};
    const conta = k => { cont[k] = (cont[k] || 0) + 1; };
    T.tela.aoSalvar = () => log.push(`salvo ${G.partida?.min ?? "-"} ${compacto()}`);
    // painel de trocas aberto: resolve o que ele pede (a troca obrigatória, o goleiro, ou trocas à vontade)
    const resolverPainel = () => {
      for (let n = 0; T.vv.painel && G.partida && n < 8; n++) {
        const o = T.opcoes(); conta("painel " + o.tipo); log.push("painel " + JSON.stringify(o) + " sel " + T.vv.sel);
        if (o.tipo === "goleiro") {
          if (dec() < 0.4) T.clicar({dataset: {saig: String(pick(o.sai))}});
          T.clicar({dataset: {entrag: String(pick(o.entram))}});
        } else if (o.tipo === "improvisar") {
          // seguir sem goleiro: na tela, só quando ninguém pode ir para o gol (raro demais para aparecer aqui); o toque é o mesmo
          if (dec() < 0.3) { T.clicar({id: "vivoSemGol"}); conta("sem goleiro"); } else T.clicar({dataset: {gol: String(dec() < 0.5 ? o.gol[0] : pick(o.gol))}});
        }
        else if (o.tipo === "semGoleiro") T.clicar({id: "vivoSemGol"});
        else if (o.tipo === "semTroca") T.clicar({id: "vivoSem"});
        else if (o.tipo === "acabou") T.clicar({id: "vivoFechar"});
        else {
          if (dec() < 0.3) T.clicar({dataset: {sai: String(pick(o.sai))}});
          let o2 = T.opcoes();
          if (!o2.entram.length) { T.clicar({dataset: {sai: String(o2.sai[0])}}); o2 = T.opcoes(); }  // ninguém do banco pode entrar no lugar dele
          if (!o2.entram.length) { T.clicar({id: "vivoFechar"}); conta("ninguém para entrar"); return; }
          T.clicar({dataset: {entra: String(pick(o2.entram))}}); conta("troca");
          if (T.vv.pausa !== "lesao" && dec() < 0.5) T.clicar({id: dec() < 0.5 ? "vivoFechar" : "vivoSeguir"});
        }
      }
    };
    // trocas à vontade: abre o painel e troca uma ou duas vezes (às vezes, todas as que restam)
    const trocas = () => {
      T.clicar({id: "vivoTrocas"}); conta("abre trocas");
      for (let k = 0, n = dec() < 0.1 ? 5 : 1 + Math.floor(dec() * 2); k < n && T.vv.painel; k++) {
        const o = T.opcoes(); log.push("painel " + JSON.stringify(o) + " sel " + T.vv.sel);
        if (o.tipo !== "trocar") { T.clicar({id: "vivoFechar"}); break; }
        if (dec() < 0.6) T.clicar({dataset: {sai: String(pick(o.sai))}});
        const o2 = T.opcoes();
        if (o2.entram.length) { T.clicar({dataset: {entra: String(pick(o2.entram))}}); conta("troca"); }
      }
      if (dec() < 0.3) T.clicar({id: "vivoFechar"}); else if (dec() < 0.2) voltar();
    };
    const voltar = () => log.push("voltar " + T.voltar());
    const agir = () => {
      const P = R.minhaPartida(G), vv = T.vv;
      if (!P) { if (dec() < 0.01) { conta("pular assistindo " + G.partida.tipo); T.clicar({id: "vivoPular"}); } return; }
      if (P.penK != null) {
        // uma disputa vai até o fim, a seguinte é pulada no meio, e assim por diante
        const r = dec(); conta("disputa"); if (!P.penT) conta("disputas");
        if (vv.pausa) { T.clicar({id: "vivoSeguir"}); return; }
        if ((cont.disputas + semente) % 2 === 0 && r < 0.05) { T.clicar({id: "vivoDisp"}); conta("pular disputa"); } else if (r < 0.06) { voltar(); conta("pausa disputa"); } else if (r < 0.08) T.clicar({id: "vivoVel"});
        return;
      }
      if (vv.pausa === "lesao") { conta("lesão"); if (dec() < 0.2) voltar(); resolverPainel(); if (G.partida && T.vv.pausa) T.clicar({id: "vivoSeguir"}); return; }
      if (vv.pausa === "intervalo") {
        conta("intervalo");
        if (dec() < 0.5) trocas();
        if (dec() < 0.3) T.estrategia(pick(ESTS));
        T.clicar({id: "vivoSeguir"}); return;
      }
      if (vv.pausa) { if (vv.painel) resolverPainel(); if (G.partida) T.clicar({id: "vivoSeguir"}); return; }
      const r = dec();
      if (r < (G.partida.tipo !== "copa" ? 0.004 : pularCopa ? 0.0015 : 0)) { T.clicar({id: "vivoPular"}); conta("pular"); }
      else if (r < 0.02) trocas();
      else if (r < 0.03) { T.estrategia(pick(ESTS)); conta("estratégia"); }
      else if (r < 0.035) { T.clicar({id: "vivoVel"}); conta("velocidade"); }
      else if (r < 0.04) T.clicar({id: "vivoPausa"});
      else if (r < 0.045) { voltar(); conta("voltar"); }
    };
    // o seu jogo depois de cada disparo do relógio
    const estado = () => {
      const P = G.partida && R.minhaPartida(G), vv = T.vv, n = T.cartao();
      return JSON.stringify([G.partida?.min, vv.pausa, vv.painel, vv.sel ?? null, !!vv.intPend, vv.gol ?? null, vv.golP ? [vv.golP === P, vv.golN] : null, T.tela.ms, T.tela.prox,
        P ? [P.gh, P.ga, P.ev.length, P.ev.at(-1), P.narr?.length, P.narr?.at(-1), P.nst, P.penK, P.penT, P.pend, P.golPend] : null, n && [n.k, n.tit, n.txt, n.cls]]);
    };
    for (let passos = 0; passos < 1000 && G.fase !== "fim"; passos++) {
      // o botão principal (ou "Ver a Copa", às vezes)
      if (C.podeAssistirCopa(G) && dec() < 0.6) { C.assistirCopa(G); T.comecar(); conta("assiste à Copa"); }
      else if (C.proximoPasso(G) === "jogo") T.comecar(); else { T.render(); continue; }
      conta("jogo " + G.partida.tipo + (R.minhaPartida(G) ? "" : " assistindo"));
      for (let g = 0; G.partida && g < 20000; g++) {
        agir();
        if (!G.partida) break;
        if (T.tela.prox === Infinity) throw new Error("relógio parado com jogo em andamento");
        T.tela.agora = T.tela.prox; T.tela.prox += T.tela.ms;
        const disputa = R.minhaPartida(G)?.penK != null;
        T.tick();
        if (T.vv.intPend) conta("gol aos 45");
        if (disputa && !G.partida) conta("apito depois da disputa");
        log.push(estado());
      }
      if (G.partida) throw new Error("jogo sem fim");
      // fim do jogo: o jogo compactado e a narração do seu jogo
      const meu = G.ult && [...G.ult.A, ...G.ult.B].find(j => j.h === G.clube || j.a === G.clube);
      log.push(`fim ${compacto()} ${hash(JSON.stringify(meu?.narr ?? null))}`);
      if (meu?.narr) conta("narração");
      if (meu?.pen) conta("pênaltis");
    }
    return {log, cont};
  };
  return {antigo: rodar(ladoAntigo()), novo: rodar(ladoNovo())};
}
// compara os registros e, na primeira diferença, mostra onde foi
export function comparar({antigo, novo}) {
  const n = Math.max(antigo.log.length, novo.log.length);
  for (let i = 0; i < n; i++) if (antigo.log[i] !== novo.log[i]) expect({i, aqui: novo.log.slice(i, i + 3), antes: novo.log.slice(Math.max(0, i - 3), i)}).toEqual({i, aqui: antigo.log.slice(i, i + 3), antes: antigo.log.slice(Math.max(0, i - 3), i)});
  expect(novo.cont).toEqual(antigo.cont);
}
