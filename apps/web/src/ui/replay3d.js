// Replay em 3D: a cena de @jogo/cena3d (o campo, o gol, os jogadores e a bola) desenhada com WebGL no lugar do replay visto
// de cima (replay.js), que fica para quem não tem WebGL ou só tem o desenhado pelo processador, lento demais. A biblioteca
// 3D vem à parte, buscada quando o jogo ao vivo começa (prepara3D), e um renderer só serve para todas as cenas.

const PROP = 106 / 74.5, esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
let mod = null, buscando = null, ren = null, falhou = false;
/** busca a biblioteca 3D e deixa o renderer pronto; sem WebGL, não faz nada (o replay fica no desenho visto de cima) */
export function prepara3D() {
  if (ren || falhou || buscando) return buscando;
  return buscando = import("./tres.js").then(m => {
    const canvas = document.createElement("canvas"), contexto = canvas.getContext("webgl2", {antialias: true, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true});
    const info = contexto?.getExtension("WEBGL_debug_renderer_info"), placa = info ? String(contexto.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (!contexto || /swiftshader|llvmpipe|software|basic render/i.test(placa)) { falhou = true; return; }
    const r = new m.WebGLRenderer({canvas, context: contexto, antialias: true}); r.shadowMap.enabled = true; r.shadowMap.type = m.PCFShadowMap;
    // o navegador tomou a placa de vídeo de volta: daqui em diante, o desenho visto de cima
    canvas.addEventListener("webglcontextlost", () => { falhou = true; ren = null; });
    mod = m; ren = r;
  }).catch(() => { falhou = true; }).finally(() => { buscando = null; });
}
export const tem3D = () => !!ren;
/** a cena dentro de raiz (os mesmos textos de cenaSVG), andando no tempo da comemoração. dur: quanto dura (ms); desde:
 *  quanto já passou; aoGol: chamado quando a bola entra. Devolve quem para (parar) e quem posiciona (irPara) */
export function cena3D(raiz, rot, {numeros = {}, rotulos = {}, rodape = "Replay", grito = "GOOOL!", dur, desde = 0, aoGol}) {
  const errou = !!rot.fim && rot.fim !== "gol";
  raiz.innerHTML = `<span class="repq v3"><span class="rep3" aria-hidden="true"></span><span class="rep3n" aria-hidden="true">${Object.entries(rotulos).map(([k, n]) => `<span data-k="${esc(k)}">${esc(n)}</span>`).join("")}</span>` +
    `<span class="repgol${errou ? " erro" : ""}"><b class="pisca">${esc(grito)}</b></span></span><span class="repl" aria-hidden="true"><span>${esc(rodape)}</span><span>toque para pular</span></span>`;
  const quadro = raiz.querySelector(".repq"), gol = raiz.querySelector(".repgol"), nomes = [...raiz.querySelectorAll(".rep3n span")], toque = matchMedia("(pointer: coarse)").matches;
  const c = mod.criarCena(rot, mod.opcoesDaCena(rot, {dur, proporcao: PROP, numeros, sombra: toque ? 1024 : 2048})), inicio = performance.now() - desde;
  let larg = 0, laco = 0, aviso = 0, nitidez = Math.min(2, window.devicePixelRatio || 1), n = 0, lento = 0, antes = 0;
  raiz.querySelector(".rep3").appendChild(ren.domElement);
  const desenha = t => {
    const w = quadro.clientWidth, h = quadro.clientHeight; if (!w || !ren) return;
    if (w !== larg) { larg = w; ren.setPixelRatio(nitidez); ren.setSize(w, h); }
    c.ir(t); ren.render(c.cena, c.camera);
    gol.style.opacity = Math.max(0, Math.min(1, (t - rot.tGol) * dur / 60));
    // os nomes acompanham as cabeças; depois do lance, saem para dar lugar ao grito
    for (const el of nomes) { const p = t < rot.tGol + 250 / dur ? c.nome(el.dataset.k) : null; el.style.opacity = p ? 1 : 0; if (p) el.style.transform = `translate(${Math.round(p[0] * w * 10) / 10}px,${Math.round(p[1] * h * 10) / 10}px) translate(-50%,-100%)`; }
  };
  const anda = () => {
    const agora = performance.now(), t = Math.min(1, (agora - inicio) / dur); desenha(t);
    // aparelho que não acompanha: menos nitidez (os primeiros quadros, que preparam tudo, não contam)
    if (++n > 6 && antes && agora - antes > 40 && ++lento === 12 && nitidez > 1) { nitidez = 1; larg = 0; }
    antes = agora; laco = t < 1 ? requestAnimationFrame(anda) : 0;
  };
  anda();
  if (aoGol && !errou && rot.tGol * dur > desde) aviso = setTimeout(aoGol, rot.tGol * dur - desde);
  return {parar() { clearTimeout(aviso); cancelAnimationFrame(laco); c.livrar(); }, irPara(t) { cancelAnimationFrame(laco); desenha(t); }};
}
