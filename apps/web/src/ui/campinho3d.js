// O campinho ao vivo em 3D: a cena de @jogo/cena3d/campo no lugar do campo visto de cima (campinho.js), que fica para quem
// não tem WebGL. Usa o mesmo renderer dos replays (replay3d.js): um só canvas, que muda de lugar na tela. A cena joga
// sozinha entre um quadro do motor e outro; ela só anda com a bola rolando (ou numa substituição), e para na pausa, com o
// campinho escondido ou fora da tela.
import {pecas3D, tem3D} from "./replay3d.js";

const PROP = 106 / 70;
let campo = null, partida = null, el = null, laco = 0, antes = 0, larg = 0, nitidez = 0, lento = 0, arrasta = 0, lerdo = false, nomeDe = null, vista = null;
/** há 3D e o aparelho acompanha o campinho */
export const pode3D = () => tem3D() && !lerdo;
/** o campinho em 3D já mostra esta partida em raiz */
export const noCampo3D = raiz => !!campo && el === raiz && raiz.contains(pecas3D()?.ren.domElement ?? null);
/** mostra a partida P em raiz. quadros: os do minuto, na ordem (nenhum: o minuto já está na tela); rola: a cena anda; parada:
 *  a das substituições (a do motor: t0, dur e duplas), ou null; parado: sem animação (movimento reduzido); numero e nome: os
 *  de cada jogador, pelo id */
export function campo3D(raiz, P, quadros, {rola, parada, parado, numero, nome}) {
  const {m, ren} = pecas3D(), nova = !campo || partida !== P;
  if (nova) { soltaCampo3D(); campo = m.criarCampo(m.opcoesDoCampo(P, {proporcao: PROP, numero, sombra: matchMedia("(pointer: coarse)").matches ? 1024 : 2048})); partida = P; }
  if (!noCampo3D(raiz)) {
    el = raiz; larg = 0; raiz.classList.add("v3");
    if (!raiz.querySelector(".cp3")) raiz.insertAdjacentHTML("afterbegin", `<span class="cp3"></span><span class="cp3n"></span>`);
    raiz.querySelector(".cp3").appendChild(ren.domElement);
  }
  nomeDe = nome; for (const {q, corte} of quadros) campo.jogada(q, nova || corte || parado);
  // a cena das substituições começa (ou foi pulada)
  if (parada && parada !== vista) { vista = parada; campo.troca(parada.duplas, Math.max(300, parada.dur - (performance.now() - parada.t0)) / 1000); } else if (!parada && campo.trocando) campo.troca([], 0);
  if (rola && !parado) { if (!laco) { antes = performance.now(); laco = requestAnimationFrame(anda); } } else { cancelAnimationFrame(laco); laco = 0; desenha(); }
}
function desenha() {
  const {ren} = pecas3D(), w = el.clientWidth, h = Math.round(w / PROP); if (!w) return;
  if (w !== larg) { larg = w; nitidez ||= Math.min(2, window.devicePixelRatio || 1); ren.setPixelRatio(nitidez); ren.setSize(w, h); }
  ren.render(campo.cena, campo.camera);
  const n = campo.nome(), t = el.querySelector(".cp3n"), txt = n ? nomeDe(n.id) : ""; if (t.textContent !== txt) t.textContent = txt;
  // o nome fica embaixo dos pés, sem sair da tela
  if (n) { const meia = t.offsetWidth / 2 + 4; t.style.transform = `translate(${Math.round(Math.max(meia, Math.min(w - meia, n.x * w)) * 10) / 10}px,${Math.round(Math.min(h - 18, n.y * h) * 10) / 10}px) translate(-50%,0)`; }
}
function anda() {
  laco = 0;
  if (!campo || !el.isConnected || el.hidden || !noCampo3D(el)) return;
  const agora = performance.now(), foi = agora - antes; antes = agora;
  campo.passo(Math.min(0.06, foi / 1000)); desenha();
  // aparelho que não acompanha por mais de um segundo: menos nitidez; e se nem assim, daí em diante, o desenho visto de cima
  const ms = Math.min(500, foi); lento = foi > 40 ? lento + ms : Math.max(0, lento - ms); arrasta = foi > 75 ? arrasta + ms : Math.max(0, arrasta - ms);
  if (lento > 1200 && nitidez > 0.75) { nitidez = nitidez > 1 ? 1 : 0.75; larg = lento = arrasta = 0; }
  else if (arrasta > 3000 && nitidez <= 0.75) { lerdo = true; soltaCampo3D(); return; }
  laco = requestAnimationFrame(anda);
}
export function soltaCampo3D() { cancelAnimationFrame(laco); laco = 0; campo?.livrar(); campo = partida = el = vista = null; }
