// Cópia da lógica do jogo ao vivo da interface web de antes de ela ir para o motor (só para o teste de equivalência,
// tests/unidade/aovivo-equivalencia.test.js): o relógio, as pausas, a disputa de pênaltis e o apito final (vivo.js), a
// comemoração do gol (golNoPainel, em painel.js), os toques do jogo ao vivo (o bloco "if (G && G.partida)" de acoes.js), o
// botão voltar (voltar.js) e o painel de trocas (trocaHTML, em vivo.js), que aqui devolve as listas do painel em vez do HTML
// (o jogador selecionado é acertado do mesmo jeito). A tela virou o objeto tela: relógio virtual, o setInterval do jogo
// (só o intervalo e o próximo disparo) e os ganchos de salvar; desenhar é só o que mexe no estado (render: numerarClube e
// pAoVivo/pAssistir; atualizarVivo: o painel de trocas).
import {G} from "../../src/estado.ts";
import {fe, rendeFolego} from "../../src/engine/nucleo.ts";
import {SUB, banco, contar, ficarSem, intervalo, papel, podeTrocar, trocaPermitida, trocar} from "../../src/engine/partida.ts";
import {candidatosGol, goleirosNoBanco, idxLado, improvisadoAuto, improvisarGoleiro, linhaLivre, saiParaGoleiro, semGoleiro, trocarPorGoleiro} from "../../src/engine/goleiro.ts";
import {iniciarPerna, ladoDe, minhaPartida, pendente, rodarAte} from "../../src/engine/rodada.ts";
import {concluirPerna} from "../../src/engine/temporada.ts";
import {numerarClube} from "../../src/engine/mercado.ts";
import {penaltis} from "../../src/engine/lances.ts";
import {empateCopa} from "../../src/engine/copa.ts";
import {decidirPenaltis, fecharJogos, mudarEstrategiaAoVivo, proximaVelocidade} from "../../src/comandos.ts";
import {narrarVivo, registrarNarracao, rodarNarrando} from "./narrador-antigo.js";

// ---------- a tela ----------
// agora: relógio virtual (ms); ms e prox: o setInterval do jogo (Infinity: parado); aoSalvar: o teste anota o jogo salvo
export const tela = {agora: 0, ms: 0, prox: Infinity, aoSalvar: null};
export const agora = () => tela.agora;
const setInterval = (_, ms) => { tela.ms = ms; tela.prox = tela.agora + ms; return 1; };
const clearInterval = () => { tela.prox = Infinity; };
const salvar = () => { if (!G) return; G.t = Date.now(); tela.aoSalvar?.(); };
const telaLigada = () => {}, topo = () => {}, scrollTo = () => {}, vibrar = () => {};
const S = {aba: "jogo"}, $ = () => true;
export function render() {
  if (G && G.clube) numerarClube(G, G.clube, false);
  if (!G.partida) return;
  if (!minhaPartida(G)) { if (vv.pausa) iniciarRelogio(); return; }  // pAssistir
  if (pendente(G)) { vv.pausa = "lesao"; vv.painel = true; }  // pAoVivo
  atualizarVivo();
}
export function atualizarVivo() { if (G.partida && minhaPartida(G) && vv.painel) opcoes(); }
// comentário no alto do jogo ao vivo
export const cartao = () => G.partida && minhaPartida(G) ? narrarVivo(minhaPartida(G), G.partida.min) : null;

