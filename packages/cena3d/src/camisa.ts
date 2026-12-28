// As pinturas da cena, feitas ponto a ponto (sem canvas: o app não tem um): a camisa de cada jogador, com as listras e
// faixas do clube e o número, a bola e o gramado
import {Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType} from "three";
import {FAIXA} from "./corpo.ts";

/** o desenho da camisa, o de desenhoCamisa do motor (num quadro de 24×24, em que o corpo vai de x 6,7 a 17,3) */
export interface Desenho {fundo?: string; pecas: readonly {x: number; y: number; w: number; h: number; cor: string}[]; faixa?: {d: string; cor: string; larg: number}; mangas?: string; gola: string}
export interface Camisa {corpo: string; mangas: string; tinta: string; desenho?: Desenho | null; /** a faixa no peito do goleiro */ faixa?: string}

type Cor = [number, number, number];
const rgb = (h: string): Cor => { const n = new Color(h).getHex(SRGBColorSpace); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
function textura(d: Uint8Array, w: number, h: number) {
  const t = new DataTexture(d, w, h, RGBAFormat, UnsignedByteType); t.colorSpace = SRGBColorSpace; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// os números, em traços (numa caixa de 0,6 × 1)
const O = [[0, .15], [.15, 0], [.45, 0], [.6, .15], [.6, .85], [.45, 1], [.15, 1], [0, .85], [0, .15]], SEIS = [[.58, .16], [.45, 0], [.15, 0], [0, .15], [0, .85], [.15, 1], [.45, 1], [.6, .85], [.6, .58], [.45, .44], [.15, .44], [0, .58]];
const TRACOS: number[][][][] = [[O], [[[.1, .2], [.34, 0], [.34, 1]]], [[[0, .2], [0, .15], [.15, 0], [.45, 0], [.6, .15], [.6, .38], [0, 1], [.6, 1]]],
  [[[0, .15], [.15, 0], [.45, 0], [.6, .15], [.6, .37], [.48, .49], [.2, .49]], [[.48, .49], [.6, .61], [.6, .85], [.45, 1], [.15, 1], [0, .85]]], [[[.44, 1], [.44, 0], [0, .72], [.6, .72]]], [[[.57, 0], [.04, 0], [.02, .45], [.15, .4], [.45, .4], [.6, .55], [.6, .85], [.45, 1], [.15, 1], [0, .85]]],
  [SEIS], [[[0, 0], [.6, 0], [.22, 1]]], [[[.15, .48], [0, .35], [0, .13], [.15, 0], [.45, 0], [.6, .13], [.6, .35], [.45, .48], [.15, .48], [0, .62], [0, .86], [.15, 1], [.45, 1], [.6, .86], [.6, .62], [.45, .48]]], [SEIS.map(([x, y]) => [.6 - x, 1 - y])]];
const LARG = 512, ALT = 256, CORPO = Math.round(LARG * FAIXA);
function numero(d: Uint8Array, n: number, x0: number, cy: number, alt: number, tinta: Cor, borda: Cor | null) {
  const alg = String(n).split("").map(Number), passo = 0.82, larg = alg.length * passo - 0.22, X = x0 + CORPO / 2 - larg * alt / 2, Y = cy - alt / 2, G = 0.088;
  const segs = alg.flatMap((a, i) => TRACOS[a].flatMap(l => l.slice(1).map((p, j) => [l[j][0] + i * passo, l[j][1], p[0] + i * passo, p[1]])));
  for (let py = Math.max(0, Math.floor(Y - alt * .2)); py < Math.min(ALT, Y + alt * 1.2); py++) for (let px = Math.floor(X - alt * .2); px < X + (larg + .2) * alt; px++) {
    const x = (px + .5 - X) / alt, y = (py + .5 - Y) / alt; let m = 9;
    for (const [ax, ay, bx, by] of segs) { const ux = bx - ax, uy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy))), e = Math.hypot(x - ax - ux * k, y - ay - uy * k); if (e < m) m = e; }
    const i = (py * LARG + px) * 4, poe = (c: Cor, r: number) => { const k = Math.max(0, Math.min(1, (r - m) * alt + .5)); if (k) for (let q = 0; q < 3; q++) d[i + q] += (c[q] - d[i + q]) * k; };
    if (borda) poe(borda, G + .045);
    poe(tinta, G);
  }
}
/** a pintura da camisa: a frente, as costas e as mangas lado a lado (as medidas estão em corpo.ts) */
export function pintarCamisa(c: Camisa) {
  const d = new Uint8Array(LARG * ALT * 4), D = c.desenho, corpo = rgb(D?.fundo ?? c.corpo), mangas = rgb(D ? D.mangas ?? D.fundo ?? c.corpo : c.mangas), pecas = (D?.pecas ?? []).map(p => ({...p, c: rgb(p.cor)}));
  const f = D?.faixa, fc = f && rgb(f.cor), peito = c.faixa ? rgb(c.faixa) : null;
  // a faixa diagonal: do ombro (18,4; 2,2) à barra do outro lado (5,6; 21,8), como no desenho do motor
  const [ax, ay, bx, by] = [18.4, 2.2, 5.6, 21.8], L = Math.hypot(bx - ax, by - ay);
  for (let y = 0; y < ALT; y++) for (let x = 0; x < LARG; x++) {
    const manga = x >= 2 * CORPO, sy = 2.5 + (y + .5) / ALT * 19, sx = manga ? 2 + (x - 2 * CORPO) / (LARG - 2 * CORPO) * 4.6 : 6.7 + ((x % CORPO) + .5) / CORPO * 10.6;
    let cor = manga ? mangas : corpo;
    if (!manga || !D?.mangas) for (const p of pecas) if (sx >= p.x && sx < p.x + p.w && sy >= p.y && sy < p.y + p.h) cor = p.c;
    if (!manga && f && fc && Math.abs((sx - ax) * (by - ay) - (sy - ay) * (bx - ax)) / L < f.larg / 2) cor = fc;
    if (!manga && peito && sy > 9.4 && sy < 11.2) cor = peito;
    const i = (y * LARG + x) * 4; d[i] = cor[0]; d[i + 1] = cor[1]; d[i + 2] = cor[2]; d[i + 3] = 255;
  }
  return (n: number | null | undefined) => {
    const e = d.slice(), t = rgb(c.tinta), b = D ? rgb(c.tinta.toLowerCase() === "#fff" ? "#111" : "#fff") : null;
    if (n != null) { numero(e, n, 0, ALT * .4, ALT * .27, t, b); numero(e, n, CORPO, ALT * .42, ALT * .42, t, b); }
    return textura(e, LARG, ALT);
  };
}
/** a bola: os 12 gomos pretos e as costuras dos 20 brancos, no mapa da esfera */
export function pintarBola() {
  const W = 512, H = 256, d = new Uint8Array(W * H * 4), F = (1 + Math.sqrt(5)) / 2, V: number[][] = [];
  for (const a of [-1, 1]) for (const b of [-F, F]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const n1 = (v: number[]) => { const l = Math.hypot(...v); return v.map(x => x / l); }, dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], P = V.map(n1), C: number[][] = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (dot(P[i], P[j]) > .4 && dot(P[j], P[k]) > .4 && dot(P[i], P[k]) > .4) C.push(n1(P[i].map((v, q) => v + P[j][q] + P[k][q])));
  const viz = P.map(p => { const q = P.find(o => o !== p && dot(o, p) > .4)!, u = n1(q.map((v, i) => v - p[i] * dot(q, p))); return [u, [p[1] * u[2] - p[2] * u[1], p[2] * u[0] - p[0] * u[2], p[0] * u[1] - p[1] * u[0]]]; });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fi = (x + .5) / W * Math.PI * 2, te = (y + .5) / H * Math.PI, v = [-Math.cos(fi) * Math.sin(te), -Math.cos(te), Math.sin(fi) * Math.sin(te)];
    let i = 0; for (let k = 1; k < 12; k++) if (dot(P[k], v) > dot(P[i], v)) i = k;
    const c = dot(P[i], v), r = Math.hypot(...v.map((q, k) => q / c - P[i][k])), a = Math.atan2(dot(v, viz[i][1]), dot(v, viz[i][0])), g = Math.PI / 5, A = ((a % (2 * g)) + 2 * g) % (2 * g), borda = r * Math.cos(A - g);
    const s = C.map(o => dot(o, v)).sort((p, q) => q - p), costura = Math.min(Math.abs(borda - .3) / 1.2, borda > .3 ? (s[0] - s[1]) * .9 : 9);
    const val = borda < .3 ? 26 : costura < .016 ? 120 : 248, o = (y * W + x) * 4; d[o] = d[o + 1] = d[o + 2] = val; d[o + 3] = 255;
  }
  return textura(d, W, H);
}
/** o gramado: um quadradinho de grama que se repete, para multiplicar a cor das faixas */
export function pintarGrama() {
  const N = 128, d = new Uint8Array(N * N * 4); let s = 7; const r = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0) / 4294967296;
  for (let i = 0; i < N * N; i++) { const v = 208 + r() * 47; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const t = textura(d, N, N); t.wrapS = t.wrapT = RepeatWrapping; return t;
}
