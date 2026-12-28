// As pinturas da cena, feitas ponto a ponto (sem canvas: o app não tem um): a camisa de cada jogador, com as listras e faixas
// do clube, os punhos, um escudo no peito e, nas costas, o nome e o número; a bola e o gramado
import {Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType} from "three";
import {escreve, passosDosNumeros} from "./letras.ts";
import type {Camisa} from "@jogo/motor/camisa";
import {BARRA, BICO, FAIXA, MANGA, MEIA, TOPO} from "./tronco.ts";


type Cor = [number, number, number];
type Par = [number, number];
const rgb = (h: string): Cor => { const n = new Color(h).getHex(SRGBColorSpace); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mistura = (a: Cor, b: Cor, k: number): Cor => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function textura(d: Uint8Array, w: number, h: number) {
  const t = new DataTexture(d, w, h, RGBAFormat, UnsignedByteType); t.colorSpace = SRGBColorSpace; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Uma pintura demorada sai de linha em linha: quem prepara pinta um pedaço por vez (até a linha pedida), e quem usa, o que faltar
interface Obra {ate(linha: number): void}
function obra(linhas: number, pinta: (y: number) => void): Obra { let y = 0; return {ate(l) { for (; y < Math.min(l, linhas); y++) pinta(y); }}; }
/** o tecido, para multiplicar as cores: as dobras de quem veste, a sombra embaixo dos braços, as costuras e a trama. A mesma para
 *  todas as camisas */
const panos = new Map<number, {p: Float32Array; obra: Obra}>();
function tecido(ALT: number) {
  const pronto = panos.get(ALT); if (pronto) return pronto;
  const LARG = ALT * 2, CORPO = Math.round(LARG * FAIXA), MANGA = LARG - 2 * CORPO, p = new Float32Array(LARG * ALT), linha = (d: number, l: number) => Math.exp(-((d / l) ** 2)), px = 1.2 / ALT; let s = 5; const r = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0) / 4294967296;
  // cada dobra: de onde a onde (0 a 1 na largura e na altura), a largura e a força. Saem das axilas e se juntam na cintura
  const dobras = [[.04, .3, .34, .46, .02, .1], [.05, .36, .3, .6, .022, .08], [.96, .3, .66, .46, .02, .1], [.95, .36, .7, .6, .022, .08], [.12, .62, .4, .72, .02, .08], [.88, .64, .58, .75, .02, .08], [.2, .86, .46, .78, .024, .07], [.82, .88, .55, .8, .024, .07], [.3, .97, .33, .8, .02, .05], [.7, .97, .66, .82, .02, .05]]
    .map(([ax, ay, bx, by, l, f]) => { const dx = bx - ax, dy = by - ay, c = dx * dx + dy * dy, m = l * 4.4; return {ax, ay, dx, dy, c, r: Math.sqrt(c), l, f, x0: Math.min(ax, bx) - m, x1: Math.max(ax, bx) + m, y0: Math.min(ay, by) - m, y1: Math.max(ay, by) + m}; });
  // as costuras do lado, iguais em todas as linhas
  const lados = Float32Array.from({length: CORPO}, (_, x) => { const u = (x + .5) / CORPO, lado = Math.min(u, 1 - u); return (1 - .2 * linha(lado - .02, px)) * (1 - .12 * linha(lado, .05)); }), trama = () => 1 + (r() - .5) * .035;
  const feito = {p, obra: obra(ALT, y => {
    const v = (y + .5) / ALT, o = y * LARG, barra = 1 - .18 * linha(v - .955, px), punho = 1 - .16 * linha(v - .772, px * 1.1);
    for (let x = 0; x < 2 * CORPO; x++) p[o + x] = trama() * lados[x % CORPO] * barra;
    for (const q of dobras) if (v > q.y0 && v < q.y1) for (let x = Math.max(0, Math.floor(q.x0 * CORPO)); x < Math.min(CORPO, q.x1 * CORPO); x++) {
      const X = (x + .5) / CORPO - q.ax, Y = v - q.ay, t = Math.max(0, Math.min(1, (X * q.dx + Y * q.dy) / q.c)), ex = (X - q.dx * t) / (q.l * 2.2), ey = (Y - q.dy * t) / (q.l * 2.2), fora = ex * ex + ey * ey; if (fora > 4) continue;
      const d = (X * q.dy - Y * q.dx) / q.r, g = q.f * Math.sin(Math.PI * (.12 + .88 * t)) * Math.exp(-fora), a = linha(d, q.l), b = .6 * linha(d - q.l * 1.7, q.l);
      // nas costas, as mesmas, viradas e mais leves
      p[o + x] *= 1 - g * a + g * b; p[o + 2 * CORPO - 1 - x] *= 1 - .75 * (g * a - g * b);
    }
    for (let x = 0; x < MANGA; x++) { const u = (x + .5) / MANGA; p[o + 2 * CORPO + x] = trama() * punho * (1 - .05 * linha(v - .5 - .1 * Math.sin(u * 9), .03)) * (1 - .06 * linha(v - .3 - .12 * u, .03)) * (1 + .04 * linha(v - .42 - .1 * u, .04)); }
  })};
  panos.set(ALT, feito); return feito;
}
// as costas: o meio do nome e o do número (m, do chão), a altura das letras deles e até onde vão para os lados
const COSTAS = {nome: 1.388, altNome: 0.046, numero: 1.232, altNumero: 0.226, cabe: 0.272} as const;
/** a pintura da camisa: a frente, as costas e as mangas lado a lado (as medidas estão em tronco.ts); ALT: a altura dela em
 *  pontos (a largura é o dobro). O que ela devolve faz a camisa de cada um, com o número e, de perto, o nome nas costas */
export function pintarCamisa(c: Camisa, ALT = 256) {
  const LARG = ALT * 2, CORPO = Math.round(LARG * FAIXA), {d, obra: resto} = semNumero(c, ALT), tinta = rgb(c.tinta), borda = c.contorno ? rgb(c.contorno) : null, m = ALT / (TOPO - BARRA), largo = CORPO / (2 * MEIA); resto.ate(ALT);
  return (n: number | null | undefined, nome?: string | null) => {
    const e = d.slice(), cx = CORPO * 1.5, poe = (texto: string, y: number, alt: number, fio: number) => escreve(e, LARG, ALT, texto, cx, (TOPO - y) * m, alt * m, COSTAS.cabe * largo, tinta, borda && [borda, fio], largo / m);
    if (nome && ALT > 128) poe(nome, COSTAS.nome, COSTAS.altNome, 0.09);
    if (n != null) poe(String(n), COSTAS.numero, COSTAS.altNumero, 0.045);
    return textura(e, LARG, ALT);
  };
}
/** a pintura das camisas de uma partida em passos curtos: cada uma (e o tecido) em pedaços, para a cena só pôr o número */
export function passosDasCamisas(l: readonly Camisa[], ALT: number): (() => void)[] {
  const PARTES = ALT > 128 ? 4 : 1, pedacos = (o: () => Obra) => Array.from({length: PARTES}, (_, i) => () => o().ate(Math.ceil(ALT * (i + 1) / PARTES)));
  return [...passosDosNumeros(COSTAS.altNumero * ALT / (TOPO - BARRA), 2 * FAIXA * (TOPO - BARRA) / (2 * MEIA)), ...pedacos(() => tecido(ALT).obra), ...l.flatMap(c => pedacos(() => semNumero(c, ALT).obra))];
}
// as camisas sem número, guardadas entre uma cena e outra: as de um jogo (os dois times e os goleiros, de perto e de longe) e as do
// seguinte, sem crescer
interface Pintura {d: Uint8Array; obra: Obra}
const camisas = new Map<string, Pintura>(), GUARDA = 12;
function semNumero(c: Camisa, ALT: number): Pintura {
  const nome = ALT + JSON.stringify(c), pronta = camisas.get(nome); if (pronta) { camisas.delete(nome); camisas.set(nome, pronta); return pronta; }
  const nova = pintar(c, ALT); camisas.set(nome, nova); if (camisas.size > GUARDA) camisas.delete(camisas.keys().next().value!); return nova;
}
function pintar(c: Camisa, ALT: number): Pintura {
  const LARG = ALT * 2, CORPO = Math.round(LARG * FAIXA), pano = tecido(ALT), my = TOPO - BARRA;
  const d = new Uint8Array(LARG * ALT * 4), D = c.desenho, corpo = rgb(D?.fundo ?? c.corpo), mangas = rgb(D ? D.mangas ?? D.fundo ?? c.corpo : c.mangas), pecas = (D?.pecas ?? []).map(p => ({...p, c: rgb(p.cor)}));
  const f = D?.faixa, fc = f && rgb(f.cor), punho = c.gola ? rgb(c.gola) : null, tarja = c.tarja ? rgb(c.tarja) : null, brasao = c.escudo?.map(rgb), claro: Cor = [244, 244, 241], escuro: Cor = [24, 26, 29], suaviza = (q: number) => Math.max(0, Math.min(1, q * ALT / my + .5));
  // a faixa diagonal: do ombro (18,4; 2,2) à barra do outro lado (5,6; 21,8), como no desenho do motor
  const [ax, ay, bx, by] = [18.4, 2.2, 5.6, 21.8], L = Math.hypot(bx - ax, by - ay);
  // o escudo: a ponta embaixo e o topo reto; de fora para dentro, um fio claro, um escuro e as duas cores, com uma faixa no alto
  const [ex0, ey0, em, ea] = [.082, 1.372, .0265, .032], escudo = (X: number, Y: number): Cor | null => {
    const x = Math.abs(X - ex0) / em, y = (ey0 - Y) / ea, q = y < 0 ? Math.max(x, -y) : Math.max(x, Math.hypot(x * .92, y / 1.12)); if (q > 1) return null;
    return q > .88 ? claro : q > .75 ? escuro : y < -.36 ? brasao![1] : y < -.24 ? claro : brasao![X < ex0 ? 0 : 1];
  };
  // a abertura da gola polo: a tira que desce do bico, com dois botões
  const desce = c.corte === "polo" ? BICO.polo.y : 0;
  return {d, obra: obra(ALT, y => { pano.obra.ate(y + 1); const v = (y + .5) / ALT, Y = TOPO - v * my; for (let x = 0; x < LARG; x++) {
    const manga = x >= 2 * CORPO, sy = 2.5 + (manga ? (TOPO - MANGA.topo) / my + v / MANGA.vezes : v) * 19, sx = manga ? 2 + (x - 2 * CORPO) / (LARG - 2 * CORPO) * 4.6 : 6.7 + ((x % CORPO) + .5) / CORPO * 10.6, X = manga ? 0 : ((x % CORPO + .5) / CORPO - .5) * 2 * MEIA;
    let cor = manga ? mangas : corpo; const i = (y * LARG + x) * 4;
    if (!manga || !D?.mangas) for (const p of pecas) if (sx >= p.x && sx < p.x + p.w && sy >= p.y && sy < p.y + p.h) cor = p.c;
    if (!manga && f && fc && Math.abs((sx - ax) * (by - ay) - (sy - ay) * (bx - ax)) / L < f.larg / 2) cor = fc;
    if (manga && punho && v > .772) cor = punho;
    if (!manga && x >= CORPO) { if (tarja && (f || Math.abs(X) < .1467 && Y < 1.424 && Y > 1.098)) cor = tarja; }
    else if (!manga) {
      if (desce && punho && Y < desce + .02 && Y > desce - .086) {
        const k = suaviza(.0125 - Math.abs(X)); if (k) cor = mistura(cor, mistura(punho, escuro, Math.abs(X) > .0095 || Y < desce - .083 ? .22 : 0), k);
        for (const b of [.03, .064]) { const q = suaviza(.0036 - Math.hypot(X, Y - desce + b)); if (q) cor = mistura(cor, punho[0] + punho[1] + punho[2] > 380 ? escuro : claro, q * .85); }
      }
      if (brasao && Math.abs(X - ex0) < em * 1.1 && Math.abs(Y - ey0) < ea * 1.3) {
        // nove pontinhos em cada ponto, para as bordas saírem lisas
        let R = 0, G = 0, B = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const q = escudo(X + a * 2 * MEIA / CORPO / 3, Y + b * my / ALT / 3) ?? cor; R += q[0]; G += q[1]; B += q[2]; } cor = [R / 9, G / 9, B / 9];
      }
    }
    const k = pano.p[y * LARG + x]; for (let e = 0; e < 3; e++) d[i + e] = Math.min(255, cor[e] * k); d[i + 3] = 255;
  } })};
}
// a bola, o gramado e a rede são sempre iguais: pintados uma vez só; cada cena faz a sua textura com a mesma pintura
const prontas = new Map<string, Uint8Array>();
const umaVez = (nome: string, pinta: () => Uint8Array) => { let d = prontas.get(nome); if (!d) prontas.set(nome, d = pinta()); return d; };
/** a bola: os 12 gomos pretos e as costuras dos 20 brancos, no mapa da esfera */
export function pintarBola() {
  const W = 512, H = 256;
  return textura(umaVez("bola", () => bola(W, H)), W, H);
}
function bola(W: number, H: number) {
  const d = new Uint8Array(W * H * 4), F = (1 + Math.sqrt(5)) / 2, V: number[][] = [];
  for (const a of [-1, 1]) for (const b of [-F, F]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const n1 = (v: number[]) => { const l = Math.hypot(...v); return v.map(x => x / l); }, dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], P = V.map(n1), C: number[][] = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (dot(P[i], P[j]) > .4 && dot(P[j], P[k]) > .4 && dot(P[i], P[k]) > .4) C.push(n1(P[i].map((v, q) => v + P[j][q] + P[k][q])));
  const viz = P.map(p => { const q = P.find(o => o !== p && dot(o, p) > .4)!, u = n1(q.map((v, i) => v - p[i] * dot(q, p))); return [u, [p[1] * u[2] - p[2] * u[1], p[2] * u[0] - p[0] * u[2], p[0] * u[1] - p[1] * u[0]]]; });
  const v = [0, 0, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fi = (x + .5) / W * Math.PI * 2, te = (y + .5) / H * Math.PI; v[0] = -Math.cos(fi) * Math.sin(te); v[1] = -Math.cos(te); v[2] = Math.sin(fi) * Math.sin(te);
    let i = 0, c = -9; for (let k = 0; k < 12; k++) { const e = dot(P[k], v); if (e > c) { c = e; i = k; } }
    const r = Math.sqrt(Math.max(0, 1 / (c * c) - 1)), a = Math.atan2(dot(v, viz[i][1]), dot(v, viz[i][0])), g = Math.PI / 5, A = ((a % (2 * g)) + 2 * g) % (2 * g), borda = r * Math.cos(A - g);
    let s0 = -9, s1 = -9; if (borda > .3) for (const o of C) { const e = dot(o, v); if (e > s0) { s1 = s0; s0 = e; } else if (e > s1) s1 = e; }
    const costura = Math.min(Math.abs(borda - .3) / 1.2, borda > .3 ? (s0 - s1) * .9 : 9);
    const val = borda < .3 ? 26 : costura < .016 ? 120 : 248, o = (y * W + x) * 4; d[o] = d[o + 1] = d[o + 2] = val; d[o + 3] = 255;
  }
  return d;
}
/** o gramado: um quadradinho de grama que se repete, para multiplicar a cor das faixas */
export function pintarGrama() {
  const N = 128, t = textura(umaVez("grama", () => grama(N)), N, N); t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function grama(N: number) {
  const d = new Uint8Array(N * N * 4); let s = 7; const r = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0) / 4294967296;
  for (let i = 0; i < N * N; i++) { const v = 208 + r() * 47; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  return d;
}
/** a rede: um pedaço que se repete, com os fios em volta de vãos de seis lados. Duas fileiras de vãos, a segunda no meio dos
 *  da primeira; a altura é √3 vezes a largura. Transparente fora dos fios */
export function pintarRede() {
  const W = 128, H = 222, t = textura(umaVez("rede", () => rede(W, H)), W, H); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}
function rede(W: number, H: number) {
  const d = new Uint8Array(W * H * 4), n = 2, a = W / n, FIO = 3.3;
  // os centros dos vãos: a fileira k a cada a·√3/2; o fio é onde os dois centros mais perto estão à mesma distância
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let d1 = 1e9, d2 = 1e9; const px = x + .5, py = (y + .5) / H * a * Math.sqrt(3) * n;
    let c1: Par = [0, 0], c2: Par = [0, 0];
    const k0 = Math.round(py / (a * Math.sqrt(3) / 2));
    for (let k = k0 - 2; k <= k0 + 2; k++) { const cy = k * a * Math.sqrt(3) / 2, des = (k & 1) * a / 2, q = Math.round((px - des) / a); for (let j = q - 1; j <= q + 1; j++) { const c: Par = [des + j * a, cy], e = (px - c[0]) ** 2 + (py - cy) ** 2; if (e < d1) { d2 = d1; c2 = c1; d1 = e; c1 = c; } else if (e < d2) { d2 = e; c2 = c; } } }
    // a distância até a borda entre os dois
    const borda = Math.abs(d2 - d1) / (2 * Math.hypot(c2[0] - c1[0], c2[1] - c1[1])), f = Math.max(0, Math.min(1, FIO - borda + .5)), i = (y * W + x) * 4, luz = 255 - 60 * Math.min(1, borda / FIO) ** 2;
    d[i] = d[i + 1] = d[i + 2] = luz; d[i + 3] = 255 * f;
  }
  return d;
}
/** a placa do quarto árbitro: o número de quem sai, em vermelho, à esquerda, e o de quem entra, em verde, à direita */
export function pintarPlaca(sai: number | null | undefined, entra: number | null | undefined) {
  const W = 256, H = 128, d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = Math.min(x, y, W - 1 - x, H - 1 - y), v = b < 6 ? 210 : Math.abs(x - W / 2 + .5) < 2 ? 70 : (x % 4 < 1 || y % 4 < 1) ? 14 : 24, i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  for (const [n, cx, cor] of [[sai, W * .27, [255, 74, 62]], [entra, W * .73, [84, 240, 128]]] as [number | null | undefined, number, Cor][]) if (n != null) escreve(d, W, H, String(n), cx, H * .5, H * .62, W * .4, cor);
  // a primeira linha da textura é a de baixo
  const v = new Uint8Array(d.length); for (let y = 0; y < H; y++) v.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  return textura(v, W, H);
}
const CABELO: Cor = [28, 22, 18];
/** quantas pessoas e quantas filas tem o pedaço da torcida que se repete */
export const TORCIDA = {pessoas: 24, filas: 12} as const;
/** a torcida: uma fila em cima da outra, com a maioria nas cores do time e alguns de braços para cima, num pedaço que se repete */
export function pintarTorcida(cores: readonly string[]) {
  const C = 16, W = TORCIDA.pessoas * C, H = TORCIDA.filas * C, d = new Uint8Array(W * H * 4), fundo = rgb("#3b4644"), cadeira = rgb("#55625f"), roupas = [cores[0], cores[0], cores[0], cores[0], cores[1] ?? cores[0], cores[1] ?? cores[0], "#e9e9e4", "#5d6670", "#23272d"].map(rgb), peles = ["#f0c5a2", "#c98e62", "#a86f47", "#7f4f31", "#5c3825"].map(rgb);
  let s = 11; const r = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0) / 4294967296, poe = (x: number, y: number, c: Cor, k = 1) => { const i = (y * W + (x + W) % W) * 4; for (let q = 0; q < 3; q++) d[i + q] = c[q] * k; };
  for (let i = 0; i < W * H; i++) d[i * 4 + 3] = 255;
  for (let f = 0; f < TORCIDA.filas; f++) {
    // v cresce para cima: os pés da fila em baixo, as cabeças em cima; no fundo, o encosto das cadeiras
    for (let y = 0; y < C; y++) for (let x = 0; x < W; x++) poe(x, f * C + y, y < 9 && x % C > 1 && x % C < 14 ? cadeira : fundo);
    for (let p = 0; p < TORCIDA.pessoas; p++) {
      if (r() < 0.03) continue;
      const x0 = p * C + Math.floor(r() * 3) - 1, y0 = f * C, roupa = roupas[Math.floor(r() * roupas.length)], pele = peles[Math.floor(r() * peles.length)], luz = 0.8 + r() * 0.2, baixo = Math.floor(r() * 2), cabelo = r() < 0.2 ? roupa : r() < 0.15 ? rgb("#c9a050") : CABELO, sobe = r();
      for (let y = 0; y < 10 - baixo; y++) { const m = y > 8 - baixo ? 1 : 0; for (let x = 2 + m; x < 14 - m; x++) poe(x0 + x, y0 + y, roupa, luz * (x < 4 || x > 11 ? 0.82 : 1)); }
      // a cabeça redonda, com o cabelo em cima
      const cy = 12.2 - baixo; for (let y = 9 - baixo; y < C; y++) for (let x = 4; x < 12; x++) { const e = ((x + .5 - 8) / 3.1) ** 2 + ((y + .5 - cy) / 3.4) ** 2; if (e < 1) poe(x0 + x, y0 + y, y + .5 > cy + 1.1 ? cabelo : pele, luz); }
      // os braços para cima, de um lado ou dos dois
      for (const [x, k] of [[2, 0.34], [12, 0.2]] as const) if (sobe < k) for (let y = 7; y < C - 1; y++) { poe(x0 + x, y0 + y, y > 11 ? pele : roupa, luz); poe(x0 + x + 1, y0 + y, y > 11 ? pele : roupa, luz * 0.9); }
    }
  }
  const t = textura(d, W, H); t.wrapS = t.wrapT = RepeatWrapping; return t;
}