// ---------- vivo.js ----------
export const MIN_MS = 600;  // o ritmo de agora (eram 250); nos pênaltis, uma cobrança a cada 2 disparos (eram 4)
export const vv = {timer: 0, pausa: "retomar", painel: false, sel: null};
export const MIN_MS_ASSISTIR = Math.min(MIN_MS, 150);
export function iniciarRelogio() { pararRelogio(); telaLigada(true); vv.pausa = null; vv.painel = false; vv.sel = null; vv.timer = setInterval(tick, G && G.partida && !minhaPartida(G) ? MIN_MS_ASSISTIR : MIN_MS / (G.vel || 1)); }
export function pararRelogio() { clearInterval(vv.timer); vv.timer = 0; telaLigada(false); }
export function pausar(motivo) { vv.pausa = motivo; }
export function continuar() { if (pendente(G)) return; vv.pausa = null; vv.painel = false; vv.sel = null; if (!vv.timer) { vv.timer = setInterval(tick, MIN_MS / (G.vel || 1)); telaLigada(true); } atualizarVivo(); topo(G.clube); scrollTo(0, 0); }
export function apitoFinal() {
  pararRelogio(); vv.gol = null; vv.intPend = false;
  const P0 = decidirPenaltis(G);
  registrarNarracao(P0, true);
  fecharJogos(G);
  render(); salvar(); scrollTo(0, 0);
}
export function iniciarDisputa() {
  const P = minhaPartida(G);
  if (!P || G.partida.tipo !== "copa" || !empateCopa(P)) return false;
  if (!P.pen) P.pen = penaltis(G, P);
  if (P.penK == null) { P.penK = 0; P.penT = 0; }
  salvar(); atualizarVivo(); topo(G.clube);
  return true;
}
export function passoDisputa(P) {
  P.penT = (P.penT || 0) + 1;
  if (P.penT % 2) return;
  if (P.penK < P.pen.seq.length) { P.penK++; atualizarVivo(); if (P.penK % 4 === 0) salvar(); return; }
  if (P.penT >= (P.pen.seq.length + 2) * 2) apitoFinal();
}
export function tick() {
  if (!G || !G.partida || vv.pausa || vv.toque) return;
  if (vv.gol && agora() < vv.gol.ate) return;
  const Pm = minhaPartida(G);
  if (Pm && Pm.penK != null) { passoDisputa(Pm); return; }
  if (vv.intPend) {
    vv.intPend = false;
    if (G.partida.min === 45 && Pm) { registrarNarracao(Pm); pausar("intervalo"); salvar(); if (S.aba === "jogo") render(); topo(G.clube); return; }
  }
  if (G.partida.min >= 90 && !pendente(G)) { if (!iniciarDisputa()) apitoFinal(); return; }
  if (Pm && vv.golP !== Pm) { vv.golP = Pm; vv.golN = Pm.gh + Pm.ga; vv.intPend = false; }
  rodarAte(G, G.partida.min + 1, true);
  golNoPainel(minhaPartida(G));
  registrarNarracao(minhaPartida(G));
  const m = G.partida.min;
  if (pendente(G)) { const Pp = pendente(G); pausar("lesao"); vv.painel = true; vv.sel = Pp.golPend != null ? null : Pp.pend[0]; salvar(); }
  else if (m >= 90) { if (!(vv.gol && agora() < vv.gol.ate)) { if (!iniciarDisputa()) apitoFinal(); return; } }
  else if (m === 45 && minhaPartida(G)) { if (vv.gol && agora() < vv.gol.ate) vv.intPend = true; else { pausar("intervalo"); salvar(); } }
  else if (m % 10 === 0) salvar();
  if (S.aba === "jogo") { if ($("vivoBox") && !vv.pausa) atualizarVivo(); else render(); }
  topo(G.clube);
}
// painel de trocas (trocaHTML): as listas que ele mostra, com o selecionado acertado como antes
export function opcoes() {
  const P = minhaPartida(G), l = ladoDe(P, G.clube);
  const L = P.L[l], m = G.partida.min, pode = podeTrocar(P, l, m), banc = banco(G, P, l);
  const lesionados = P.pend.filter(id => L.on.includes(id)), forcado = lesionados.length > 0, semGol = P.golPend != null;
  const porPos = (x, y) => "GDMA".indexOf(papel(G, L, x)) - "GDMA".indexOf(papel(G, L, y)) || fe(G.P[y]) - fe(G.P[x]);
  const c0 = contar(G, L), forca = idxLado(G, L);
  const expulso = semGol && L.fora.some(x => x[0] === P.golPend && x[1] === "vm");
  const o = {tipo: "", pode, lesionados, golPend: semGol ? P.golPend : null, expulso, contagem: c0, forca, sai: [], entram: [], gol: [], sugerido: null, motivo: null};
  if (semGol) {
    const gks = goleirosNoBanco(G, P, l);
    const ls = [...new Set(linhaLivre(G, L).concat(lesionados))].filter(id => L.on.includes(id) && G.P[id].s !== "G").sort(porPos);
    if (pode && gks.length && ls.length) {
      if (!ls.includes(vv.sel)) vv.sel = saiParaGoleiro(G, P, l);
      return {...o, tipo: "goleiro", sai: ls, entram: gks};
    }
    const motivo = !pode ? (L.sub >= SUB.max ? "trocas" : "paradas") : !gks.length ? "goleiro" : "linha";
    const sug = improvisadoAuto(G, P, l), cand = candidatosGol(G, P, l).sort((x, y) => (y === sug) - (x === sug) || porPos(x, y));
    if (!cand.length) return {...o, tipo: "semGoleiro", motivo};
    return {...o, tipo: "improvisar", motivo, gol: cand, sugerido: sug ?? null};
  }
  if (forcado) {
    const p = G.P[lesionados[0]], ps = papel(G, L, p.id), temReserva = banc.some(x => trocaPermitida(G, L, p.id, x.id));
    if (!(pode && temReserva)) return {...o, tipo: "semTroca", motivo: !pode ? (L.sub >= SUB.max ? "trocas" : "paradas") : ps === "G" ? "goleiro" : "banco"};
  } else if (!pode) return {...o, tipo: "acabou", motivo: L.sub >= SUB.max ? "trocas" : "paradas"};
  const emCampo = forcado ? lesionados : L.on.filter(id => id !== L.gol).sort(porPos);
  if (!emCampo.includes(vv.sel)) vv.sel = emCampo[0];
  const ps = papel(G, L, vv.sel);
  const entram = banc.filter(x => trocaPermitida(G, L, vv.sel, x.id)).sort((x, y) => (x.s !== ps) - (y.s !== ps) || "GDMA".indexOf(x.s) - "GDMA".indexOf(y.s) || fe(y) * rendeFolego(L.en, y.id) - fe(x) * rendeFolego(L.en, x.id));
  return {...o, tipo: "trocar", sai: emCampo, entram};
}
export function obrigFeita(P) { vv.sel = P.pend[0] ?? null; if (!pendente(G)) { pausar("manual"); vv.painel = false; } }

