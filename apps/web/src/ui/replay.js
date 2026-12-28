// Replay do gol: o desenho e a animação da cena. O roteiro vem pronto do motor (@jogo/motor/replay: quem está em cena, por
// onde cada um passa e o caminho da bola); aqui só se desenha, sem ler o jogo. A cena é um SVG com a metade do campo vista
// de cima: o seu time ataca para cima (como na prancheta da escalação) e o adversário para baixo.

// a geometria do desenho (a escala, o tamanho, a câmera) é a do motor, a mesma do app
import {BOLA, DESENHO, alturaNoDesenho, cameraCena as camera, estufaCena, origemCena, pontoCena as ponto, redeCena} from "@jogo/motor/replay";

const ESC = DESENHO.esc, YM = 77.2 * ESC, LARG = DESENHO.larg, ALT = DESENHO.alt;
const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z", MANGAS = "M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z";
const lum = h => { const n = parseInt((h || "#000000").slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
export const corTxt = h => lum(h) > .45 ? "#111" : "#fff";
const escurecer = (h, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
const esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const r2 = v => Math.round(v * 100) / 100;
// a transformação que põe um quadro da câmera no desenho inteiro (o viewBox é a metade do campo toda)
const vista = (inv, v) => { const [ox, oy] = origemCena(inv); return `translate(${ox}px,${oy}px) scale(${Math.round(LARG / v[3] * 1000) / 1000}) translate(${r2(-v[1])}px,${r2(-v[2])}px)`; };
// a camisa de um ator: a do time (lisa, corpo e mangas, ou com o desenho d da camisa 1: listras, faixa diagonal, faixas no
// peito, recortado no formato da camisa) ou a do goleiro (faixa no peito e a gola na cor do time dele)
const GOLA = "M8.6 2.5Q12 4.7 15.4 2.5", CONTORNO = `<path d="${CAM}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width=".9" stroke-linejoin="round"/></svg>`;
export function camisa(papel, cores, d, clip = "repCam") {
  const gk = papel === "g", [c1, c2] = papel === "d" || gk ? cores.def : cores.at, abre = `<svg x="-3.7" y="-4" width="7.4" height="7.4" viewBox="0 0 24 24">`;
  if (d && !gk) return `${abre}<g clip-path="url(#${clip})">` + (d.fundo ? `<rect width="24" height="24" fill="${d.fundo}"/>` : "") +
    d.pecas.map(p => `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${p.cor}"/>`).join("") + (d.faixa ? `<path d="${d.faixa.d}" stroke="${d.faixa.cor}" stroke-width="${d.faixa.larg}"/>` : "") +
    (d.mangas ? `<path d="${MANGAS}" fill="${d.mangas}"/>` : "") + `</g><path d="${GOLA}" fill="none" stroke="${d.gola}" stroke-width="1.6"/>${CONTORNO}`;
  const corpo = gk ? cores.gol : c1, manga = gk ? escurecer(cores.gol, .72) : c2;
  return `${abre}<path d="${CAM}" fill="${corpo}"/><path d="${MANGAS}" fill="${manga}"/>` + (gk ? `<path d="M6.7 12h10.6v2.2H6.7Z" fill="${manga}"/>` : "") + `<path d="${GOLA}" fill="none" stroke="${gk ? c1 : c2}" stroke-width="1.6"/>${CONTORNO}`;
}
// a bola (o desenho do motor, BOLA): branca, mais clara em cima à esquerda, com os gomos pretos e as costuras recortados no
// círculo dela, a sombra na borda, um brilho e a borda preta fina, quase imperceptível. Em volta de (0,0), com o raio
// DESENHO.bola. bolaDefs(id): o recorte e os gradientes que bolaSVG(id) usa (id: o começo dos nomes, um para cada SVG)
export const bolaDefs = id => `<clipPath id="${id}Cl"><circle r="${DESENHO.bola}"/></clipPath>` +
  `<radialGradient id="${id}Luz" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3f5f4"/><stop offset="1" stop-color="#c8cfcc"/></radialGradient>` +
  `<radialGradient id="${id}Sombra" cx=".36" cy=".3" r=".85"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>`;
export const bolaSVG = id => `<circle r="${DESENHO.bola}" fill="url(#${id}Luz)"/><g clip-path="url(#${id}Cl)"><path d="${BOLA.gomos}" fill="#1c1c1c"/>` +
  `<path d="${BOLA.costuras}" fill="none" stroke="#1c1c1c" stroke-width=".07"/><path d="${BOLA.beiras}" fill="none" stroke="#a7aeab" stroke-width=".05"/></g>` +
  `<circle r="${DESENHO.bola}" fill="url(#${id}Sombra)"/><ellipse cx="-.66" cy="-.74" rx=".27" ry=".15" transform="rotate(-42 -.66 -.74)" fill="#fff" opacity=".8"/>` +
  `<circle r="${DESENHO.bola}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".08"/>`;
/** o desenho da cena no começo dela (só elementos de texto: cabe dentro de um botão). numeros e rotulos: o que escrever
 *  na camisa e junto dela, pela chave do ator; inv: o gol é do adversário (o ataque vai para baixo); rodape: o texto da
 *  faixa embaixo do campo; desenhos: o desenho da camisa 1 de quem ataca (at) e de quem defende (def), o de desenhoCamisa
 *  do motor (sem ele, a camisa é lisa); peito: a cor no centro do peito de cada uma, para o número */
export function cenaSVG(rot, {inv = false, numeros = {}, rotulos = {}, rodape = "Replay", desenhos = {}, peito = {}, grito = "GOOOL!"} = {}) {
  const linhas = `<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.3" vector-effect="non-scaling-stroke">` +
    ["M0 0H100V77.2H0Z", "M20.35 0V24.26H79.65V0", "M36.53 0V8.09H63.47V0", "M39.24 24.26A13.46 13.46 0 0 0 60.76 24.26", "M36.54 77.2A13.46 13.46 0 0 1 63.46 77.2", "M0 1.5A1.5 1.5 0 0 0 1.5 0", "M98.5 0A1.5 1.5 0 0 0 100 1.5"]
      .map(d => `<path d="${d}" vector-effect="non-scaling-stroke"/>`).join("") + `</g><circle cx="50" cy="16.18" r=".55" fill="rgba(255,255,255,.6)"/>`;
  // a rede, desenhada por cima da bola que entra (o fundo estufa onde a bola bate: animarCena redesenha o chão e o contorno)
  const es = perdeu(rot) ? null : estufaCena(rot), r = redeCena(es?.x), noGol = `<g transform="${inv ? `translate(100 ${r2(YM)}) scale(-1 -${ESC})` : `scale(1 ${ESC})`}">`;
  const rede = `<g class="rede"><path class="ch" d="${r.chao}" fill="rgba(255,255,255,.14)"/><path class="ch" d="${r.chao}" fill="url(#repRede)"/>` +
    `<path class="ct" d="${r.contorno}" fill="none" stroke="rgba(255,255,255,.85)" stroke-width=".35"/></g><path d="M44.62 0H55.38" stroke="#fff" stroke-width=".7" stroke-linecap="round"/>`;
  const ator = a => {
    const [x, y] = ponto(inv, a.q[0][1], a.q[0][2]), gk = a.papel === "g", lado = a.papel === "d" || gk ? "def" : "at", d = gk ? null : desenhos[lado], n = numeros[a.k], nome = rotulos[a.k];
    // o número na cor que se lê no peito; nas camisas com desenho, com um contorno na cor oposta
    const tinta = corTxt(gk ? rot.cores.gol : d && peito[lado] || rot.cores[lado][0]), borda = d ? ` style="paint-order:stroke;stroke:${tinta === "#fff" ? "#111" : "#fff"};stroke-width:.7px;stroke-linejoin:round"` : "";
    return `<g class="at p-${a.papel}" data-k="${a.k}" style="transform:translate(${x}px,${y}px)"><ellipse cy="3.5" rx="2.9" ry=".95" fill="rgba(0,0,0,.2)"/>${camisa(a.papel, rot.cores, d)}` +
      (n != null ? `<text class="nu" y="1.9" fill="${tinta}"${borda}>${esc(n)}</text>` : "") + (nome ? `<text class="nm" y="${a.papel === "g" && !inv ? -5.1 : 6.9}">${esc(nome)}</text>` : "") + `</g>`;
  };
  const [bx, by] = ponto(inv, rot.bola[0][1], rot.bola[0][2]), bola = c => `<g class="${c}" style="transform:translate(${bx}px,${by}px)">${bolaSVG("repBola")}</g>`;
  return `<span class="repq"><svg class="repsvg" viewBox="${origemCena(inv).join(" ")} ${LARG} ${ALT}" aria-hidden="true">` +
    `<defs><clipPath id="repCam"><path d="${CAM}"/></clipPath><pattern id="repRede" width="1.1" height="1.1" patternUnits="userSpaceOnUse"><path d="M0 0L1.1 1.1M1.1 0L0 1.1" stroke="rgba(255,255,255,.6)" stroke-width=".14"/></pattern>${bolaDefs("repBola")}</defs>` +
    // de baixo para cima: o campo, a sombra da bola, a bola dentro do gol, a rede, os jogadores e a bola em campo (por cima
    // de todos). Quando a bola cruza a linha, ela passa a ser a de dentro do gol, que a rede cobre (malha e borda)
    `<g class="cam" style="transform:${vista(inv, camera(rot, inv)[0])}">${noGol}${linhas}</g>` +
    `<ellipse class="sb" rx="1.25" ry=".8" fill="rgba(0,0,0,.3)" style="transform:translate(${bx}px,${by + .9}px)"/>` +
    (es ? bola("bl bld") : "") + `${noGol}${rede}</g>` + rot.atores.map(ator).join("") + bola("bl blf") + `</g></svg>` +
    `<span class="repgol${perdeu(rot) ? " erro" : ""}"><b class="pisca">${esc(grito)}</b></span></span><span class="repl" aria-hidden="true"><span>${esc(rodape)}</span><span>toque para pular</span></span>`;
}

// o valor num instante t de quadros [t, valor] (entre dois quadros, na linha reta)
const valorEm = (q, t) => { for (let j = q.length - 1; j >= 0; j--) if (t >= q[j][0]) { const n = q[j + 1]; return n ? q[j][1] + (n[1] - q[j][1]) * (t - q[j][0]) / (n[0] - q[j][0]) : q[j][1]; } return q[0][1]; };
// a bola não entrou (a grande chance, o pênalti perdido, a cobrança perdida da disputa): a rede não estufa
const perdeu = rot => !!rot.fim && rot.fim !== "gol";
// quadros de animação: os do roteiro, mais um no fim (sem ele, a animação voltaria ao começo no último trecho)
const quadros = (q, estilo) => { const k = q.map(p => ({offset: p[0], ...estilo(p)})); if (k[k.length - 1].offset < 1) k.push({...k[k.length - 1], offset: 1}); return k; };
/** anima a cena desenhada por cenaSVG dentro de raiz. dur: quanto a cena dura (ms); desde: quanto dela já passou (a tela
 *  foi refeita no meio); aoGol: chamado quando a bola entra. Devolve as animações (para parar ou posicionar) */
export function animarCena(raiz, rot, {inv = false, dur, desde = 0, aoGol} = {}) {
  const op = {duration: dur, fill: "both", easing: "linear"}, anims = [], T = (x, y, mais = "") => `translate(${x}px,${y}px)${mais}`;
  const anima = (el, k) => { if (el) { const a = el.animate(k, op); a.currentTime = desde; anims.push(a); } };
  for (const a of rot.atores) anima(raiz.querySelector(`.at[data-k="${a.k}"]`), quadros(a.q, p => { const [x, y] = ponto(inv, p[1], p[2]); return {transform: T(x, y)}; }));
  // a bola cresce quando sobe; a sombra fica no chão, mais longe e mais fraca. Dentro do gol, a bola fica menor e por baixo
  // da malha da rede: na hora do gol, a bola em campo some e a de dentro do gol aparece no mesmo lugar
  const es = perdeu(rot) ? null : estufaCena(rot), dentro = p => es && p[2] < 0 ? DESENHO.dentro : 1, g = rot.tGol, depois = s => Math.min(1, g + s * 1000 / dur);
  const voo = rot.bola.map(([t, x, y, h]) => [t, x, y, alturaNoDesenho(h)]);
  for (const el of raiz.querySelectorAll(".bl")) anima(el, quadros(voo, p => { const [x, y] = ponto(inv, p[1], p[2]); return {transform: T(x, r2(y - p[3] * 1.6), ` scale(${r2((1 + p[3] * .55) * dentro(p))})`)}; }));
  if (es) for (const [c, a] of [[".blf", 1], [".bld", 0]]) anima(raiz.querySelector(c), [{offset: 0, opacity: a}, {offset: g, opacity: a}, {offset: Math.min(1, g + 1e-4), opacity: 1 - a}, {offset: 1, opacity: 1 - a}]);
  anima(raiz.querySelector(".sb"), quadros(voo, p => { const [x, y] = ponto(inv, p[1], p[2]); return {transform: T(r2(x + p[3] * 1.2), r2(y + .9 + p[3] * 1.4), ` scale(${dentro(p)})`), opacity: r2(1 - p[3] * .45)}; }));
  anima(raiz.querySelector(".cam"), camera(rot, inv).map(v => ({offset: v[0], transform: vista(inv, v)})));
  // na hora do gol, o GOOOL! aparece
  anima(raiz.querySelector(".repgol"), [{offset: 0, opacity: 0}, {offset: g, opacity: 0}, {offset: depois(.06), opacity: 1}, {offset: 1, opacity: 1}]);
  let aviso = 0, laco = 0;
  if (aoGol && !perdeu(rot) && g * dur > desde) aviso = setTimeout(aoGol, g * dur - desde);
  // a rede estufa onde a bola bate: o fundo é redesenhado a cada quadro, no tempo da cena (o caminho de um path não se
  // anima por CSS em todo navegador)
  const fundo = es ? [...raiz.querySelectorAll(".rede .ch, .rede .ct")] : [], ref = anims[0];
  let b0 = -1;
  const estufa = t => { const b = r2(valorEm(es.q, t)); if (b === b0) return; b0 = b; const r = redeCena(es.x, b); for (const el of fundo) el.setAttribute("d", el.classList.contains("ct") ? r.contorno : r.chao); };
  const anda = () => { estufa(ref.currentTime / dur); laco = ref.playState === "running" ? requestAnimationFrame(anda) : 0; };
  if (fundo.length && ref) anda();
  return {anims, parar() { clearTimeout(aviso); cancelAnimationFrame(laco); for (const a of anims) a.cancel(); },
    irPara(t) { cancelAnimationFrame(laco); for (const a of anims) { a.pause(); a.currentTime = t * dur; } if (fundo.length) estufa(t); }};
}
