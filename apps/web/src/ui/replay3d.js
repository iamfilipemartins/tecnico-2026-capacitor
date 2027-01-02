// Replay em 3D: a cena de @jogo/cena3d (o campo, o gol, os jogadores e a bola) desenhada com WebGL no lugar do replay visto
// de cima (replay.js), que fica para quem não tem WebGL ou só tem o desenhado pelo processador, lento demais. A biblioteca
// 3D vem à parte, buscada antes de o jogo ao vivo começar (prepara3D), e um renderer só serve para todas as cenas.

import {compasso, criarQualidade} from "@jogo/cena3d/compasso";

const PROP = 106 / 74.5, esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
let mod = null, buscando = null, ren = null, falhou = false, moldes = null;
const respira = () => new Promise(r => setTimeout(r, 0));  // devolve a vez à tela entre um passo e outro
/** busca a biblioteca 3D e deixa tudo pronto (o renderer e, com uma cena de molde que fica guardada, os programas da placa
 *  de vídeo), para o campinho e o primeiro lance abrirem na hora; sem WebGL, não faz nada (o replay fica no desenho visto de cima) */
export function prepara3D() {
  if (ren || falhou || buscando) return buscando;
  return buscando = import("./tres.js").then(async m => {
    const canvas = document.createElement("canvas"), contexto = canvas.getContext("webgl2", {antialias: true, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true});
    const info = contexto?.getExtension("WEBGL_debug_renderer_info"), placa = info ? String(contexto.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (!contexto || /swiftshader|llvmpipe|software|basic render/i.test(placa)) { falhou = true; return; }
    const r = new m.WebGLRenderer({canvas, context: contexto, antialias: true}); r.shadowMap.enabled = true; r.shadowMap.type = m.PCFShadowMap;
    // o navegador tomou a placa de vídeo de volta: daqui em diante, o desenho visto de cima
    canvas.addEventListener("webglcontextlost", () => { falhou = true; ren = null; });
    for (const faz of m.passosDoPreparo()) { await respira(); faz(); }
    // os programas do campo e dos corpos saem do compileAsync, sem travar a tela; os da sombra, dos dois primeiros quadros de
    // uma cena nova, que fica guardada
    r.setPixelRatio(1); r.setSize(320, Math.round(320 / PROP)); await respira();
    for (const faz of [m.cenaDeMolde, m.campoDeMolde]) {
      const primeira = faz(PROP); await r.compileAsync(primeira.cena, primeira.camera); await respira();
      const molde = faz(PROP); for (let i = 0; i < 2; i++) { r.render(molde.cena, molde.camera); await respira(); }
      primeira.livrar(); (moldes ??= []).push(molde);
    }
    if (!falhou) { mod = m; ren = r; }
  }).catch(() => { falhou = true; }).finally(() => { buscando = null; });
}
/** as formas de quem joga a partida P, aos poucos, com o jogo já na tela: o primeiro lance não espera por elas */
let daPartida = null;
export async function preparaPartida(G, P) {
  if (daPartida === P) return; daPartida = P;
  await prepara3D(); if (!mod) return;
  for (const faz of mod.passosDaPartida(G, P)) { await respira(); faz(); }
}
/** deixa o 3D pronto antes do jogo começar, quando o aparelho está à toa */
let marcado = false;
export function aquece3D() { if (marcado) return; marcado = true; (window.requestIdleCallback || (f => setTimeout(f, 600)))(() => prepara3D(), {timeout: 3000}); }
export const tem3D = () => !!ren;
/** a biblioteca (m) e o renderer, para o campinho (campinho3d.js); null sem 3D */
export const pecas3D = () => ren && {m: mod, ren};
/** ainda preparando: a promessa de quando acaba (null: pronto, ou não há 3D) */
export const chegando3D = () => ren || falhou ? null : buscando;
// o quadro da cena com os textos (os nomes e o grito)
const quadroHTML = ({rotulos = {}, rodape = "Replay", grito = "GOOOL!", dica = "toque para pular"}, errou) => `<span class="repq v3"><span class="rep3" aria-hidden="true"></span><span class="rep3n" aria-hidden="true">${Object.entries(rotulos).map(([k, n]) => `<span data-k="${esc(k)}">${esc(n)}</span>`).join("")}</span>` +
  `<span class="repgol${errou ? " erro" : ""}" style="opacity:0"><b class="pisca">${esc(grito)}</b></span></span><span class="repl" aria-hidden="true"><span>${esc(rodape)}</span><span>${esc(dica)}</span></span>`;
/** o quadro vazio, enquanto o 3D acaba de ser preparado */
export function espera3D(raiz, rodape, dica) { raiz.innerHTML = quadroHTML({rodape, dica}, false); }
// num quadro só, a cena anda no máximo isto (ms): se o aparelho engasga, ela espera em vez de pular o lance
const PASSO = 80, NITIDEZ = [2, 1.5, 1, 0.75], qualidade = criarQualidade(NITIDEZ.length, {janela: 600});
/** a cena dentro de raiz (os mesmos textos de cenaSVG); G: o jogo, para a aparência de cada um. O tempo dela só começa a contar com o primeiro quadro na tela. dur:
 *  quanto dura (ms); desde: quanto já passou; atrasar(ms): avisa que a cena esperou pelo aparelho; aoGol: chamado quando a
 *  bola entra; aoPasso(t): a cena chegou a t (0 a 1). Devolve quem para (parar) e quem posiciona (irPara) */
export function cena3D(raiz, G, rot, {numeros = {}, rotulos, rodape, grito, dica, dur, desde = 0, atrasar, aoGol, aoPasso}) {
  const chamou = performance.now(), errou = !!rot.fim && rot.fim !== "gol";
  raiz.innerHTML = quadroHTML({rotulos, rodape, grito, dica}, errou);
  const quadro = raiz.querySelector(".repq"), gol = raiz.querySelector(".repgol"), nomes = [...raiz.querySelectorAll(".rep3n span")], toque = matchMedia("(pointer: coarse)").matches;
  const c = mod.criarCena(rot, mod.opcoesDaCena(G, rot, {dur, proporcao: PROP, numeros, sombra: toque ? 1024 : 2048}));
  let larg = 0, laco = 0, tempo = desde, compassa = compasso(), n = 0, antes = chamou;
  raiz.querySelector(".rep3").appendChild(ren.domElement);
  const desenha = t => {
    const w = quadro.clientWidth, h = quadro.clientHeight; if (!w || !ren) return;
    if (w !== larg) { larg = w; ren.setPixelRatio(Math.min(NITIDEZ[qualidade.degrau], window.devicePixelRatio || 1)); ren.setSize(w, h); }
    c.ir(t); ren.render(c.cena, c.camera);
    gol.style.opacity = Math.max(0, Math.min(1, (t - rot.tGol) * dur / 60));
    // os nomes acompanham as cabeças; depois do lance, saem para dar lugar ao grito
    for (const el of nomes) { const p = t < rot.tGol + 250 / dur ? c.nome(el.dataset.k) : null; el.style.opacity = p ? 1 : 0; if (p) el.style.transform = `translate(${Math.round(p[0] * w * 10) / 10}px,${Math.round(p[1] * h * 10) / 10}px) translate(-50%,-100%)`; }
  };
  const anda = quando => {
    // os dois primeiros quadros ficam parados: são os que enviam tudo à placa de vídeo
    const agora = performance.now(), liso = compassa(quando), foi = agora - antes, passo = n++ < 2 ? 0 : Math.min(PASSO, liso), era = tempo; antes = agora;
    tempo = Math.min(dur, tempo + passo); if (n <= 2) atrasar?.(foi); else if (liso > passo) atrasar?.(liso - passo);
    desenha(tempo / dur);
    aoPasso?.(tempo / dur);
    if (aoGol && !errou && era < rot.tGol * dur && tempo >= rot.tGol * dur) aoGol();
    // aparelho que não acompanha: menos nitidez, um pouco de cada vez
    if (n > 8 && qualidade.quadro(agora, foi)) larg = 0;
    laco = tempo < dur ? requestAnimationFrame(anda) : 0;
  };
  anda(chamou);
  return {parar() { cancelAnimationFrame(laco); c.livrar(); }, irPara(t) { cancelAnimationFrame(laco); desenha(t); }};
}
