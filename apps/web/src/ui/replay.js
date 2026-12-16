// Replay do gol: o desenho e a animação da cena. O roteiro vem pronto do motor (@jogo/motor/replay: quem está em cena, por
// onde cada um passa e o caminho da bola); aqui só se desenha, sem ler o jogo. A cena é um SVG com a metade do campo vista
// de cima: o seu time ataca para cima (como na prancheta da escalação) e o adversário para baixo.

// o campo da cena no desenho: a largura do motor (0 a 100) e a profundidade um pouco achatada, como na prancheta
const ESC = 0.86, FUNDO = 77.2, YM = FUNDO * ESC, LARG = 106, ALT = 74.5, ATRAS = 6.2, SOBRA = 1.9;
const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z", MANGAS = "M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z";
const lum = h => { const n = parseInt((h || "#000000").slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const corTxt = h => lum(h) > .45 ? "#111" : "#fff";
const escurecer = (h, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
const esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const r2 = v => Math.round(v * 100) / 100;
/** um ponto do campo no desenho; inv: o ataque vai para baixo */
export const ponto = (inv, x, y) => inv ? [r2(100 - x), r2(YM - y * ESC)] : [r2(x), r2(y * ESC)];
export const proporcaoCena = LARG / ALT;
// onde alguém (ou a bola) está no instante t, pelos quadros do roteiro
function em(q, t) {
  for (let j = q.length - 1; j >= 0; j--) if (t >= q[j][0]) { const n = q[j + 1]; if (!n) return [q[j][1], q[j][2]]; const k = (t - q[j][0]) / (n[0] - q[j][0] || 1); return [q[j][1] + (n[1] - q[j][1]) * k, q[j][2] + (n[2] - q[j][2]) * k]; }
  return [q[0][1], q[0][2]];
}
/** a câmera da cena: acompanha a bola e quem marca e, conforme a jogada chega perto, o gol; depois do gol, a corrida
 *  de quem marcou. Devolve os quadros [t, x, y, largura] do pedaço do campo que aparece (a altura sai da proporção) */
export function camera(rot, inv = false) {
  const autor = rot.atores.find(a => a.papel === "a").q, N = 16, ymin = inv ? -SOBRA : -ATRAS, ymax = YM + (inv ? ATRAS : SOBRA), entre = (v, a, b) => Math.max(a, Math.min(b, v));
  const V = [];
  for (let j = 0; j <= N; j++) {
    const t = j / N, b = em(rot.bola, t), a = em(autor, t), k = entre((t / rot.tGol - 0.25) / 0.45, 0, 1), w = k * k * (3 - 2 * k);
    let x0 = 1e3, x1 = -1e3, y0 = 1e3, y1 = -1e3;
    for (const p of [b, a, [b[0] + (50 - b[0]) * w, b[1] + (-5 - b[1]) * w]]) { const [px, py] = ponto(inv, p[0], p[1]); x0 = Math.min(x0, px - 13); x1 = Math.max(x1, px + 13); y0 = Math.min(y0, py - 10); y1 = Math.max(y1, py + 12); }
    x0 = Math.max(-3, x0); x1 = Math.min(103, x1); y0 = Math.max(ymin, y0); y1 = Math.min(ymax, y1);
    const larg = Math.min(LARG, Math.max(60, x1 - x0, (y1 - y0) * proporcaoCena)), alt = larg / proporcaoCena;
    V.push([t, entre((x0 + x1 - larg) / 2, -3, 103 - larg), entre((y0 + y1 - alt) / 2, ymin, ymax - alt), larg]);
  }
  // suaviza o caminho (a câmera não dá tranco quando a bola muda de direção)
  for (let n = 0; n < 2; n++) for (let j = 1, ant = V[0].slice(); j < N; j++) { const cur = V[j].slice(); for (const c of [1, 2, 3]) V[j][c] = (ant[c] + 2 * cur[c] + V[j + 1][c]) / 4; ant = cur; }
  return V.map(v => { const larg = v[3], alt = larg / proporcaoCena; return [v[0], r2(entre(v[1], -3, 103 - larg)), r2(entre(v[2], ymin, ymax - alt)), r2(larg)]; });
}
// a transformação que põe um quadro da câmera no desenho inteiro (o viewBox é a metade do campo toda)
const vista = (inv, v) => `translate(-3px,${inv ? -SOBRA : -ATRAS}px) scale(${Math.round(LARG / v[3] * 1000) / 1000}) translate(${r2(-v[1])}px,${r2(-v[2])}px)`;
// a camisa de um ator: a do time (lisa, corpo e mangas, ou com o desenho d da camisa 1: listras, faixa diagonal, faixas no
// peito, recortado no formato da camisa) ou a do goleiro (faixa no peito e a gola na cor do time dele)
const GOLA = "M8.6 2.5Q12 4.7 15.4 2.5", CONTORNO = `<path d="${CAM}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width=".9" stroke-linejoin="round"/></svg>`;
function camisa(papel, cores, d) {
  const gk = papel === "g", [c1, c2] = papel === "d" || gk ? cores.def : cores.at, abre = `<svg x="-3.7" y="-4" width="7.4" height="7.4" viewBox="0 0 24 24">`;
  if (d && !gk) return `${abre}<g clip-path="url(#repCam)">` + (d.fundo ? `<rect width="24" height="24" fill="${d.fundo}"/>` : "") +
    d.pecas.map(p => `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${p.cor}"/>`).join("") + (d.faixa ? `<path d="${d.faixa.d}" stroke="${d.faixa.cor}" stroke-width="${d.faixa.larg}"/>` : "") +
    (d.mangas ? `<path d="${MANGAS}" fill="${d.mangas}"/>` : "") + `</g><path d="${GOLA}" fill="none" stroke="${d.gola}" stroke-width="1.6"/>${CONTORNO}`;
  const corpo = gk ? cores.gol : c1, manga = gk ? escurecer(cores.gol, .72) : c2;
  return `${abre}<path d="${CAM}" fill="${corpo}"/><path d="${MANGAS}" fill="${manga}"/>` + (gk ? `<path d="M6.7 12h10.6v2.2H6.7Z" fill="${manga}"/>` : "") + `<path d="${GOLA}" fill="none" stroke="${gk ? c1 : c2}" stroke-width="1.6"/>${CONTORNO}`;
}
/** o desenho da cena no começo dela (só elementos de texto: cabe dentro de um botão). numeros e rotulos: o que escrever
 *  na camisa e junto dela, pela chave do ator; inv: o gol é do adversário (o ataque vai para baixo); rodape: o texto da
 *  faixa embaixo do campo; desenhos: o desenho da camisa 1 de quem ataca (at) e de quem defende (def), o de desenhoCamisa
 *  do motor (sem ele, a camisa é lisa); peito: a cor no centro do peito de cada uma, para o número */
export function cenaSVG(rot, {inv = false, numeros = {}, rotulos = {}, rodape = "Replay", desenhos = {}, peito = {}} = {}) {
  const linhas = `<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.3" vector-effect="non-scaling-stroke">` +
    ["M0 0H100V77.2H0Z", "M20.35 0V24.26H79.65V0", "M36.53 0V8.09H63.47V0", "M39.24 24.26A13.46 13.46 0 0 0 60.76 24.26", "M36.54 77.2A13.46 13.46 0 0 1 63.46 77.2", "M0 1.5A1.5 1.5 0 0 0 1.5 0", "M98.5 0A1.5 1.5 0 0 0 100 1.5"]
      .map(d => `<path d="${d}" vector-effect="non-scaling-stroke"/>`).join("") + `</g><circle cx="50" cy="16.18" r=".55" fill="rgba(255,255,255,.6)"/>`;
  const gol = `<g class="rede"><rect x="44.62" y="-3.4" width="10.76" height="3.4" fill="rgba(255,255,255,.14)"/><rect x="44.62" y="-3.4" width="10.76" height="3.4" fill="url(#repRede)"/>` +
    `<path d="M44.62 0V-3.4H55.38V0" fill="none" stroke="rgba(255,255,255,.85)" stroke-width=".35"/></g><path d="M44.62 0H55.38" stroke="#fff" stroke-width=".7" stroke-linecap="round"/>`;
  const ator = a => {
    const [x, y] = ponto(inv, a.q[0][1], a.q[0][2]), gk = a.papel === "g", lado = a.papel === "d" || gk ? "def" : "at", d = gk ? null : desenhos[lado], n = numeros[a.k], nome = rotulos[a.k];
    // o número na cor que se lê no peito; nas camisas com desenho, com um contorno na cor oposta
    const tinta = corTxt(gk ? rot.cores.gol : d && peito[lado] || rot.cores[lado][0]), borda = d ? ` style="paint-order:stroke;stroke:${tinta === "#fff" ? "#111" : "#fff"};stroke-width:.7px;stroke-linejoin:round"` : "";
    return `<g class="at p-${a.papel}" data-k="${a.k}" style="transform:translate(${x}px,${y}px)"><ellipse cy="3.5" rx="2.9" ry=".95" fill="rgba(0,0,0,.2)"/>${camisa(a.papel, rot.cores, d)}` +
      (n != null ? `<text class="nu" y="1.9" fill="${tinta}"${borda}>${esc(n)}</text>` : "") + (nome ? `<text class="nm" y="${a.papel === "g" && !inv ? -5.1 : 6.9}">${esc(nome)}</text>` : "") + `</g>`;
  };
  const [bx, by] = ponto(inv, rot.bola[0][1], rot.bola[0][2]);
  return `<span class="repq"><svg class="repsvg" viewBox="-3 ${inv ? -SOBRA : -ATRAS} ${LARG} ${ALT}" aria-hidden="true">` +
    `<defs><clipPath id="repCam"><path d="${CAM}"/></clipPath><pattern id="repRede" width="1.1" height="1.1" patternUnits="userSpaceOnUse"><path d="M0 0L1.1 1.1M1.1 0L0 1.1" stroke="rgba(255,255,255,.6)" stroke-width=".14"/></pattern></defs>` +
    `<g class="cam" style="transform:${vista(inv, camera(rot, inv)[0])}"><g transform="${inv ? `translate(100 ${r2(YM)}) scale(-1 -${ESC})` : `scale(1 ${ESC})`}">${linhas}${gol}</g>` +
    rot.atores.map(ator).join("") +
    `<ellipse class="sb" rx="1.25" ry=".8" fill="rgba(0,0,0,.3)" style="transform:translate(${bx}px,${by + .9}px)"/>` +
    `<g class="bl" style="transform:translate(${bx}px,${by}px)"><circle r="1.35" fill="#fff" stroke="#16301f" stroke-width=".35"/><path d="M0-.62.59-.19.36.5H-.36L-.59-.19Z" fill="#16301f"/></g></g></svg>` +
    `<span class="repgol"><b class="pisca">GOOOL!</b></span></span><span class="repl" aria-hidden="true"><span>${esc(rodape)}</span><span>toque para pular</span></span>`;
}

// quadros de animação: os do roteiro, mais um no fim (sem ele, a animação voltaria ao começo no último trecho)
const quadros = (q, estilo) => { const k = q.map(p => ({offset: p[0], ...estilo(p)})); if (k[k.length - 1].offset < 1) k.push({...k[k.length - 1], offset: 1}); return k; };
/** anima a cena desenhada por cenaSVG dentro de raiz. dur: quanto a cena dura (ms); desde: quanto dela já passou (a tela
 *  foi refeita no meio); aoGol: chamado quando a bola entra. Devolve as animações (para parar ou posicionar) */
export function animarCena(raiz, rot, {inv = false, dur, desde = 0, aoGol} = {}) {
  const op = {duration: dur, fill: "both", easing: "linear"}, anims = [], T = (x, y, mais = "") => `translate(${x}px,${y}px)${mais}`;
  const anima = (el, k) => { if (el) { const a = el.animate(k, op); a.currentTime = desde; anims.push(a); } };
  for (const a of rot.atores) anima(raiz.querySelector(`.at[data-k="${a.k}"]`), quadros(a.q, p => { const [x, y] = ponto(inv, p[1], p[2]); return {transform: T(x, y)}; }));
  // a bola cresce quando sobe; a sombra fica no chão, mais longe e mais fraca
  anima(raiz.querySelector(".bl"), quadros(rot.bola, p => { const [x, y] = ponto(inv, p[1], p[2]); return {transform: T(x, r2(y - p[3] * 1.6), ` scale(${r2(1 + p[3] * .55)})`)}; }));
  anima(raiz.querySelector(".sb"), quadros(rot.bola, p => { const [x, y] = ponto(inv, p[1], p[2]); return {transform: T(r2(x + p[3] * 1.2), r2(y + .9 + p[3] * 1.4)), opacity: r2(1 - p[3] * .45)}; }));
  anima(raiz.querySelector(".cam"), camera(rot, inv).map(v => ({offset: v[0], transform: vista(inv, v)})));
  // na hora do gol: a rede estufa e o GOOOL! aparece
  const g = rot.tGol, depois = s => Math.min(1, g + s * 1000 / dur);
  anima(raiz.querySelector(".rede"), [{offset: 0, transform: "translateY(0)"}, {offset: g, transform: "translateY(0)"}, {offset: depois(.07), transform: "translateY(-1.1px)"}, {offset: depois(.3), transform: "translateY(0)"}, {offset: 1, transform: "translateY(0)"}]);
  anima(raiz.querySelector(".repgol"), [{offset: 0, opacity: 0}, {offset: g, opacity: 0}, {offset: depois(.06), opacity: 1}, {offset: 1, opacity: 1}]);
  let aviso = 0;
  if (aoGol && g * dur > desde) aviso = setTimeout(aoGol, g * dur - desde);
  return {anims, parar() { clearTimeout(aviso); for (const a of anims) a.cancel(); }, irPara(t) { for (const a of anims) { a.pause(); a.currentTime = t * dur; } }};
}
