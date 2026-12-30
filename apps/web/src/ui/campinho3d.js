// O campinho ao vivo em 3D: a cena de @jogo/cena3d/campo no lugar do campo visto de cima (campinho.js), que fica para quem
// não tem WebGL. Usa o mesmo renderer dos replays (replay3d.js): um só canvas, que muda de lugar na tela. A cena joga
// sozinha entre um quadro do motor e outro; ela só anda com a bola rolando (ou numa substituição, ou levando a bola até o começo
// da cena de um lance), e para na pausa, com o campinho escondido ou fora da tela.
import {compasso, criarDegraus} from "@jogo/cena3d/compasso";
import {doCampo} from "@jogo/cena3d/trilha";
import {pecas3D, tem3D} from "./replay3d.js";
import {ajustaFundo, somDoJogo} from "./vivo.js";

const PROP = 106 / 70;
let campo = null, partida = null, el = null, laco = 0, passo = null, larg = 0, lento = 0, arrasta = 0, lerdo = false, nomeDe = null, vista = null, leva = null, cartao = null, conta = null, rapidez = 1, perigo = false, ouvidos = 0;
// a nitidez: a da tela (até 2), 1 e 0,75; desce quando o aparelho não acompanha e volta quando ele se recupera
const degraus = criarDegraus(3), nitidez = () => Math.min([2, 1, 0.75][degraus.degrau], window.devicePixelRatio || 1);
/** há 3D e o aparelho acompanha o campinho */
export const pode3D = () => tem3D() && !lerdo;
/** o campinho em 3D já mostra esta partida em raiz */
export const noCampo3D = raiz => !!campo && el === raiz && raiz.contains(pecas3D()?.ren.domElement ?? null);
/** o campinho em 3D já está levando a bola nesta deixa */
export const levando3D = d => !!campo && !!d && leva?.d === d;
const naTela = () => !!campo && !!el?.isConnected && !el.hidden && noCampo3D(el);
/** onde cada jogador está agora, no campo (null: o campinho em 3D não está na tela) */
export const ondeEstao = () => naTela() ? new Map([...campo.jogo.gente.values()].map(g => [g.id, [g.x, g.z]])) : null;
/** a bola ainda está no círculo central, à espera da saída? (null: o campinho em 3D não está na tela, ou está parado) */
export const noMeio = () => naTela() && laco ? campo.noMeio : null;
/** o ataque está perto do gol? (null: o campinho em 3D não está na tela) */
export const perigoNoCampo = () => naTela() ? campo.jogo.perigo : null;
/** mostra a partida P do jogo G em raiz. quadros: os do minuto, na ordem (nenhum: o minuto já está na tela); rola: a cena anda; parada:
 *  a das substituições (a do motor: t0, dur e duplas), ou null; deixa: a que leva a bola até a cena de um lance (a do motor), ou
 *  null, com o que chamar quando a bola chega (chegou) e na bola parada, para dizer qual é (avisa); caso: o cartão ou a lesão em curso
 *  (a festa do motor), ou null, com o que chamar quando a falta acontece (houve), quando o expulso deixa o campo (saiu) e quando ela é batida (cobrou); ritmo: o do
 *  campo, na velocidade do jogo (ritmoDoCampo); parado: sem animação (movimento reduzido); numero e nome: os
 *  de cada jogador, pelo id */
