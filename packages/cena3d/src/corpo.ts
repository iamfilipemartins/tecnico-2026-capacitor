// O corpo dos jogadores: uma malha contínua com esqueleto (os joelhos, os cotovelos e a cintura dobram sem emenda), nas
// proporções de um atleta de 1,82 m. As medidas são em metros, de pé no chão (y = 0), de frente para +z, com os braços ao
// longo do corpo; o lado esquerdo dele é +x. A forma é uma só para todos; as cores, o cabelo e a altura mudam.
import {Bone, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, type DataTexture} from "three";

// ---------- o esqueleto ----------
const OSSOS = ["quadril", "coluna", "peito", "pescoco", "cabeca", "ombroE", "cotoveloE", "punhoE", "ombroD", "cotoveloD", "punhoD", "coxaE", "joelhoE", "peE", "coxaD", "joelhoD", "peD"] as const;
export type Osso = typeof OSSOS[number];
const LUGAR: Record<Osso, [pai: Osso | null, x: number, y: number, z: number]> = {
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
type Peso = [Osso, Osso?, number?];
interface Anel {c: [number, number, number]; rx: number; rz: number; w: Peso; n?: number}
const ZONAS = ["pele", "calcao", "meia", "punhoMeia", "chuteira", "sola", "gola", "luva", "cabelo", "olho", "iris", "boca", "sobrancelha", "palpebra", "barba"] as const;
type Zona = typeof ZONAS[number];
class Malha {
  /** leve: menos pontos e sem os detalhes que não se veem de longe (o campinho, com 22 em campo) */
  leve: boolean;
  constructor(leve = false) { this.leve = leve; }
  pos: number[] = []; idx: number[] = []; zona: number[] = []; si: number[] = []; sw: number[] = []; uv: number[] = [];
  ponto(x: number, y: number, z: number, zona: Zona, w: Peso, uv: [number, number] = [0, 0]) {
    this.pos.push(x, y, z); this.zona.push(ZONAS.indexOf(zona)); this.uv.push(...uv);
    this.si.push(iO(w[0]), iO(w[1] ?? w[0]), 0, 0); const k = w[1] ? w[2] ?? 0 : 0; this.sw.push(1 - k, k, 0, 0);
    return this.pos.length / 3 - 1;
  }
  /** liga anéis em sequência. eixo: a direção em que eles se sucedem; de/ate: só um pedaço da volta (a frente ou as costas) */
  tubo(aneis: Anel[], seg: number, zona: Zona, {eixo = "y", ini = false, fim = false, de = 0, ate = Math.PI * 2, uv}: {eixo?: "y" | "z"; ini?: boolean; fim?: boolean; de?: number; ate?: number; uv?: (x: number, y: number, z: number) => [number, number]} = {}) {
    if (this.leve) seg = Math.max(6, Math.round(seg * 0.5));
    const q = eixo === "y" ? 1 : 2, sobe = aneis[aneis.length - 1].c[q] > aneis[0].c[q], gira = (eixo === "y") === sobe, L: number[][] = [];
    const tri = (a: number, b: number, c: number) => gira ? this.idx.push(a, c, b) : this.idx.push(a, b, c);
    for (const r of aneis) {
      const l: number[] = [], e = 2 / (r.n ?? 2), pot = (v: number) => Math.sign(v) * Math.abs(v) ** e;
      for (let j = 0; j <= seg; j++) {
        const a = de + (ate - de) * j / seg, u = r.rx * pot(Math.cos(a)), v = r.rz * pot(Math.sin(a)), p: [number, number, number] = eixo === "y" ? [r.c[0] + u, r.c[1], r.c[2] + v] : [r.c[0] + u, r.c[1] + v, r.c[2]];
        l.push(this.ponto(...p, zona, r.w, uv?.(...p)));
      }
      L.push(l);
    }
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < seg; j++) { tri(L[i][j], L[i][j + 1], L[i + 1][j]); tri(L[i][j + 1], L[i + 1][j + 1], L[i + 1][j]); }
    const tampa = (r: Anel, l: number[], vira: boolean) => { const m = this.ponto(...r.c, zona, r.w, uv?.(...r.c)); for (let j = 0; j < seg; j++) if (vira) tri(m, l[j + 1], l[j]); else tri(m, l[j], l[j + 1]); };
    if (ini) tampa(aneis[0], L[0], true);
    if (fim) tampa(aneis[aneis.length - 1], L[L.length - 1], false);
  }
  /** uma bola achatada, com a forma mexida por f */
  bola(c: [number, number, number], r: [number, number, number], zona: Zona | ((x: number, y: number, z: number) => Zona), w: Peso, sx = 12, sy = 8, f?: (x: number, y: number, z: number) => [number, number, number]) {
    const L: number[][] = [];
    if (this.leve) { sx = Math.max(6, Math.round(sx * 0.45)); sy = Math.max(4, Math.round(sy * 0.45)); }
    for (let i = 0; i <= sy; i++) {
      const l: number[] = [], b = Math.PI * i / sy - Math.PI / 2;
      for (let j = 0; j <= sx; j++) {
        const a = Math.PI * 2 * j / sx, u: [number, number, number] = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)], p = f ? f(...u) : u;
        l.push(this.ponto(c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2], typeof zona === "string" ? zona : zona(...u), w));
      }
      L.push(l);
    }
    for (let i = 0; i < sy; i++) for (let j = 0; j < sx; j++) this.idx.push(L[i][j], L[i + 1][j], L[i][j + 1], L[i][j + 1], L[i + 1][j], L[i + 1][j + 1]);
  }
  /** a geometria, com a luz lisa também onde a malha se fecha (pontos no mesmo lugar e da mesma zona) */
  geometria() {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals();
    const n = g.getAttribute("normal"), soma = new Map<string, number[]>(), ch = (i: number) => `${this.zona[i]}|${Math.round(this.pos[i * 3] * 5e3)}|${Math.round(this.pos[i * 3 + 1] * 5e3)}|${Math.round(this.pos[i * 3 + 2] * 5e3)}`;
    for (let i = 0; i < n.count; i++) { const s = soma.get(ch(i)) ?? [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); soma.set(ch(i), s); }
    for (let i = 0; i < n.count; i++) { const s = soma.get(ch(i))!, d = Math.hypot(s[0], s[1], s[2]) || 1; n.setXYZ(i, s[0] / d, s[1] / d, s[2] / d); }
    g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2)); g.setAttribute("skinIndex", new Uint16BufferAttribute(this.si, 4)); g.setAttribute("skinWeight", new Float32BufferAttribute(this.sw, 4));
    return g;
  }
}
const an = (x: number, y: number, z: number, rx: number, rz: number, w: Peso, n?: number): Anel => ({c: [x, y, z], rx, rz, w, n});

