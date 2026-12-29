// Relógio da partida ao vivo: o setInterval da tela (um minuto de jogo a cada msPorMinuto), a tela ligada enquanto ele
// anda, a vibração no gol do seu jogo, o salvamento quando o motor pede e o app em segundo plano (o relógio para e o jogo
// fica pausado). As regras estão em @jogo/motor/aovivo; aqui ficam o timer e o redesenho. Versão web: iniciarRelogio,
// pararRelogio, continuar, tick, fimNaTela e pAssistir em vivo.js, golNoPainel em painel.js e os toques de acoes.js.
import {AccessibilityInfo, AppState} from "react-native";
import {G} from "@jogo/motor/estado";
import {abrirAoVivo, abrirCena, abrirTrocas, casoNaTela, cobrouCaso, continuar as continuarNoMotor, deixa, etapaDaFesta, expulsoSaiu, houveCaso, iniciarAoVivo, msPorMinuto, mudarVelocidade, parada, passo, pausar, pularDisputa, pularFesta, pularParada, pularParaOFim} from "@jogo/motor/aovivo";
import type {Jogo, Lado} from "@jogo/motor/tipos";
import {avisar, salvar} from "../../jogo";
import {plataforma} from "../../plataforma";
import {gravarPendentes} from "../../plataforma/armazem";
import {vv} from "./estado";
import {anunciarGol} from "./anuncio";

let timer: ReturnType<typeof setInterval> | null = null, golT: ReturnType<typeof setTimeout> | undefined, parT: ReturnType<typeof setTimeout> | undefined;
// preferência do aparelho por menos movimento: o gol é comemorado sem a cena (replay)
let menosMovimento = false;
void AccessibilityInfo.isReduceMotionEnabled().then(v => { menosMovimento = v; }).catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", v => { menosMovimento = v; });
// dedo na barra de controles: segura o relógio até soltar (no máximo 1,5 s), para o botão não mudar embaixo do dedo
let toque = false, toqueT: ReturnType<typeof setTimeout> | undefined;
// a casca leva a tela de volta ao placar (continuar, apito final)
let topo = () => {};
/** pedido de levar a tela até o painel de trocas (aberto pelo botão Trocas) */
export const rolarTrocas = {pedido: false};

export const andando = () => timer != null;
const ligar = () => { timer = setInterval(tick, msPorMinuto(G!)); };
/** começa o relógio (Jogar, Ver a Copa): bola rolando, painel fechado, tela ligada */
export function iniciarRelogio() { if (!G?.partida) return; pararRelogio(); plataforma.telaLigada(true); iniciarAoVivo(vv); ligar(); }
export function pararRelogio() { if (timer) clearInterval(timer); timer = null; plataforma.telaLigada(false); }
/** um disparo do relógio: o motor anda um minuto (ou uma cobrança da disputa) e a tela reage ao que aconteceu */
export function tick() {
  if (!G?.partida) { pararRelogio(); return; }
  if (toque) return;
  vv.semReplay = menosMovimento;
  const r = passo(G, vv, performance.now());
  if (r.gol || r.lance) golNoPainel(r.gol);
  if (r.troca) esperaTroca();
  if (r.o === "nada") { if (r.troca || r.lance) avisar(); return; }
  if (r.o === "fim") { fimNaTela(); return; }
  if (r.salvar) salvar();
  avisar();
}
// gol no seu jogo (ou a cena de uma grande chance): o motor começou a comemoração (o relógio espera). O gol vibra e é falado
// pelo leitor de tela na hora em que a bola entra (sem replay, já); a tela se redesenha quando a cena abre, quando a jogada se
// resolve e quando ela acaba
let porContar: Lado | null = null;
function conta(vibra: boolean) { const l = porContar; porContar = null; if (!l || !G?.partida) return; if (vibra) plataforma.vibrar(); anunciarGol(G, l); }
function golNoPainel(l: Lado | null) { if (!vv.gol) return; porContar = l; if (!vv.gol.rep && !vv.gol.caso) conta(true); esperaFim(); }
/** a bola chegou ao começo da cena do lance (ou um toque no campinho antes disso): a cena abre já */
export function abreJa() { const agora = performance.now(); if (!deixa(vv, agora)) return; abrirCena(vv, agora); avisar(); esperaFim(); }
/** a falta (ou a queda) de um cartão ou de uma lesão acabou de acontecer no campinho: o resto vem na hora certa */
export function casoHouve() { if (houveCaso(vv, performance.now())) { avisar(); esperaFim(); } }
/** o expulso acabou de deixar o campo: a cobrança já pode ser preparada */
export function casoSaiu() { if (expulsoSaiu(vv, performance.now())) { avisar(); esperaFim(); } }
/** a falta acabou de ser batida no campinho: o relógio volta a andar */
export function casoCobrou() { if (cobrouCaso(vv, performance.now())) { clearTimeout(golT); avisar(); } }
/** toque no campinho durante um cartão ou uma lesão: pula o resto */
export function pularCaso() { if (casoNaTela(vv, performance.now())) pularReplay(); }
// a próxima mudança da tela (etapaDaFesta). A cena pode esperar pelo aparelho (atrasarFesta): na hora marcada, confere de novo
function esperaFim() {
  const agora = performance.now(), era = etapaDaFesta(vv, agora); clearTimeout(golT); if (!era) return;
  golT = setTimeout(() => {
    const f = etapaDaFesta(vv, performance.now()); if (!G?.partida) return;
    if (!f || f.e === "festa") conta(true);
    if (f?.e !== era.e) avisar(); if (f) esperaFim();
  }, Math.max(0, era.ate - agora) + (era.e === "festa" ? 30 : 4));
}
/** toque na cena (do gol ou da chance): pula o resto dela */
export function pularReplay() { pularFesta(vv, performance.now()); clearTimeout(golT); conta(false); avisar(); }
// substituição no seu jogo: o relógio espera a cena dela; quando ela acaba (mesmo com o jogo pausado no meio), redesenha
function esperaTroca() { clearTimeout(parT); parT = setTimeout(() => { if (G?.partida) avisar(); }, Math.max(0, (vv.parada?.ate ?? 0) - performance.now()) + 30); }
/** toque no campinho durante uma substituição: pula o resto dela */
export function pularTroca() { if (!parada(vv, performance.now())) return; pularParada(vv, performance.now()); clearTimeout(parT); avisar(); }
/** apito final: o motor já fechou os jogos do dia; a tela para o relógio, salva e mostra o resumo da rodada */
export function fimNaTela() { pararRelogio(); clearTimeout(golT); clearTimeout(parT); porContar = null; salvar(); topo(); avisar(); }

