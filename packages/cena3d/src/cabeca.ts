// A cabeça, presa ao osso dela (não dobra): o crânio, o queixo, o nariz, as orelhas, os olhos, a boca, a barba e o cabelo. Em volta
// do centro do crânio
import type {Barba, Cabelo} from "./aparencia.ts";
import {an, Malha, type Peso, type Zona} from "./malha.ts";

type P3 = [number, number, number];
/** o meio do crânio e o tamanho dele (m) */
const R: P3 = [0.076, 0.112, 0.097], W: Peso = ["cabeca"];
const g = (v: number, c: number, l: number) => Math.exp(-(((v - c) / l) ** 2)), ss = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** da esfera à cabeça: o rosto afina para o queixo e fica mais plano na frente; a nuca é mais alta que o queixo */
function forma(x: number, y: number, z: number): P3 {
  const baixo = Math.max(0, -y), frente = Math.max(0, z), cheio = y > 0 ? Math.min(1.45, (1 - Math.min(0.9999, y) ** 2.7) ** (1 / 2.7) / Math.sqrt(1 - Math.min(0.9999, y) ** 2)) : 1, lado = (1 - 0.17 * baixo ** 1.5) * (1 + 0.16 * g(y, -0.72, 0.28)) * cheio - 0.05 * g(y, 0.15, 0.25) * frente;
  let Z = z * cheio * (1 - 0.07 * frente * g(y, 0, 0.9)) + (z < 0 ? 0.32 * baixo ** 1.5 * -z : 0), Y = y * (y < 0 ? 1.1 - 0.24 * Math.max(0, -z) : 0.94);
  if (z > 0) Z += -0.075 * g(y, 0.06, 0.12) * g(Math.abs(x), 0.36, 0.17) + 0.05 * g(y, 0.25, 0.12) * g(x, 0, 0.5) + 0.06 * g(y, -0.82, 0.18) * g(x, 0, 0.3) + 0.035 * g(y, -0.2, 0.2) * g(Math.abs(x), 0.5, 0.18);
  if (y < -0.9 && z < 0) Y += 0.06;
  return [x * lado, Y, Z];
}

// ---------- a barba ----------
/** quanto a barba cobre a pele em cada ponto do rosto (0 a 1): nos lados (da orelha ao queixo), no queixo e em volta da boca */
function barbaEm(tipo: Barba, x: number, y: number, z: number): number {
  if (tipo === "sem" || z < -0.2) return 0;
  // até onde ela sobe na bochecha, em volta do rosto (v: 0 na frente, π/2 na orelha): a costeleta, a linha do maxilar e o bigode
  const a = Math.abs(x), v = Math.atan2(a, z), alto = v > 1.1 ? -0.42 + 0.56 * ss(1.1, 1.42, v) : v > 0.55 ? -0.47 + 0.05 * ss(0.8, 1.1, v) : -0.47 + 0.12 * (1 - ss(0.3, 0.55, v)), boca = 1 - ss(-0.62, -0.54, y) * (1 - ss(-0.45, -0.38, y)) * (1 - ss(0.2, 0.32, a));
  const lados = (1 - ss(alto - 0.05, alto + 0.05, y)) * ss(-0.12, 0.06, z) * boca * (1 - 0.75 * ss(-0.99, -0.93, -Math.abs(y)) * ss(0.92, 0.99, -y)), meio = 1 - ss(0.34, 0.46, a);
  if (tipo === "cavanhaque") return lados * meio * 0.86;
  if (tipo === "bigode") return lados * ss(-0.52, -0.42, y) * (1 - ss(0.3, 0.42, a)) * 0.86;
  return lados * (tipo === "rala" ? 0.42 : 0.93);
}

// ---------- o cabelo ----------
/** a casca do cabelo, da testa à nuca. alto e lado: quanto ela sai do crânio em cima e dos lados (1: o tamanho dele); tom:
 *  quanto cobre a pele em cada ponto (a: a volta, 0 na testa e π na nuca; y: a altura, -1 a 1); onda: o relevo; nuca: até onde desce */