export function campo3D(raiz, G, P, quadros, {rola, parada, deixa, caso, houve, saiu, cobrou, ritmo, chegou, avisa, parado, numero, nome}) {
  const {m, ren} = pecas3D(), nova = !campo || partida !== P;
  if (nova) { soltaCampo3D(); campo = m.criarCampo(m.opcoesDoCampo(G, P, {proporcao: PROP, numero, sombra: matchMedia("(pointer: coarse)").matches ? 1024 : 2048})); partida = P; }
  if (!noCampo3D(raiz)) {
    el = raiz; larg = 0; raiz.classList.add("v3");
    if (!raiz.querySelector(".cp3")) raiz.insertAdjacentHTML("afterbegin", `<span class="cp3"></span><span class="cp3n"></span>`);
    raiz.querySelector(".cp3").appendChild(ren.domElement);
  }
  nomeDe = nome; rapidez = ritmo; for (const {q, corte} of quadros) campo.jogada(q, nova || corte || parado);
  // a cena das substituições começa (ou foi pulada)
  if (parada && parada !== vista) { vista = parada; campo.troca(parada.duplas, Math.max(300, parada.dur - (performance.now() - parada.t0)) / 1000); } else if (!parada && campo.trocando) campo.troca([], 0);
  if (deixa && deixa !== leva?.d) { leva = {d: deixa, ritmo, chegou, avisa, dito: null}; campo.levaAte(deixa.inicio, Math.max(200, deixa.dur - (performance.now() - deixa.t0)) / 1000 * ritmo); }
  // um cartão ou uma lesão acontece (ou foi pulado)
  if (caso && caso.caso.t0 !== cartao?.t0) { const c = caso.caso, s = ms => Math.max(0.2, ms * ritmo / 1000); cartao = {t0: c.t0, houve, saiu}; campo.ocorre(c, {falta: s(c.falta - performance.now()), cartao: s(c.cartao - c.falta), fim: s(caso.ate - c.cartao)}); } else if (!caso && campo.caso) campo.ocorre(null);
  // depois do cartão, a cobrança
  if (caso?.caso.cobra != null && !cartao.cobra) { cartao.cobra = true; cartao.cobrou = cobrou; campo.cobra(Math.max(0.2, (caso.ate - performance.now()) * ritmo / 1000)); }
  if (rola && !parado) { if (!laco) { passo = compasso(); conta = performance.now(); laco = requestAnimationFrame(anda); } } else { cancelAnimationFrame(laco); laco = 0; desenha(); }
}
function desenha() {
  const {ren} = pecas3D(), w = el.clientWidth, h = Math.round(w / PROP); if (!w) return;
  if (w !== larg) { larg = w; ren.setPixelRatio(nitidez()); ren.setSize(w, h); }
  ren.render(campo.cena, campo.camera);
  const n = campo.nome(), t = el.querySelector(".cp3n"), txt = n ? nomeDe(n.id) : ""; if (t.textContent !== txt) t.textContent = txt;
  // o nome fica embaixo dos pés, sem sair da tela
  if (n) { const meia = t.offsetWidth / 2 + 4; t.style.transform = `translate(${Math.round(Math.max(meia, Math.min(w - meia, n.x * w)) * 10) / 10}px,${Math.round(Math.min(h - 18, n.y * h) * 10) / 10}px) translate(-50%,0)`; }
}
function anda(quando) {
  laco = 0;
  if (!campo || !el.isConnected || el.hidden || !noCampo3D(el)) return;
  const agora = performance.now(), foi = agora - conta, d = campo.deixa; conta = agora;
  campo.passo(Math.min(0.06, passo(quando) / 1000) * (campo.trocando ? 1 : d && leva ? leva.ritmo : rapidez)); desenha();
  // os toques na bola, os chutes, as defesas e os apitos deste quadro
  { const l = campo.ouvir(); if (l.length) somDoJogo(l.map(b => doCampo(partida, b, ouvidos++))); if (perigo !== campo.jogo.perigo) { perigo = campo.jogo.perigo; ajustaFundo(); } }
  if (cartao?.houve && campo.caso?.parou) { const f = cartao.houve; cartao.houve = null; f(); if (!campo) return; }
  if (cartao?.saiu && campo.caso?.saiu) { const f = cartao.saiu; cartao.saiu = null; f(); if (!campo) return; }
  if (cartao?.cobrou && !campo.caso) { const f = cartao.cobrou; cartao.cobrou = null; f(); if (!campo) return; }
  if (d && leva) { if (d.aviso && !leva.dito) leva.avisa?.(leva.dito = d.aviso); if (d.pronta && leva.chegou) { const f = leva.chegou; leva.chegou = null; f(); if (!campo) return; } }
  // aparelho que não acompanha por mais de um segundo: menos nitidez; e se nem assim, daí em diante, o desenho visto de cima
  const ms = Math.min(500, foi); lento = foi > 40 ? lento + ms : Math.max(0, lento - ms); arrasta = foi > 75 ? arrasta + ms : Math.max(0, arrasta - ms);
  const era = nitidez(); if (lento > 1200) { while (degraus.desce(agora) && nitidez() === era); if (nitidez() !== era) larg = lento = arrasta = 0; } else if (degraus.anda(agora, foi < 24)) larg = 0;
  if (arrasta > 3000 && nitidez() <= 0.75) { lerdo = true; soltaCampo3D(); return; }
  laco ||= requestAnimationFrame(anda);
}
export function soltaCampo3D() { cancelAnimationFrame(laco); laco = 0; campo?.livrar(); campo = partida = el = vista = leva = cartao = null; }
