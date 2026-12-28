// A malha dos corpos: anéis ligados uns aos outros, bolas achatadas e fios, presos ao esqueleto. As medidas são em metros, de pé
// no chão (y = 0), de frente para +z, com os braços ao longo do corpo; o lado esquerdo dele é +x.
import {BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute} from "three";

// ---------- o esqueleto ----------
export const OSSOS = ["quadril", "coluna", "peito", "pescoco", "cabeca", "ombroE", "cotoveloE", "punhoE", "ombroD", "cotoveloD", "punhoD", "coxaE", "joelhoE", "peE", "coxaD", "joelhoD", "peD"] as const;
export type Osso = typeof OSSOS[number];
/** onde cada osso começa, de pé, e a quem ele está preso */
export const LUGAR: Record<Osso, [pai: Osso | null, x: number, y: number, z: number]> = {
  quadril: [null, 0, 0.96, 0], coluna: ["quadril", 0, 1.06, 0], peito: ["coluna", 0, 1.24, 0], pescoco: ["peito", 0, 1.5, -0.01], cabeca: ["pescoco", 0, 1.555, 0.005],
  ombroE: ["peito", 0.185, 1.425, -0.005], cotoveloE: ["ombroE", 0.215, 1.135, -0.01], punhoE: ["cotoveloE", 0.222, 0.885, 0],
  ombroD: ["peito", -0.185, 1.425, -0.005], cotoveloD: ["ombroD", -0.215, 1.135, -0.01], punhoD: ["cotoveloD", -0.222, 0.885, 0],
  coxaE: ["quadril", 0.095, 0.92, 0], joelhoE: ["coxaE", 0.1, 0.5, 0.005], peE: ["joelhoE", 0.102, 0.085, -0.012],
  coxaD: ["quadril", -0.095, 0.92, 0], joelhoD: ["coxaD", -0.1, 0.5, 0.005], peD: ["joelhoD", -0.102, 0.085, -0.012]
};
/** da coxa ao joelho, do joelho ao tornozelo e do tornozelo ao chão; a altura do quadril de pé */
export const PERNA = {coxa: 0.42, canela: 0.415, pe: 0.085, quadril: 0.96, encaixe: 0.04};
const iO = (o: Osso) => OSSOS.indexOf(o);