interface Casca {alto: number; lado: number; onda?: (x: number, y: number, z: number, a: number) => number; tom?: (a: number, y: number, x: number, z: number) => number; mais?: (x: number, y: number, z: number, top: number) => number; nuca?: number; testa?: number}
const mecha = (x: number, y: number, z: number, a: number) => 0.008 * Math.sin(a * 17 + y * 5), crespa = (k: number) => (x: number, y: number, z: number) => k * Math.sin(x * 23) * Math.sin(y * 21) * Math.sin(z * 22);
// a máquina dos lados: quase nada perto da orelha, cheio em cima
const maquina = (de: number, ate: number) => (a: number, y: number) => a < 0.62 ? 0.95 : 0.16 + 0.8 * ss(de, ate, y);
const CASCAS: Record<Exclude<Cabelo, "careca">, Casca> = {
  raspado: {alto: 0.022, lado: 0.018, onda: () => 0, tom: () => 0.76},
  curto: {alto: 0.09, lado: 0.055, onda: mecha},
  disfarcado: {alto: 0.13, lado: 0.012, onda: (x, y, z, a) => mecha(x, y, z, a) * ss(0.4, 0.7, y), tom: maquina(0.08, 0.6)},
  topete: {alto: 0.1, lado: 0.05, onda: mecha, mais: (_x, _y, z, top) => 0.14 * top ** 2 * (0.4 + 0.9 * Math.max(0, z + 0.3))},
  crespo: {alto: 0.27, lado: 0.17, onda: crespa(0.022)},
  cachos: {alto: 0.34, lado: 0.012, onda: (x, y, z) => crespa(0.05)(x, y, z) * ss(0.35, 0.65, y), tom: maquina(0.1, 0.5), mais: (_x, _y, z, top) => 0.06 * top * Math.max(0, z)},
  black: {alto: 0.56, lado: 0.5, onda: crespa(0.035)},
  trancas: {alto: 0.02, lado: 0.02, onda: () => 0, tom: () => 0.62},
  dreads: {alto: 0.12, lado: 0.07, onda: crespa(0.02)},
  comprido: {alto: 0.12, lado: 0.09, onda: mecha, nuca: -0.72},
  coque: {alto: 0.05, lado: 0.03, onda: (x, y, z, a) => 0.006 * Math.sin(a * 24)},
  moicano: {alto: 0.05, lado: 0.012, onda: () => 0, tom: (_a, y, x) => 0.24 + 0.74 * (1 - ss(0.3, 0.42, Math.abs(x))) * ss(0.1, 0.4, y + 0.2), mais: (x, _y, z, top) => 0.2 * (1 - ss(0.2, 0.44, Math.abs(x))) * top * (0.8 + 0.4 * Math.max(0, z))}
};
function casca(m: Malha, c: Casca) {
  const tons: number[] = []; let k = 0;
  m.bola([0, 0, 0], R, () => ["cabelo", tons[k++]], W, 48, 22, (ux, uy, uz) => {
    // até onde o cabelo desce em cada direção: a testa, as costeletas e a nuca
    const a = Math.atan2(Math.abs(ux), uz), linha = a < 0.75 ? (c.testa ?? 0.6) - 0.06 * a : a < 1.25 ? 0.555 - (a - 0.75) * 0.9 : a < 1.75 ? 0.105 + (a - 1.25) * 0.4 : Math.max(c.nuca ?? -0.55, 0.3 - (a - 1.75) * 1.1);
    // as voltas da bola vão da linha do cabelo ao alto da cabeça, para a borda sair lisa
    const h = (Math.asin(Math.max(-1, Math.min(1, uy))) + Math.PI / 2) / Math.PI, lat = Math.asin(Math.max(-0.98, linha)), b = lat + (Math.PI / 2 - lat) * h, r0 = Math.hypot(ux, uz) || 1, x = Math.cos(b) * ux / r0, y = Math.sin(b), z = Math.cos(b) * uz / r0;
    const sai = Math.sqrt(Math.min(1, h / 0.3)), p = forma(x, y, z), top = Math.max(0, y), vol = (c.lado + (c.alto - c.lado) * ss(0.2, 0.75, y)) * (1 - 0.3 * Math.max(0, z)), e = 0.985 + (vol + (c.onda ?? mecha)(x, y, z, a) + 0.026) * sai;
    tons.push(c.tom ? c.tom(a, y, x, z) : 1);
    return [p[0] * e, p[1] * e + (c.mais?.(x, y, z, top) ?? 0) * sai, p[2] * e];
  });
}
/** um ponto em cima do crânio: de lado (rad, 0 no meio) e em volta, da testa (0) à nuca (π), a uma distância fora dele (m) */
function noCranio(lado: number, volta: number, fora: number): P3 {
  const p = forma(Math.sin(lado), Math.cos(lado) * Math.sin(volta), Math.cos(lado) * Math.cos(volta)), d = Math.hypot(p[0] * R[0], p[1] * R[1], p[2] * R[2]), k = 1 + fora / d; return [p[0] * R[0] * k, p[1] * R[1] * k, p[2] * R[2] * k];
}
function cabelos(m: Malha, cabelo: Exclude<Cabelo, "careca">) {
  casca(m, CASCAS[cabelo]); const {leve} = m, seg = leve ? 4 : 6;
  if (cabelo === "comprido") {
    // o que cai atrás, até os ombros
    const c = (y: number, rx: number, rz: number, z: number) => an(0, y, z, rx, rz, W, 2.2); m.tubo([c(0.03, 0.08, 0.1, -0.006), c(-0.02, 0.083, 0.104, -0.01), c(-0.07, 0.084, 0.1, -0.014), c(-0.115, 0.082, 0.09, -0.02), c(-0.15, 0.074, 0.078, -0.026), c(-0.166, 0.05, 0.062, -0.03)], 26, "cabelo", {de: Math.PI + 0.2, ate: Math.PI * 2 - 0.2, mexe: (x, y, z) => { const k = 1 + 0.035 * Math.sin(Math.atan2(x, -z) * 11 + y * 30) * Math.min(1, Math.max(0, 0.03 - y) * 14); return [x * k, y, z * k]; }});
  } else if (cabelo === "coque") {
    m.bola([0, 0.066, -0.107], [0.031, 0.03, 0.027], "cabelo", W, 14, 10, (x, y, z) => { const e = 1 + 0.05 * Math.sin(Math.atan2(y, x) * 5 + z * 4); return [x * e, y * e, z * e]; });
  } else if (cabelo === "trancas") {
    // as tranças rentes, da testa à nuca, e as pontas atrás
    const n = leve ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const l = (i - (n - 1) / 2) * (2.1 / n), ini = 0.66 - Math.abs(l) * 0.1, pts: P3[] = [], rs: number[] = [], N = leve ? 6 : 12;
      for (let j = 0; j <= N; j++) { pts.push(noCranio(l, ini + (Math.PI + 0.32 - ini) * j / N, 0.0045)); rs.push((leve ? 0.0115 : 0.0085) * (j ? 1 : 0.6) * (leve || j % 2 ? 1 : 1.14)); }
      const [x, y, z] = pts[N]; for (const d of [0.03, 0.062]) { pts.push([x * (1 - d * 2), y - d, z - 0.004]); rs.push(d < 0.05 ? 0.0085 : 0.005); }
      m.fio(pts, rs, "cabelo", W, seg);
    }
  } else if (cabelo === "dreads") {
    // caem em volta, dos lados à nuca, em duas camadas; na frente, mais curtos
    for (const [n, alto, ate, r] of leve ? [[11, 0.62, -0.1, 0.0125]] : [[15, 0.45, -0.115, 0.0095], [13, 0.8, -0.085, 0.0095]]) for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, a = 0.62 + (Math.PI * 2 - 1.24) * u, tras = Math.min(1, Math.max(0, (Math.min(a, Math.PI * 2 - a) - 0.62) / 1)), v = (k: number) => 0.5 + 0.5 * Math.sin(i * 12.9 + k * 7.1), y0 = alto * 0.94 * R[1], cr = Math.cos(Math.asin(Math.min(0.98, alto * 0.86)));
      const at = (k: number, y: number, mais = 0): P3 => [Math.sin(a + mais) * R[0] * k, y, Math.cos(a + mais) * R[2] * k], fim = -0.01 + (ate + 0.01) * tras + v(1) * 0.022;
      m.fio([at(cr * 0.8, y0 + 0.02), at(cr * 1.12, y0 + 0.012), at(1.16 + v(2) * 0.05, y0 * 0.45 + fim * 0.1), at(1.2 + v(3) * 0.05, (y0 + fim) * 0.35, v(4) * 0.08 - 0.04), at(1.14 + v(4) * 0.08, fim, v(5) * 0.12 - 0.06)], [r * 0.8, r, r, r, r * 0.7], "cabelo", W, leve ? 4 : 5);
    }
  }
}
/** a cabeça inteira; leve: sem o que não se vê de longe */
export function malhaCabeca(cabelo: Cabelo, barba: Barba, faixa: boolean, leve: boolean) {
  const m = new Malha(leve), cheia = barba === "cheia" ? 0.055 : 0;
  m.bola([0, 0, 0], R, (x, y, z): readonly [Zona, number] => { const k = barbaEm(barba, x, y, z); return k > 0.01 ? ["barba", k] : ["pele", 1]; }, W, 44, 40, (x, y, z) => { const p = forma(x, y, z), k = 1 + cheia * barbaEm("cheia", x, y, z) * ss(0.2, 0.5, -y); return [p[0] * k, p[1] * k, p[2] * k]; });
  // o nariz
  m.tubo([an(0, 0.018, 0.084, 0.007, 0.008, W), an(0, 0, 0.09, 0.009, 0.013, W), an(0, -0.017, 0.093, 0.012, 0.019, W), an(0, -0.028, 0.091, 0.0165, 0.02, W), an(0, -0.036, 0.086, 0.011, 0.012, W)], 10, "pele", {fim: true});
  for (const s of [-1, 1]) {
    m.bola([s * 0.077, -0.006, -0.008], [0.0085, 0.028, 0.0165], "pele", W, 10, 8, (x, y, z) => [x + 0.5 * z * -s, y, z * (1 + 0.25 * y)]);
    if (leve) continue;
    m.bola([s * 0.0285, 0.0075, 0.0765], [0.0122, 0.0058, 0.0075], "olho", W, 12, 8);
    m.bola([s * 0.0288, 0.0077, 0.0822], [0.0054, 0.0053, 0.0026], "iris", W, 10, 6);
    m.bola([s * 0.0288, 0.0132, 0.0788], [0.0142, 0.0022, 0.0062], "palpebra", W, 12, 5, (x, y, z) => [x, y - 0.7 * x * x, z - 0.6 * x * x]);
    m.bola([s * 0.0292, 0.0235, 0.0868], [0.0172, 0.0036, 0.006], "sobrancelha", W, 10, 5, (x, y, z) => [x, y - 0.9 * x * x, z - 0.9 * x * x]);
  }
  if (!leve) m.bola([0, -0.0555, 0.0835], [0.0215, 0.0058, 0.0065], "boca", W, 12, 6, (x, y, z) => [x, y, z - 0.9 * x * x]);
  // o bigode, por cima do lábio
  if (!leve && (barba === "bigode" || barba === "cavanhaque" || barba === "cheia")) m.bola([0, -0.0445, 0.0865], [0.0255, 0.0052, 0.0062], "barba", W, 14, 6, (x, y, z) => [x, y - 0.8 * x * x, z - 1.3 * x * x]);
  if (cabelo !== "careca") cabelos(m, cabelo);
  if (faixa) {
    // em volta da cabeça, por cima do que já está lá (a pele e o cabelo) em cada direção
    const V = 24, raio = Array<number>(V).fill(0.07), volta = (x: number, z: number) => (Math.atan2(z, x) / (2 * Math.PI) + 1) % 1 * V;
    for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]], q = Math.floor(volta(x, z)) % V; if (y > 0.036 && y < 0.082) raio[q] = Math.max(raio[q], Math.hypot(x, z)); }
    const largo = raio.map((_, q) => Math.max(...[V - 1, 0, 1].map(d => raio[(q + d) % V]))), em = (x: number, z: number) => { const q = volta(x, z) - 0.5 + V, i = Math.floor(q); return largo[i % V] + (largo[(i + 1) % V] - largo[i % V]) * (q - i); };
    const f = (y: number) => an(0, y, 0, 1, 1, W), fora = [-0.004, 0.0022, 0.0022, -0.004], ys = [0.05, 0.051, 0.067, 0.068];
    m.tubo(ys.map(f), 36, "faixa", {mexe: (x, y, z) => { const r = em(x, z) + fora[ys.indexOf(y)]; return [x * r, y, z * r]; }});
  }
  return m;
}