// ---------- golNoPainel (painel.js) ----------
export const GOL_MS = 2000;
export function golNoPainel(P) {
  if (!P) return;
  const n = P.gh + P.ga;
  if (vv.golP === P && n > vv.golN) {
    const e = P.ev.filter(x => x[1] === "gol").pop();
    vv.gol = {ate: agora() + GOL_MS, l: e ? e[3] : "h"}; vibrar();
  }
  vv.golP = P; vv.golN = n;
}

// ---------- acoes.js: começar os jogos (botão Jogar ou Ver a Copa) e os toques do jogo ao vivo ----------
export function comecar() { S.aba = "jogo"; iniciarRelogio(); render(); salvar(); scrollTo(0, 0); }
// t: {id, dataset}
export function clicar(t) {
  t.dataset ||= {};
  if (G && G.partida) {
    const P = minhaPartida(G), l = P ? ladoDe(P, G.clube) : null;
    if (t.id === "vivoPausa") { pausar("manual"); atualizarVivo(); topo(G.clube); return; }
    if (t.id === "vivoDisp" && P && P.pen) { P.penK = P.pen.seq.length; apitoFinal(); return; }
    if (t.id === "vivoVel") { const vel = proximaVelocidade(G); if (vv.timer) { clearInterval(vv.timer); vv.timer = setInterval(tick, MIN_MS / vel); } atualizarVivo(); salvar(); return; }
    if (t.id === "vivoPular") {
      G.aviso = ""; rodarNarrando(G, 90);
      if (!P && G.partida.tipo === "playoff" && G.po.perna === 0) { concluirPerna(G, true); iniciarPerna(G); rodarAte(G, 90, false); }
      apitoFinal(); return;
    }
    if (t.id === "vivoSeguir") { continuar(); return; }
    if (t.id === "vivoTrocas") { if (!vv.pausa) pausar("manual"); vv.painel = true; vv.sel = null; atualizarVivo(); topo(G.clube); return; }
    if (t.id === "vivoFechar") { vv.painel = false; atualizarVivo(); return; }
    if (t.dataset.sai) { vv.sel = +t.dataset.sai; atualizarVivo(); return; }
    if (t.dataset.entra && vv.sel != null) {
      if (trocar(G, P, l, vv.sel, +t.dataset.entra, G.partida.min)) {
        P.pend = P.pend.filter(id => id !== vv.sel); vv.sel = null;
        if (vv.pausa === "lesao" && !pendente(G)) { pausar("manual"); vv.painel = false; }
        salvar();
      }
      atualizarVivo(); topo(G.clube); return;
    }
    if (t.id === "vivoSem") {
      const id = P.pend[0], gol = papel(G, P.L[l], id) === "G";
      ficarSem(P, l, id, "les"); P.pend = P.pend.slice(1);
      if (gol) semGoleiro(G, P, l, id, G.partida.min, true);
      obrigFeita(P); salvar(); atualizarVivo(); return;
    }
    if (t.dataset.saig) { vv.sel = +t.dataset.saig; atualizarVivo(); return; }
    if (t.dataset.entrag || t.dataset.gol || t.id === "vivoSemGol") {
      const m = G.partida.min, feito = t.id === "vivoSemGol" || (t.dataset.gol ? improvisarGoleiro(G, P, l, P.golPend, +t.dataset.gol, m) : vv.sel != null && trocarPorGoleiro(G, P, l, P.golPend, vv.sel, +t.dataset.entrag, m));
      if (feito) { P.golPend = null; obrigFeita(P); salvar(); }
      atualizarVivo(); topo(G.clube); return;
    }
    return;
  }
}
// a estratégia do seu time no jogo ao vivo (o seletor embaixo do painel)
export function estrategia(v) { if (G.partida) { mudarEstrategiaAoVivo(G, v); salvar(); atualizarVivo(); } }
// botão "Pular para o fim" da barra de baixo (escondida no jogo ao vivo)
export function jogar() { if (G.partida) { G.aviso = ""; rodarNarrando(G, 90); apitoFinal(); } }

// ---------- voltar.js (o jogo ao vivo) ----------
export function voltar() {
  if (G.partida) {
    if (vv.painel && vv.pausa !== "lesao") { vv.painel = false; atualizarVivo(); return true; }
    if (!vv.pausa) { pausar("manual"); atualizarVivo(); return true; }
    return false;
  }
  return false;
}
