// O campinho ao vivo em 3D: a cena de @jogo/cena3d/campo no lugar do campo visto de cima (campinho.js), que fica para quem
// não tem WebGL. Usa o mesmo renderer dos replays (replay3d.js): um só canvas, que muda de lugar na tela. A cena joga
// sozinha entre um quadro do motor e outro; ela só anda com a bola rolando (ou numa substituição, ou num lance), e para na pausa, com o
// campinho escondido ou fora da tela. Os gols e as grandes chances acontecem nela, e o replay curto do gol também: quem cuida disso é
// @jogo/cena3d/palco.
import {compasso, criarQualidade} from "@jogo/cena3d/compasso";
import {criarPalco} from "@jogo/cena3d/palco";
import {doCampo} from "@jogo/cena3d/trilha";
import {pularFesta, vinheta} from "@jogo/motor/aovivo";
import {vibrar} from "@plataforma";
import {S} from "../estado.js";
import {lanceMudou} from "./painel.js";
import {pecas3D, tem3D} from "./replay3d.js";
import {fundo} from "./som.js";
import {ajustaFundo, somDoJogo, vv} from "./vivo.js";

const PROP = 106 / 70;
let campo = null, palco = null, partida = null, el = null, laco = 0, roda = false, passo = null, larg = 0, arrasta = 0, lerdo = false, nomeDe = null, vista = null, avisaDe = null, cartao = null, conta = null, rapidez = 1, perigo = false, ouvidos = 0;
// o que alivia quando o aparelho não acompanha, um degrau de cada vez: a nitidez (até a da tela) e a sombra leve. Volta quando ele se recupera
const DEGRAUS = [[2, false], [1.5, false], [1.5, true], [1, true], [0.75, true]].map(([n, leve]) => [Math.min(n, window.devicePixelRatio || 1), leve]).filter((v, i, l) => !i || v.join() !== l[i - 1].join());
const qualidade = criarQualidade(DEGRAUS.length); const noDegrau = () => { larg = 0; campo?.sombraLeve(DEGRAUS[qualidade.degrau][1]); };
// quanto do tempo perdido num engasgo volta, aos poucos (ms)
const ATRASO = 300;
/** há 3D e o aparelho acompanha o campinho */
export const pode3D = () => tem3D() && !lerdo;
/** o campinho em 3D já mostra esta partida em raiz */
export const noCampo3D = raiz => !!campo && el === raiz && raiz.contains(pecas3D()?.ren.domElement ?? null);
/** o campinho em 3D já está com esta partida, mesmo se a tela foi refeita e ele ainda não voltou a ela */
export const temCampo3D = P => !!campo && partida === P;
const naTela = () => !!campo && !!el?.isConnected && !el.hidden && noCampo3D(el);
/** onde cada jogador está agora, no campo (null: o campinho em 3D não está na tela) */
export const ondeEstao = () => naTela() ? new Map([...campo.jogo.gente.values()].map(g => [g.id, [g.x, g.z]])) : null;
/** a bola ainda está no círculo central, à espera da saída? (null: o campinho em 3D não está na tela, ou está parado) */
export const noMeio = () => naTela() && laco ? campo.noMeio : null;
/** os gols e as chances podem acontecer nele agora? */
export const encenaNoCampo = () => naTela() && !!laco && roda;
/** um toque no campinho durante um lance: vai para a etapa seguinte. false: não há nenhum nele */
export const pulaLance = () => naTela() && palco.pula(performance.now());
/** o ataque está perto do gol? (null: o campinho em 3D não está na tela) */
export const perigoNoCampo = () => naTela() ? campo.jogo.perigo : null;
/** mostra a partida P do jogo G em raiz. quadros: os do minuto, na ordem (nenhum: o minuto já está na tela); rola: a cena anda; parada:
 *  a das substituições (a do motor: ate e duplas), ou null; seguiu: a chance perdida acabou, e o jogo segue de onde está; avisa: o que chamar
 *  na bola parada antes de um lance, para dizer qual é; caso: o cartão ou a lesão em curso
 *  (a festa do motor), ou null, com o que chamar quando a falta acontece (houve), quando o expulso deixa o campo (saiu) e quando ela é batida (cobrou); ritmo: o do
 *  campo, na velocidade do jogo (ritmoDoCampo); parado: sem animação (movimento reduzido); numero e nome: os
 *  de cada jogador, pelo id */