// a camisa: a frente, as costas (cada uma com a sua metade da textura) e as mangas. A textura (camisa.ts): a frente em u de
// 0 a FAIXA, as costas até 2×FAIXA e as mangas no resto; v de cima (0) para baixo (1)
export const FAIXA = 0.40625;
const TOPO = 1.5, BARRA = 0.875, MEIA = 0.205;
function malhaCamisa(leve: boolean) {
  const m = new Malha(leve), v = (y: number) => Math.max(0.01, Math.min(0.99, (TOPO - y) / (TOPO - BARRA))), h = (x: number) => Math.max(0.01, Math.min(0.99, 0.5 + x / (2 * MEIA)));
  const T = [
    an(0, 0.875, 0, 0.203, 0.143, ["quadril"], 2.3), an(0, 0.9, 0, 0.198, 0.14, ["quadril"], 2.3), an(0, 0.96, 0, 0.183, 0.13, ["quadril", "coluna", 0.3], 2.3), an(0, 1.03, 0.003, 0.169, 0.119, ["quadril", "coluna", 0.7], 2.3),
    an(0, 1.1, 0.006, 0.16, 0.112, ["coluna"], 2.3), an(0, 1.17, 0.006, 0.165, 0.115, ["coluna", "peito", 0.4], 2.3), an(0, 1.24, 0.006, 0.174, 0.121, ["coluna", "peito", 0.8], 2.35), an(0, 1.31, 0.006, 0.183, 0.126, ["peito"], 2.4),
    an(0, 1.37, 0.002, 0.189, 0.122, ["peito"], 2.4), an(0, 1.405, -0.003, 0.187, 0.115, ["peito"], 2.35), an(0, 1.435, -0.006, 0.176, 0.105, ["peito"], 2.25), an(0, 1.46, -0.009, 0.152, 0.094, ["peito"], 2.15), an(0, 1.48, -0.011, 0.122, 0.084, ["peito"], 2.05), an(0, 1.497, -0.012, 0.092, 0.074, ["peito"]), an(0, 1.51, -0.012, 0.066, 0.063, ["peito"])
  ];
  m.tubo(T, 26, "pele", {de: 0, ate: Math.PI, uv: (x, y) => [h(x) * FAIXA, v(y)]});
  m.tubo(T, 26, "pele", {de: Math.PI, ate: Math.PI * 2, uv: (x, y) => [FAIXA + h(-x) * FAIXA, v(y)]});
  for (const [s, o] of [[1, "ombroE"], [-1, "ombroD"]] as const) {
    const M = [an(s * 0.158, 1.459, -0.007, 0.012, 0.018, ["peito", o, 0.5]), an(s * 0.163, 1.456, -0.007, 0.027, 0.036, ["peito", o, 0.55]), an(s * 0.17, 1.446, -0.007, 0.043, 0.053, ["peito", o, 0.65]), an(s * 0.177, 1.428, -0.007, 0.055, 0.065, ["peito", o, 0.78]), an(s * 0.184, 1.4, -0.007, 0.063, 0.071, ["peito", o, 0.9]), an(s * 0.191, 1.36, -0.007, 0.065, 0.071, [o]), an(s * 0.197, 1.32, -0.007, 0.065, 0.07, [o]),
      an(s * 0.203, 1.27, -0.008, 0.067, 0.071, [o]), an(s * 0.208, 1.21, -0.009, 0.07, 0.074, [o]), an(s * 0.208, 1.205, -0.009, 0.062, 0.066, [o])];
    m.tubo(M, 22, "pele", {ini: true, uv: (x, y, z) => [2 * FAIXA + (1 - 2 * FAIXA) * Math.max(0.04, Math.min(0.96, 0.5 + z / 0.16)), v(1.5 - (1.47 - y) * 2)]});
  }
  return m;
}
// o resto do corpo: o pescoço, a gola, os braços, as mãos (ou as luvas), o calção, as pernas, as meias e as chuteiras
function malhaCorpo(luvas: boolean, leve: boolean) {
  const m = new Malha(leve);
  m.tubo([an(0, 1.46, -0.014, 0.074, 0.064, ["peito"]), an(0, 1.5, -0.014, 0.058, 0.056, ["peito", "pescoco", 0.5]), an(0, 1.54, -0.008, 0.0505, 0.053, ["pescoco"]), an(0, 1.6, -0.004, 0.0495, 0.055, ["pescoco", "cabeca", 0.7])], 14, "pele");
  m.tubo([an(0, 1.503, -0.01, 0.078, 0.07, ["peito"]), an(0, 1.52, -0.011, 0.07, 0.066, ["peito"]), an(0, 1.525, -0.011, 0.063, 0.06, ["peito"]), an(0, 1.508, -0.01, 0.06, 0.056, ["peito"])], 18, "gola");
  // o calção: a cintura e as duas pernas dele, largas, com a barra solta na metade da coxa
  m.tubo([an(0, 0.8, -0.002, 0.03, 0.06, ["quadril"]), an(0, 0.825, -0.003, 0.12, 0.108, ["quadril"], 2.3), an(0, 0.87, -0.005, 0.166, 0.118, ["quadril"], 2.3), an(0, 0.93, -0.004, 0.164, 0.114, ["quadril"], 2.3), an(0, 1, 0, 0.158, 0.11, ["quadril", "coluna", 0.4], 2.3)], 24, "calcao");
  for (const [s, E] of [[1, "E"], [-1, "D"]] as const) {
    const cx = `coxa${E}` as Osso, jo = `joelho${E}` as Osso, pe = `pe${E}` as Osso, om = `ombro${E}` as Osso, co = `cotovelo${E}` as Osso, pu = `punho${E}` as Osso, z: Zona = luvas ? "luva" : "pele";
    m.tubo([an(s * 0.082, 0.93, -0.004, 0.08, 0.106, ["quadril", cx, 0.35]), an(s * 0.09, 0.86, -0.006, 0.09, 0.114, ["quadril", cx, 0.7]), an(s * 0.097, 0.78, -0.002, 0.098, 0.112, [cx]), an(s * 0.102, 0.69, 0.002, 0.096, 0.108, [cx]), an(s * 0.105, 0.605, 0.005, 0.098, 0.111, [cx]), an(s * 0.105, 0.6, 0.005, 0.094, 0.102, [cx]), an(s * 0.103, 0.65, 0.004, 0.085, 0.095, [cx])], 16, "calcao");
    // a coxa, o joelho e a panturrilha (a barriga da perna para trás)
    m.tubo([an(s * 0.097, 0.82, 0, 0.082, 0.09, [cx]), an(s * 0.099, 0.7, 0.006, 0.077, 0.084, [cx]), an(s * 0.1, 0.61, 0.008, 0.067, 0.073, [cx]), an(s * 0.1, 0.56, 0.009, 0.059, 0.064, [cx, jo, 0.15]), an(s * 0.1, 0.525, 0.012, 0.056, 0.06, [cx, jo, 0.35]), an(s * 0.1, 0.495, 0.013, 0.055, 0.059, [cx, jo, 0.6]), an(s * 0.1, 0.465, 0.007, 0.052, 0.055, [cx, jo, 0.85]), an(s * 0.1, 0.42, -0.004, 0.052, 0.056, [jo])], 16, "pele");
    m.tubo([an(s * 0.1, 0.438, -0.001, 0.0535, 0.0565, [jo]), an(s * 0.1, 0.44, -0.001, 0.059, 0.062, [jo]), an(s * 0.1, 0.41, -0.006, 0.06, 0.064, [jo])], 16, "punhoMeia");
    m.tubo([an(s * 0.1, 0.41, -0.006, 0.0585, 0.063, [jo]), an(s * 0.101, 0.35, -0.018, 0.061, 0.068, [jo]), an(s * 0.102, 0.29, -0.019, 0.056, 0.062, [jo]), an(s * 0.102, 0.22, -0.014, 0.045, 0.049, [jo]), an(s * 0.102, 0.15, -0.012, 0.037, 0.042, [jo]), an(s * 0.102, 0.105, -0.012, 0.037, 0.043, [jo, pe, 0.4]), an(s * 0.102, 0.07, -0.01, 0.037, 0.045, [pe])], 16, "meia");
    // a chuteira: do calcanhar ao bico, e a sola
    const f = (zz: number, y: number, rx: number, ry: number) => an(s * (0.104 + Math.max(0, zz) * 0.1), y, zz, rx, ry, [pe], 2.3);
    m.tubo([f(-0.082, 0.05, 0.012, 0.018), f(-0.072, 0.053, 0.03, 0.038), f(-0.045, 0.056, 0.038, 0.044), f(-0.005, 0.056, 0.04, 0.045), f(0.04, 0.05, 0.041, 0.038), f(0.085, 0.041, 0.045, 0.029), f(0.13, 0.036, 0.046, 0.024), f(0.165, 0.034, 0.037, 0.02), f(0.185, 0.032, 0.018, 0.012)], 14, "chuteira", {eixo: "z", ini: true, fim: true});
    m.tubo([f(-0.08, 0.016, 0.02, 0.009), f(-0.04, 0.014, 0.037, 0.012), f(0.03, 0.014, 0.036, 0.01), f(0.1, 0.014, 0.046, 0.011), f(0.16, 0.016, 0.037, 0.01), f(0.183, 0.022, 0.016, 0.006)], 12, "sola", {eixo: "z", ini: true, fim: true});
    // o braço: o bíceps, o cotovelo, o antebraço e o punho
    m.tubo([an(s * 0.193, 1.4, -0.006, 0.046, 0.052, [om]), an(s * 0.202, 1.29, -0.006, 0.045, 0.051, [om]), an(s * 0.208, 1.22, -0.006, 0.042, 0.047, [om]), an(s * 0.213, 1.165, -0.009, 0.037, 0.04, [om, co, 0.2]), an(s * 0.215, 1.135, -0.011, 0.036, 0.038, [om, co, 0.5]), an(s * 0.217, 1.1, -0.009, 0.038, 0.04, [om, co, 0.85]),
      an(s * 0.219, 1.05, -0.006, 0.039, 0.042, [co]), an(s * 0.221, 0.98, -0.003, 0.033, 0.036, [co]), an(s * 0.222, 0.915, 0, 0.025, 0.028, [co, pu, 0.2]), an(s * 0.222, 0.88, 0.001, 0.022, 0.028, [co, pu, 0.7])], 14, "pele");
    // a mão: a palma, o polegar e os quatro dedos, um pouco fechados
    const g = luvas ? 1.35 : 1, X = s * 0.222;
    if (luvas) m.tubo([an(X, 0.93, 0, 0.033, 0.036, [co, pu, 0.3]), an(X, 0.88, 0.001, 0.034, 0.038, [pu])], 12, "luva");
    m.tubo([an(X, 0.89, 0.001, 0.02 * g, 0.026 * g, [pu]), an(X, 0.86, 0.004, 0.0185 * g, 0.036 * g, [pu], 2.4), an(X, 0.825, 0.006, 0.0175 * g, 0.043 * g, [pu], 2.6), an(X - s * 0.002, 0.795, 0.006, 0.0155 * g, 0.041 * g, [pu], 2.6)], 12, z, {fim: true});
    // de longe, os dedos juntos
    if (leve) { m.tubo([an(X - s * 0.002, 0.8, 0.006, 0.0145 * g, 0.04 * g, [pu], 2.6), an(X - s * 0.012, 0.745, 0.006, 0.011 * g, 0.034 * g, [pu], 2.4), an(X - s * 0.02, 0.718, 0.006, 0.007 * g, 0.02 * g, [pu])], 12, z, {fim: true}); continue; }
    for (let d = 0; d < 4; d++) { const zd = 0.006 + (d - 1.5) * 0.0205 * g, c = [0.07, 0.08, 0.076, 0.06][3 - d] * (luvas ? 1.1 : 1), r = 0.0098 * g; m.tubo([an(X - s * 0.002, 0.805, zd, r, r, [pu]), an(X - s * 0.005, 0.795 - c * 0.5, zd, r, r, [pu]), an(X - s * 0.017, 0.795 - c * 0.85, zd, r * 0.92, r * 0.92, [pu]), an(X - s * 0.024, 0.795 - c, zd, r * 0.55, r * 0.55, [pu])], 7, z, {fim: true}); }
    m.tubo([an(X - s * 0.004, 0.865, 0.026 * g, 0.011 * g, 0.013 * g, [pu]), an(X - s * 0.009, 0.835, 0.045 * g, 0.0115 * g, 0.0125 * g, [pu]), an(X - s * 0.014, 0.805, 0.053 * g, 0.0105 * g, 0.0105 * g, [pu]), an(X - s * 0.017, 0.785, 0.054 * g, 0.006 * g, 0.006 * g, [pu])], 8, z, {fim: true});
  }
  return m;
}
export type Cabelo = "curto" | "raspado" | "topete" | "crespo" | "careca" | "comprido";
// a cabeça, presa ao osso dela (não dobra): o crânio, o queixo, o nariz, as orelhas, os olhos, a boca e o cabelo. Em volta
// do centro do crânio
function malhaCabeca(cabelo: Cabelo, barba: boolean, leve: boolean) {
  const m = new Malha(leve), w: Peso = ["cabeca"], g = (v: number, c: number, l: number) => Math.exp(-(((v - c) / l) ** 2));
  const forma = (x: number, y: number, z: number): [number, number, number] => {
    // o rosto afina para o queixo e fica mais plano na frente; a nuca é mais alta que o queixo
    const baixo = Math.max(0, -y), frente = Math.max(0, z), cheio = y > 0 ? Math.min(1.45, (1 - Math.min(0.9999, y) ** 2.7) ** (1 / 2.7) / Math.sqrt(1 - Math.min(0.9999, y) ** 2)) : 1, lado = (1 - 0.17 * baixo ** 1.5) * (1 + 0.16 * g(y, -0.72, 0.28)) * cheio - 0.05 * g(y, 0.15, 0.25) * frente;
    let Z = z * cheio * (1 - 0.07 * frente * g(y, 0, 0.9)) + (z < 0 ? 0.32 * baixo ** 1.5 * -z : 0), Y = y * (y < 0 ? 1.1 - 0.24 * Math.max(0, -z) : 0.94);
    if (z > 0) Z += -0.075 * g(y, 0.06, 0.12) * g(Math.abs(x), 0.36, 0.17) + 0.05 * g(y, 0.25, 0.12) * g(x, 0, 0.5) + 0.06 * g(y, -0.82, 0.18) * g(x, 0, 0.3) + 0.035 * g(y, -0.2, 0.2) * g(Math.abs(x), 0.5, 0.18);
    if (y < -0.9 && z < 0) Y += 0.06;
    return [x * lado, Y, Z];
  };
  const R: [number, number, number] = [0.076, 0.112, 0.097];
  m.bola([0, 0, 0], R, (x, y, z) => barba && z > -0.05 && y < -0.3 + 0.16 * Math.abs(x) && !(y > -0.62 && Math.abs(x) < 0.3) ? "barba" : "pele", w, 32, 28, forma);
  // o nariz
  m.tubo([an(0, 0.018, 0.084, 0.007, 0.008, w), an(0, 0, 0.09, 0.009, 0.013, w), an(0, -0.017, 0.093, 0.012, 0.019, w), an(0, -0.028, 0.091, 0.0165, 0.02, w), an(0, -0.036, 0.086, 0.011, 0.012, w)], 10, "pele", {fim: true});
  for (const s of [-1, 1]) {
    m.bola([s * 0.077, -0.006, -0.008], [0.0085, 0.028, 0.0165], "pele", w, 10, 8, (x, y, z) => [x + 0.5 * z * -s, y, z * (1 + 0.25 * y)]);
    if (leve) continue;
    m.bola([s * 0.0285, 0.0075, 0.0765], [0.0122, 0.0058, 0.0075], "olho", w, 12, 8);
    m.bola([s * 0.0288, 0.0077, 0.0822], [0.0054, 0.0053, 0.0026], "iris", w, 10, 6);
    m.bola([s * 0.0288, 0.0132, 0.0788], [0.0142, 0.0022, 0.0062], "palpebra", w, 12, 5, (x, y, z) => [x, y - 0.7 * x * x, z - 0.6 * x * x]);
    m.bola([s * 0.0292, 0.0235, 0.0868], [0.0172, 0.0036, 0.006], "sobrancelha", w, 10, 5, (x, y, z) => [x, y - 0.9 * x * x, z - 0.9 * x * x]);
  }
  if (!leve) m.bola([0, -0.0555, 0.0835], [0.0215, 0.0058, 0.0065], "boca", w, 12, 6, (x, y, z) => [x, y, z - 0.9 * x * x]);
  // o cabelo: uma casca por cima do crânio, da testa à nuca, que acompanha as orelhas
  if (cabelo !== "careca") {
    const vol = {curto: 0.07, raspado: 0.02, topete: 0.08, crespo: 0.24, comprido: 0.1}[cabelo];
    m.bola([0, 0, 0], R, "cabelo", w, 48, 22, (ux, uy, uz) => {
      // até onde o cabelo desce em cada direção: a testa, as costeletas e a nuca
      const a = Math.atan2(Math.abs(ux), uz), linha = a < 0.75 ? 0.6 - 0.06 * a : a < 1.25 ? 0.555 - (a - 0.75) * 0.9 : a < 1.75 ? 0.105 + (a - 1.25) * 0.4 : Math.max(cabelo === "comprido" ? -0.72 : -0.55, 0.3 - (a - 1.75) * 1.1);
      // as voltas da bola vão da linha do cabelo ao alto da cabeça, para a borda sair lisa
      const h = (Math.asin(Math.max(-1, Math.min(1, uy))) + Math.PI / 2) / Math.PI, lat = Math.asin(Math.max(-0.98, linha)), b = lat + (Math.PI / 2 - lat) * h, r0 = Math.hypot(ux, uz) || 1, x = Math.cos(b) * ux / r0, y = Math.sin(b), z = Math.cos(b) * uz / r0;
      const k = Math.min(1, h / 0.3), p = forma(x, y, z), top = Math.max(0, y);
      const onda = cabelo === "crespo" ? 0.018 * Math.sin(x * 23) * Math.sin(y * 21) * Math.sin(z * 22) : 0.008 * Math.sin(a * 17 + y * 5), e = 0.985 + (vol + onda + 0.03) * Math.sqrt(k);
      const mais = cabelo === "topete" ? 0.12 * top ** 2 * (0.4 + 0.9 * Math.max(0, z + 0.3)) * k : cabelo === "crespo" ? 0.05 * top * k : 0;
      return [p[0] * e, p[1] * e + mais, p[2] * e];
    });
    if (cabelo === "comprido") m.bola([0, -0.035, -0.112], [0.026, 0.04, 0.03], "cabelo", w, 10, 8);
  }
  return m;
}

