// Os números e as letras das camisas, em contornos: cada um é feito de traços grossos, com as pontas retas e as curvas redondas. Daqui
// saem o número das camisas desenhadas (camisa.ts) e o pintado nas camisas em 3D (packages/cena3d/src/letras.ts)
export type P = [x: number, y: number];
/** traço: um caminho com a grossura; laço: um caminho fechado; chapa: a forma já pronta, com ou sem furos */
type Peca = {traco: P[]} | {laco: P[]} | {chapa: P[][]};
interface Glifo {larg: number; pecas: Peca[]}

// a caixa: 0,52 × 1, com o traço de 0,17; o meio do traço vai de L a R e de T a B, e as curvas têm o raio de meia largura
const M = 0.085, W = 0.52, L = M, R = W - M, T = M, B = 1 - M, C = W / 2, r = (R - L) / 2, Q = Math.PI / 2;
/** um arco de a até b (em quartos de volta, a partir da direita, no sentido do relógio na tela) */
const arco = (cx: number, cy: number, a: number, b: number, rx = r, ry = rx): P[] => Array.from({length: 9}, (_, i) => { const t = (a + (b - a) * i / 8) * Q; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const cano = (x0: number, x1: number, y0: number, y1: number, q = (x1 - x0) / 2): P[] => { const ry = Math.min(q, (y1 - y0) / 2); return [...arco(x0 + q, y0 + ry, 2, 3, q, ry), ...arco(x1 - q, y0 + ry, 3, 4, q, ry), ...arco(x1 - q, y1 - ry, 0, 1, q, ry), ...arco(x0 + q, y1 - ry, 1, 2, q, ry)]; };
const vira = (p: P[]): P[] => p.map(([x, y]) => [W - x, 1 - y]), haste = (x: number, y0 = -0.1, y1 = 1.1): Peca => ({traco: [[x, y0], [x, y1]]}), t = (...p: P[]): Peca => ({traco: p}), g = (larg: number, ...pecas: Peca[]): Glifo => ({larg, pecas});
const SEIS = [cano(L, R, 0.405, B), [[R, 0.29], ...arco(C, T + r, 4, 2), [L, 0.7]] as P[]], barriga = (y0: number, y1: number, x = R, a = L): Peca => { const q = (y1 - y0) / 2; return {laco: [[a, y0], ...arco(x - q, y0 + q, 3, 5, q), [a, y1]]}; };
const GLIFOS: Record<string, Glifo> = {
  0: g(W, {laco: cano(L, R, T, B)}),
  1: g(0.36, {chapa: [[[0.165, 0], [0.335, 0], [0.335, 1], [0.165, 1], [0.165, 0.225], [0.02, 0.29], [0.02, 0.115]]]}),
  2: g(W, t([L, 0.32], ...arco(C, T + r, 2, 4), [R, 0.33], [R - 0.02, 0.41], [R - 0.07, 0.5], [0, 0.965]), {chapa: [[[0, 0.835], [W, 0.835], [W, 1], [0, 1]]]}),
  3: g(W, t([L, 0.29], ...arco(C, T + r, 2, 4), ...arco(R - 0.16, 0.33, 0, 1, 0.16), [0.18, 0.49]), t([0.18, 0.49], ...arco(R - 0.17, 0.66, 3, 4, 0.17), ...arco(C, B - r, 0, 2), [L, 0.71])),
  4: g(0.55, {chapa: [[[0.225, 0], [0.45, 0], [0.45, 0.635], [0.55, 0.635], [0.55, 0.8], [0.45, 0.8], [0.45, 1], [0.28, 1], [0.28, 0.8], [0, 0.8], [0, 0.65]], [[0.28, 0.25], [0.28, 0.635], [0.155, 0.635]]]}),
  5: g(W, {chapa: [[[0.035, 0], [0.49, 0], [0.49, 0.165], [0.195, 0.165], [0.185, 0.42], [0.18, 0.53], [0.01, 0.53]]]}, t(...arco(C, 0.405 + r, 2.5, 4), ...arco(C, B - r, 0, 2), [L, 0.7])),
  6: g(W, {laco: SEIS[0]}, {traco: SEIS[1]}), 9: g(W, {laco: vira(SEIS[0])}, {traco: vira(SEIS[1])}),
  7: g(W, {chapa: [[[0, 0], [W, 0], [W, 0.15], [0.27, 1], [0.09, 1], [0.335, 0.17], [0, 0.17]]]}),
  8: g(W, {laco: cano(L + 0.012, R - 0.012, T, 0.485)}, {laco: cano(L, R, 0.485, B)}),
  A: g(0.56, t([0.065, 1.1], [0.255, -0.1]), t([0.495, 1.1], [0.305, -0.1]), t([0.15, 0.72], [0.41, 0.72])),
  B: g(W, barriga(T, 0.485, R - 0.015), barriga(0.485, B)), C: g(W, t([R, 0.33], ...arco(C, T + r, 4, 2), ...arco(C, B - r, 2, 0), [R, 0.67])),
  D: g(W, {laco: [[L, T], ...arco(R - 0.17, T + 0.17, 3, 4, 0.17), ...arco(R - 0.17, B - 0.17, 0, 1, 0.17), [L, B]]}),
  E: g(0.47, t([0.47, T], [L, T], [L, B], [0.47, B]), t([L, 0.49], [0.42, 0.49])), F: g(0.46, t([0.46, T], [L, T], [L, 1.1]), t([L, 0.51], [0.41, 0.51])),
  G: g(W, t([R, 0.31], ...arco(C, T + r, 4, 2), ...arco(C, B - r, 2, 0), [R, 0.56], [0.27, 0.56])), H: g(W, haste(L), haste(R), t([L, 0.49], [R, 0.49])), I: g(0.17, haste(L)),
  J: g(0.48, t([0.395, -0.1], ...arco(0.395 - 0.155, B - 0.155, 0, 2, 0.155), [L, 0.7])), K: g(0.54, haste(L), t([0.5, -0.08], [0.14, 0.62]), t([0.25, 0.4], [0.49, 1.08])), L: g(0.45, t([L, -0.1], [L, B], [0.45, B])),
  M: g(0.68, haste(L), haste(0.595), t([0.1, -0.1], [0.34, 0.68], [0.58, -0.1])), N: g(0.54, haste(L), haste(0.455), t([0.075, -0.05], [0.465, 1.05])), O: g(W, {laco: cano(L, R, T, B)}),
  P: g(W, haste(L), barriga(T, 0.55)), Q: g(W, {laco: cano(L, R, T, B)}, t([0.27, 0.68], [0.5, 1.02])), R: g(0.53, haste(L), barriga(T, 0.52), t([0.25, 0.5], [0.46, 1.1])),
  S: g(W, t([R, 0.31], ...arco(C, T + r, 4, 2), [L, 0.3], ...arco(L + 0.13, 0.32, 2, 1, 0.13, 0.15), ...arco(R - 0.13, 0.66, 3, 4, 0.13, 0.15), [R, B - r], ...arco(C, B - r, 0, 2), [L, 0.69])),
  T: g(0.48, t([0, T], [0.48, T]), haste(0.24, T)), U: g(W, t([L, -0.1], ...arco(C, B - r, 2, 0), [R, -0.1])), V: g(0.56, t([0.055, -0.1], [0.265, 1.1]), t([0.505, -0.1], [0.295, 1.1])), W: g(0.8, t([0.06, -0.1], [0.215, 1.1]), t([0.39, -0.1], [0.225, 1.1]), t([0.41, -0.1], [0.575, 1.1]), t([0.74, -0.1], [0.585, 1.1])),
  X: g(0.55, t([0.055, -0.08], [0.495, 1.08]), t([0.495, -0.08], [0.055, 1.08])), Y: g(0.55, t([0.045, -0.1], [0.275, 0.55], [0.505, -0.1]), haste(0.275, 0.5)), Z: g(0.49, t([0.01, T], [0.48, T]), t([0.01, B], [0.48, B]), t([0.4, 0.1], [0.09, 0.9])),
  " ": g(0.2), "-": g(0.3, t([0.02, 0.52], [0.28, 0.52])), ".": g(0.17, t([0, B], [0.17, B])), "'": g(0.17, t([L, 0], [L, 0.25]))
};
// os acentos, por cima (ou por baixo) da letra: [caminhos], com x a partir do meio dela
const ACENTOS: Record<string, P[][]> = {"\u0301": [[[-0.05, -0.1], [0.09, -0.26]]], "\u0300": [[[0.05, -0.1], [-0.09, -0.26]]], "\u0302": [[[-0.14, -0.1], [0, -0.23], [0.14, -0.1]]], "\u0303": [[[-0.15, -0.13], [-0.06, -0.2], [0.06, -0.14], [0.15, -0.21]]], "\u0308": [[[-0.15, -0.17], [-0.05, -0.17]], [[0.05, -0.17], [0.15, -0.17]]], "\u0327": [[[0.02, 1], [-0.01, 1.2]]]};

/** os dois lados de um caminho com a grossura, com as quinas vivas */
function lados(p: P[], m: number, fecha: boolean): P[][] {
  const q = p.filter((a, i) => !i || Math.hypot(a[0] - p[i - 1][0], a[1] - p[i - 1][1]) > 1e-4); if (fecha && Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) < 1e-4) q.pop();
  const n = q.length, nor = (a: P, b: P): P => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / d, (b[0] - a[0]) / d]; }, e: P[] = [], d: P[] = [];
  q.forEach((a, i) => {
    const antes = i ? q[i - 1] : fecha ? q[n - 1] : null, depois = i < n - 1 ? q[i + 1] : fecha ? q[0] : null, u = antes ? nor(antes, a) : nor(a, depois!), v = depois ? nor(a, depois) : u, k = m / Math.max(0.3, 1 + u[0] * v[0] + u[1] * v[1]), x = (u[0] + v[0]) * k, y = (u[1] + v[1]) * k;
    e.push([a[0] + x, a[1] + y]); d.push([a[0] - x, a[1] - y]);
  });
  return fecha ? [e, d] : [[...e, ...d.reverse()]];
}
/** uma letra pronta: a largura (em alturas de letra), as formas dela, com ou sem furos, e as dos acentos. As pontas dos traços passam da
 *  caixa: a letra acaba na linha de cima (0), na de baixo (1) e, se reta, nos lados */