export function campo3D(raiz, G, P, quadros, {rola, parada, seguiu, caso, houve, saiu, cobrou, ritmo, avisa, parado, numero, nome}) {
  const {m, ren} = pecas3D(), nova = !campo || partida !== P;
  if (nova) { soltaCampo3D(); campo = m.criarCampo(m.opcoesDoCampo(G, P, {proporcao: PROP, numero, sombra: matchMedia("(pointer: coarse)").matches ? 1024 : 2048})); partida = P; palco = criarPalco(G, P, campo, vv, {toca: somDoJogo, fundo: v => { if (!vv.pausa && S.aba === "jogo") fundo(v); }, avisa: q => avisaDe?.(q), gol: vibrar, mudou: lanceMudou}); noDegrau(); }
  if (!noCampo3D(raiz)) {
    el = raiz; larg = 0; raiz.classList.add("v3");
    if (!raiz.querySelector(".cp3")) raiz.insertAdjacentHTML("afterbegin", `<span class="cp3"></span><span class="cp3n"></span><span class="cpgr" hidden></span><span class="cprp" hidden><span><b></b><i></i></span><span>toque para pular</span></span><span class="cpvin" hidden></span>`);
    raiz.querySelector(".cp3").appendChild(ren.domElement);
  }
  nomeDe = nome; avisaDe = avisa; rapidez = ritmo; if (seguiu) campo.pulaLance(); for (const {q, corte} of quadros) campo.jogada(q, nova || corte || parado);
  // a cena das substituições começa (ou foi pulada)
  if (parada && parada !== vista) { vista = parada; campo.troca(parada.duplas, Math.max(300, parada.ate - performance.now()) / 1000); } else if (!parada && campo.trocando) campo.troca([], 0);
  // um cartão ou uma lesão acontece (ou foi pulado)
  if (caso && caso.caso.t0 !== cartao?.t0) { const c = caso.caso, s = ms => Math.max(0.2, ms * ritmo / 1000); cartao = {t0: c.t0, houve, saiu}; campo.ocorre(c, {falta: s(c.falta - performance.now()), cartao: s(c.cartao - c.falta), fim: s(caso.ate - c.cartao)}); } else if (!caso && campo.caso) campo.ocorre(null);
  // depois do cartão, a cobrança
  if (caso?.caso.cobra != null && !cartao.cobra) { cartao.cobra = true; cartao.cobrou = cobrou; campo.cobra(Math.max(0.2, (caso.ate - performance.now()) * ritmo / 1000)); }
  roda = rola && !parado; if (roda || (!parado && vinheta(vv, performance.now()))) { if (!laco) { passo = compasso(ATRASO); conta = performance.now(); laco = requestAnimationFrame(anda); } } else { cancelAnimationFrame(laco); laco = 0; desenha(); }
}
function desenha() {
  const {ren} = pecas3D(), w = el.clientWidth, h = Math.round(w / PROP); if (!w) return;
  if (w !== larg) { larg = w; ren.setPixelRatio(DEGRAUS[qualidade.degrau][0]); ren.setSize(w, h); }
  ren.render(campo.cena, campo.camera);
  const n = campo.nome(), t = el.querySelector(".cp3n"), txt = n ? nomeDe(n.id) : ""; if (t.textContent !== txt) t.textContent = txt;
  porCima();
  // o nome fica embaixo dos pés, sem sair da tela
  if (n) { const meia = t.offsetWidth / 2 + 4; t.style.transform = `translate(${Math.round(Math.max(meia, Math.min(w - meia, n.x * w)) * 10) / 10}px,${Math.round(Math.min(h - 18, n.y * h) * 10) / 10}px) translate(-50%,0)`; }
}
// o que vai por cima do campo: o grito do lance, o rodapé do replay e a transição nas cores do time
let gritou = null, rodape = null, faixa = null;
function porCima() {
  const o = palco.porCima(performance.now()), acha = c => el.querySelector(c), mudou = el !== faixa?.raiz; if (mudou) { gritou = rodape = null; faixa = {raiz: el, v: acha(".cpvin"), cor: ""}; }
  if ((o.grito?.txt ?? null) !== gritou) { gritou = o.grito?.txt ?? null; const e = acha(".cpgr"); e.hidden = !gritou; e.classList.toggle("erro", !o.grito?.gol); e.textContent = gritou ?? ""; }
  if (o.rodape !== rodape) { rodape = o.rodape; const e = acha(".cprp"); e.hidden = !rodape; acha(".cprp b").textContent = rodape ?? ""; acha(".cprp i").textContent = o.medida ?? ""; }
  const {v} = faixa; if (!o.vinheta) { if (!v.hidden) v.hidden = true; return; }
  const cor = o.vinheta.cores.join(); if (faixa.cor !== cor) { faixa.cor = cor; v.style.setProperty("--v1", o.vinheta.cores[0]); v.style.setProperty("--v2", o.vinheta.cores[1]); } v.hidden = false; v.style.transform = `translateX(${Math.round(o.vinheta.x * 6250) / 100}%) skewX(-12deg)`;
}
function anda(quando) {
  laco = 0;
  if (!campo || !el.isConnected || el.hidden || !noCampo3D(el)) return;
  const agora = performance.now(), foi = agora - conta, dt = Math.min(0.08, passo(quando) / 1000); conta = agora;
  if (!palco.quadro(dt, agora)) campo.passo(roda ? dt * (campo.trocando ? 1 : rapidez) : 0); if (!campo) return; desenha();
  // os toques na bola, os chutes, as defesas e os apitos deste quadro
  { const l = campo.ouvir(); if (l.length) somDoJogo(l.map(b => doCampo(partida, b, ouvidos++))); if (perigo !== campo.jogo.perigo) { perigo = campo.jogo.perigo; ajustaFundo(); } }
  if (cartao?.houve && campo.caso?.parou) { const f = cartao.houve; cartao.houve = null; f(); if (!campo) return; }
  if (cartao?.saiu && campo.caso?.saiu) { const f = cartao.saiu; cartao.saiu = null; f(); if (!campo) return; }
  if (cartao?.cobrou && !campo.caso) { const f = cartao.cobrou; cartao.cobrou = null; f(); if (!campo) return; }
  // aparelho que não acompanha: alivia um degrau por segundo, mais ou menos; e se nem assim, daí em diante, o desenho visto de cima
  const ms = Math.min(500, foi); arrasta = foi > 75 ? arrasta + ms : Math.max(0, arrasta - ms); if (qualidade.quadro(agora, foi)) noDegrau();
  if (arrasta > 3000 && qualidade.degrau === DEGRAUS.length - 1) { lerdo = true; soltaCampo3D(); pularFesta(vv, agora); return; }
  if (roda || vinheta(vv, agora)) laco ||= requestAnimationFrame(anda);
}
export function soltaCampo3D() { cancelAnimationFrame(laco); laco = 0; campo?.livrar(); campo = palco = partida = el = vista = cartao = faixa = null; roda = false; }