// ---------- as cores e o jogador ----------
const PELES = ["#f0c5a2", "#e0ac82", "#c98e62", "#a86f47", "#7f4f31", "#5c3825"], CABELOS = ["#16110e", "#221813", "#3b2617", "#5e3d22", "#a47a43"], CHUTEIRAS = ["#15161a", "#f4f4f4", "#e8482c", "#2fb7e8", "#d8f23a"];
export interface Aparencia {pele: string; cabelo: Cabelo; corCabelo: string; barba: boolean; chuteira: string; altura: number}
/** a aparência de um jogador: sorteada pelo número dele (sempre a mesma), sem relação com ninguém de verdade */
export function aparenciaDe(n: number): Aparencia {
  let s = Math.imul(n + 77, 2654435761) >>> 0;
  const r = () => { s = (Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9) >>> 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, de = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const p = Math.floor(r() * PELES.length);
  return {pele: PELES[p], cabelo: p > 2 ? de(["curto", "raspado", "crespo", "topete", "careca", "raspado"] as const) : de(["curto", "topete", "raspado", "comprido", "curto", "topete"] as const), corCabelo: p > 2 ? CABELOS[Math.floor(r() * 2)] : de(CABELOS), barba: r() < 0.35, chuteira: de(CHUTEIRAS), altura: 0.97 + r() * 0.07};
}
export interface Uniforme {textura: DataTexture; calcao: string; meia: string; gola: string; luva?: string}

const guardadas = new Map<string, {g: BufferGeometry; zona: number[]}>();
function malha(ch: string, faz: () => Malha) { let v = guardadas.get(ch); if (!v) { const m = faz(); v = {g: m.geometria(), zona: m.zona}; guardadas.set(ch, v); } return v; }
const corpoDe = (luva: boolean, leve: boolean) => malha(`corpo${luva}${leve}`, () => malhaCorpo(luva, leve)), camisaDe = (leve: boolean) => malha(`camisa${leve}`, () => malhaCamisa(leve));
const cabecaDe = (c: Cabelo, barba: boolean, leve: boolean) => malha(`cabeca${c}${barba}${leve}`, () => malhaCabeca(c, barba, leve));
/** todas as formas de corpo e de cabeça, uma função para cada: feitas aos poucos antes da primeira cena, ela abre na hora */
export const formas = (leve = false): (() => void)[] => [() => camisaDe(leve), () => corpoDe(false, leve), () => corpoDe(true, leve), ...(["curto", "raspado", "topete", "crespo", "careca", "comprido"] as const).flatMap(c => [false, true].map(b => () => cabecaDe(c, b, leve)))].map(f => () => { f(); });
// a mesma forma (compartilhada) com as cores de cada um
function pintada({g, zona}: {g: BufferGeometry; zona: number[]}, cores: Record<Zona, string>) {
  const n = new BufferGeometry(), c = ZONAS.map(z => new Color(cores[z])), v = new Float32Array(zona.length * 3);
  zona.forEach((z, i) => { v[i * 3] = c[z].r; v[i * 3 + 1] = c[z].g; v[i * 3 + 2] = c[z].b; });
  for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight"]) n.setAttribute(k, g.getAttribute(k));
  n.setAttribute("color", new Float32BufferAttribute(v, 3)); n.setIndex(g.getIndex());
  return n;
}
export interface Jogador {raiz: Group; ossos: Record<Osso, Bone>; livrar(): void}
/** um jogador de pé na origem, em metros (leve: para ser visto de longe). O grupo raiz se põe no campo; os ossos fazem os movimentos (movimento.ts) */
export function criarJogador(ap: Aparencia, un: Uniforme, leve = false): Jogador {
  const raiz = new Group(), ossos = {} as Record<Osso, Bone>, lista = OSSOS.map(o => { const b = new Bone(); b.name = o; ossos[o] = b; return b; });
  for (const o of OSSOS) { const [pai, x, y, z] = LUGAR[o], p = pai ? LUGAR[pai] : null; ossos[o].position.set(x - (p?.[1] ?? 0), y - (p?.[2] ?? 0), z - (p?.[3] ?? 0)); (pai ? ossos[pai] : raiz).add(ossos[o]); }
  raiz.updateMatrixWorld(true);
  const pele = new Color(ap.pele), mistura = (cor: string, k: number) => "#" + pele.clone().lerp(new Color(cor), k).getHexString();
  const cores: Record<Zona, string> = {pele: ap.pele, calcao: un.calcao, meia: un.meia, punhoMeia: un.calcao, chuteira: ap.chuteira, sola: "#23252a", gola: un.gola, luva: un.luva ?? "#f4f4f4", olho: "#ddd6cd", palpebra: mistura("#1a0f0a", 0.6), iris: "#1d130d", boca: mistura("#8c2f2c", 0.42), sobrancelha: mistura(ap.corCabelo, 0.8), barba: mistura(ap.corCabelo, 0.6),
    cabelo: ap.cabelo === "raspado" ? mistura(ap.corCabelo, 0.75) : ap.corCabelo};
  const corpo = pintada(corpoDe(!!un.luva, leve), cores), cab = pintada(cabecaDe(ap.cabelo, ap.barba, leve), cores), cam = camisaDe(leve).g;
  const mCorpo = new MeshStandardMaterial({vertexColors: true, roughness: 0.72, side: DoubleSide}), mCam = new MeshStandardMaterial({map: un.textura, roughness: 0.85, side: DoubleSide});
  const esq = new Skeleton(lista);
  for (const [g, m] of [[corpo, mCorpo], [cam, mCam]] as const) { const s = new SkinnedMesh(g, m); s.bind(esq); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; raiz.add(s); }
  const c = new Mesh(cab, mCorpo); c.castShadow = true; c.position.set(0, 0.115, 0.012); ossos.cabeca.add(c);
  raiz.scale.setScalar(ap.altura);
  return {raiz, ossos, livrar() { corpo.dispose(); cab.dispose(); mCorpo.dispose(); mCam.dispose(); esq.dispose(); }};
}