// ---------- toques da barra de controles ----------
export function pausarVivo() { pausar(vv, "manual"); avisar(); }
/** a bola volta a rolar (não com troca obrigatória pendente) e a tela volta ao placar */
export function continuar() {
  if (!G || !continuarNoMotor(G, vv)) return;
  if (!timer) { ligar(); plataforma.telaLigada(true); }
  topo(); avisar();
}
/** velocidade 1x, 2x e 4x (vale para os próximos jogos também): o relógio passa a andar no intervalo novo */
export function mudarVel() {
  if (!G) return;
  const ms = mudarVelocidade(G);
  if (timer) { clearInterval(timer); timer = setInterval(tick, ms); }
  salvar(); avisar();
}
/** pular para o fim: o resto dos jogos é simulado na hora (trocas obrigatórias feitas automaticamente) */
export function pularAoFim() { if (!G?.partida) return; pularParaOFim(G, vv); fimNaTela(); }
/** pular a disputa de pênaltis: vai direto ao resultado */
export function pularDisp() { if (G && pularDisputa(G, vv)) fimNaTela(); }
/** abre o painel de trocas (o jogo para) e leva a tela até ele */
export function abrirPainel() { abrirTrocas(vv); rolarTrocas.pedido = true; avisar(); }
export function segurar() { toque = true; clearTimeout(toqueT); toqueT = setTimeout(() => { toque = false; }, 1500); }
export function soltar() { if (toque) setTimeout(() => { toque = false; }, 60); }

// ---------- a tela ----------
let visto: Jogo | null = null;
/** o jogo ao vivo aparece na tela. Um jogo aberto agora (ao abrir o app ou da lista de jogos salvos) começa parado
 *  ("retomar", com Continuar), como na versão web; com uma lesão do seu time esperando troca, para no painel de trocas */
export function abrirNaTela(g: Jogo) {
  if (g !== visto) { visto = g; if (!timer) { vv.pausa = "retomar"; vv.painel = false; vv.sel = null; } }
  abrirAoVivo(g, vv);
}
/** a casca diz como voltar ao topo da tela */
export function aoVoltarAoTopo(f: () => void) { topo = f; }

// app em segundo plano: o relógio para e o jogo fica pausado (salvo no minuto em que parou); de volta, o seu jogo espera o
// Continuar e o que você só assiste (Copa, playoff) recomeça sozinho (TelaAssistir)
AppState.addEventListener("change", s => {
  if (s === "active") { if (G?.partida) avisar(); return; }
  if (!timer) return;
  pararRelogio();
  if (!vv.pausa) vv.pausa = "retomar";
  salvar(); void gravarPendentes();
  avisar();
});