export interface Letra {larg: number; formas: P[][][]; acentos: P[][][]; reta: boolean}
const prontas = new Map<string, Letra>();
export function letra(c: string): Letra {
  let l = prontas.get(c); if (l) return l;
  const [base, ...marcas] = c.normalize("NFD"), gl = GLIFOS[base] ?? GLIFOS["-"];
  l = {larg: gl.larg, reta: base <= "9", formas: gl.pecas.map(p => "traco" in p ? lados(p.traco, M, false) : "laco" in p ? lados(p.laco, M, true) : p.chapa), acentos: marcas.flatMap(a => ACENTOS[a] ?? []).map(t => lados(t.map(([x, y]): P => [x + gl.larg / 2, y]), 0.06, false))};
  prontas.set(c, l); return l;
}
/** o espaço entre duas letras */
export const ENTRE = 0.085;
/** a largura do texto, em alturas de letra */
export const larguraDe = (l: readonly string[]) => l.reduce((s, c) => s + letra(c).larg + ENTRE, -ENTRE);

/** o pedaço de uma volta que fica do lado certo da reta (x ou y, antes ou depois de v) */
const apara = (p: P[], e: 0 | 1, v: number, depois: boolean): P[] => p.flatMap((b, i) => {
  const a = p[(i || p.length) - 1], fa = depois ? a[e] >= v : a[e] <= v, fb = depois ? b[e] >= v : b[e] <= v, k = (v - a[e]) / (b[e] - a[e]), c: P = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  return fb ? fa ? [b] : [c, b] : fa ? [c] : [];
});
const area = (p: P[]) => p.reduce((s, b, i) => { const a = p[(i || p.length) - 1]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), r2 = (v: number) => Math.round(v * 100) / 100;
/** o número como um desenho em SVG (o d de um path), com o meio em cx, cy e a altura alt; se passar da largura cabe, ele se estreita */
export function desenhoDoNumero(n: number | string, cx: number, cy: number, alt: number, cabe: number): string {
  const l = [...String(n)], k = Math.min(1, cabe / (larguraDe(l) * alt)); let x = cx - larguraDe(l) * k * alt / 2, d = "";
  for (const c of l) {
    const {larg, formas} = letra(c);
    for (const f of formas) [...f].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))).forEach((v, i) => {
      let q = apara(apara(apara(apara(v, 1, 0, true), 1, 1, false), 0, 0, true), 0, larg, false); if (q.length < 3) return;
      // a volta de fora num sentido e os furos no outro: juntas, as formas não se apagam
      if (area(q) > 0 !== (i === 0)) q = q.reverse(); d += `M${q.map(([a, b]) => `${r2(x + a * k * alt)} ${r2(cy + (b - 0.5) * alt)}`).join(" ")}Z`;
    });
    x += (larg + ENTRE) * k * alt;
  }
  return d;
}