// ---------- a malha: anéis ligados uns aos outros ----------
export type Peso = [Osso, Osso?, number?];
export interface Anel {c: [number, number, number]; rx: number; rz: number; w: Peso; n?: number}
export const ZONAS = ["pele", "calcao", "lista", "meia", "punhoMeia", "chuteira", "sola", "gola", "vivo", "luva", "cabelo", "olho", "iris", "boca", "sobrancelha", "palpebra", "barba", "faixa"] as const;
export type Zona = typeof ZONAS[number];
/** o quanto cada parte do corpo é mais larga (1: a medida do atleta médio) */
export type Largura = Partial<Record<Osso, number>>;
export class Malha {
  /** leve: menos pontos e sem os detalhes que não se veem de longe (o campinho, com 22 em campo) */
  leve: boolean;
  largura: Largura;
  constructor(leve = false, largura: Largura = {}) { this.leve = leve; this.largura = largura; }
  pos: number[] = []; idx: number[] = []; zona: number[] = []; si: number[] = []; sw: number[] = []; uv: number[] = [];
  /** quanto da cor da zona cobre a pele em cada ponto (1: toda): a barba rala, o cabelo que some nos lados */
  tom: number[] = [];
  ponto(x: number, y: number, z: number, zona: Zona, w: Peso, uv: [number, number] = [0, 0], tom = 1) {
    this.pos.push(x, y, z); this.zona.push(ZONAS.indexOf(zona)); this.uv.push(...uv); this.tom.push(tom);
    this.si.push(iO(w[0]), iO(w[1] ?? w[0]), 0, 0); const k = w[1] ? w[2] ?? 0 : 0; this.sw.push(1 - k, k, 0, 0);
    return this.pos.length / 3 - 1;
  }
  /** liga anéis em sequência. eixo: a direção em que eles se sucedem; de/ate: só um pedaço da volta (a frente ou as costas);
   *  mexe: muda cada ponto de lugar */
  tubo(aneis: Anel[], seg: number, zona: Zona, {eixo = "y", ini = false, fim = false, de = 0, ate = Math.PI * 2, uv, mexe}: {eixo?: "y" | "z"; ini?: boolean; fim?: boolean; de?: number; ate?: number; uv?: (x: number, y: number, z: number) => [number, number]; mexe?: (x: number, y: number, z: number) => [number, number, number]} = {}) {
    if (this.leve) seg = Math.max(6, Math.round(seg * 0.5));
    const q = eixo === "y" ? 1 : 2, sobe = aneis[aneis.length - 1].c[q] > aneis[0].c[q], gira = (eixo === "y") === sobe, L: number[][] = [];
    const tri = (a: number, b: number, c: number) => gira ? this.idx.push(a, c, b) : this.idx.push(a, b, c);
    for (const r of aneis) {
      const [a0, a1, ka] = r.w, g0 = this.largura[a0] ?? 1, g = g0 + ((a1 ? this.largura[a1] ?? 1 : g0) - g0) * (ka ?? 0), l: number[] = [], e = 2 / (r.n ?? 2), pot = (v: number) => Math.sign(v) * Math.abs(v) ** e;
      for (let j = 0; j <= seg; j++) {
        const a = de + (ate - de) * j / seg, u = r.rx * g * pot(Math.cos(a)), v = r.rz * g * pot(Math.sin(a)), p0: [number, number, number] = eixo === "y" ? [r.c[0] + u, r.c[1], r.c[2] + v] : [r.c[0] + u, r.c[1] + v, r.c[2]], p = mexe ? mexe(...p0) : p0;
        l.push(this.ponto(...p, zona, r.w, uv?.(...p)));
      }
      L.push(l);
    }
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < seg; j++) { tri(L[i][j], L[i][j + 1], L[i + 1][j]); tri(L[i][j + 1], L[i + 1][j + 1], L[i + 1][j]); }
    const tampa = (r: Anel, l: number[], vira: boolean) => { const m = this.ponto(...r.c, zona, r.w, uv?.(...r.c)); for (let j = 0; j < seg; j++) if (vira) tri(m, l[j + 1], l[j]); else tri(m, l[j], l[j + 1]); };
    if (ini) tampa(aneis[0], L[0], true);
    if (fim) tampa(aneis[aneis.length - 1], L[L.length - 1], false);
  }
  /** uma rede de pontos: filas de baixo para cima, cada uma em volta do corpo (do lado esquerdo dele para a frente) */
  rede(filas: {w: Peso; p: [number, number, number][]}[], zona: Zona, uv?: (p: [number, number, number]) => [number, number]) {
    const L = filas.map(({w, p}) => p.map(q => this.ponto(...q, zona, w, uv?.(q))));
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j + 1 < L[i].length; j++) this.idx.push(L[i][j], L[i + 1][j], L[i][j + 1], L[i][j + 1], L[i + 1][j], L[i + 1][j + 1]);
  }
  /** uma bola achatada, com a forma mexida por f */
  bola(c: [number, number, number], r: [number, number, number], zona: Zona | ((x: number, y: number, z: number) => readonly [Zona, number]), w: Peso, sx = 12, sy = 8, f?: (x: number, y: number, z: number) => [number, number, number]) {
    const L: number[][] = [];
    if (this.leve) { sx = Math.max(6, Math.round(sx * 0.45)); sy = Math.max(4, Math.round(sy * 0.45)); }
    for (let i = 0; i <= sy; i++) {
      const l: number[] = [], b = Math.PI * i / sy - Math.PI / 2;
      for (let j = 0; j <= sx; j++) {
        const a = Math.PI * 2 * j / sx, u: [number, number, number] = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)], p = f ? f(...u) : u;
        const [zo, tom] = typeof zona === "string" ? [zona, 1] : zona(...u); l.push(this.ponto(c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2], zo, w, undefined, tom));
      }
      L.push(l);
    }
    for (let i = 0; i < sy; i++) for (let j = 0; j < sx; j++) this.idx.push(L[i][j], L[i + 1][j], L[i][j + 1], L[i][j + 1], L[i + 1][j], L[i + 1][j + 1]);
  }
  /** um fio grosso que passa pelos pontos p (uma trança, um dread), com a grossura r em cada um; fecha na ponta */
  fio(p: [number, number, number][], r: number[], zona: Zona, w: Peso, seg = 6) {
    const L: number[][] = [], n = p.length, cruz = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], um = (v: number[]) => { const d = Math.hypot(...v) || 1; return v.map(x => x / d); };
    let lado = [1, 0, 0];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], t = um([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); let u = cruz(t, lado); if (Math.hypot(...u) < 0.2) u = cruz(t, [0, 0, 1]); u = um(u); lado = um(cruz(u, t));
      const l: number[] = []; for (let j = 0; j <= seg; j++) { const g = Math.PI * 2 * j / seg, c = Math.cos(g) * r[i], s = Math.sin(g) * r[i]; l.push(this.ponto(p[i][0] + u[0] * c + lado[0] * s, p[i][1] + u[1] * c + lado[1] * s, p[i][2] + u[2] * c + lado[2] * s, zona, w)); }
      L.push(l);
    }
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) this.idx.push(L[i][j], L[i + 1][j], L[i][j + 1], L[i][j + 1], L[i + 1][j], L[i + 1][j + 1]);
    const m = this.ponto(...p[n - 1], zona, w); for (let j = 0; j < seg; j++) this.idx.push(m, L[n - 1][j + 1], L[n - 1][j]);
  }
  /** a geometria, com a luz lisa também onde a malha se fecha (pontos no mesmo lugar e da mesma zona) */
  geometria() {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals();
    const n = g.getAttribute("normal"), soma = new Map<number, number[]>(), k = (v: number) => Math.round(v * 5e3) + 15000, ch = (i: number) => ((k(this.pos[i * 3]) * 30000 + k(this.pos[i * 3 + 1])) * 30000 + k(this.pos[i * 3 + 2])) * 32 + this.zona[i];
    for (let i = 0; i < n.count; i++) { const s = soma.get(ch(i)) ?? [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); soma.set(ch(i), s); }
    for (let i = 0; i < n.count; i++) { const s = soma.get(ch(i))!, d = Math.hypot(s[0], s[1], s[2]) || 1; n.setXYZ(i, s[0] / d, s[1] / d, s[2] / d); }
    g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2)); g.setAttribute("skinIndex", new Uint16BufferAttribute(this.si, 4)); g.setAttribute("skinWeight", new Float32BufferAttribute(this.sw, 4));
    return g;
  }
}
export const an = (x: number, y: number, z: number, rx: number, rz: number, w: Peso, n?: number): Anel => ({c: [x, y, z], rx, rz, w, n});
