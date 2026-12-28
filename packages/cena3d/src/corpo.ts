// O corpo dos jogadores: uma malha contínua com esqueleto (os joelhos, os cotovelos e a cintura dobram sem emenda), nas
// proporções de um atleta de 1,82 m. A forma do corpo muda com o porte, e a da cabeça (cabeca.ts), com o cabelo e a barba; as
// cores e a altura são de cada um (aparencia.ts).
import {Bone, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, type DataTexture} from "three";
import type {Aparencia, Porte} from "./aparencia.ts";
import {malhaCabeca} from "./cabeca.ts";
import {an, LUGAR, Malha, OSSOS, ZONAS, type Largura, type Osso, type Zona} from "./malha.ts";

export {PERNA} from "./malha.ts";
// a camisa: a frente, as costas (cada uma com a sua metade da textura) e as mangas. A textura (camisa.ts): a frente em u de
// 0 a FAIXA, as costas até 2×FAIXA e as mangas no resto; v de cima (0) para baixo (1)
export const FAIXA = 0.40625;
export const TOPO = 1.5, BARRA = 0.875, MEIA = 0.205;
/** a ponta da gola em V (m, a partir do chão) e a metade da largura dela em cima: a pintura da camisa abre ali */
export const DECOTE = {y: 1.462, meia: 0.058} as const;
/** o quanto cada porte alarga ou estreita cada parte do corpo */
const LARGURA: Record<Porte, Largura> = {medio: {}, magro: {pescoco: 0.93, peito: 0.95, coluna: 0.93, quadril: 0.95, ombroE: 0.9, ombroD: 0.9, cotoveloE: 0.92, cotoveloD: 0.92, coxaE: 0.93, coxaD: 0.93, joelhoE: 0.95, joelhoD: 0.95},
  forte: {pescoco: 1.12, peito: 1.07, coluna: 1.07, quadril: 1.05, ombroE: 1.14, ombroD: 1.14, cotoveloE: 1.11, cotoveloD: 1.11, coxaE: 1.08, coxaD: 1.08, joelhoE: 1.06, joelhoD: 1.06}};
function malhaCamisa(porte: Porte, leve: boolean) {
  const m = new Malha(leve, LARGURA[porte]), v = (y: number) => Math.max(0.01, Math.min(0.99, (TOPO - y) / (TOPO - BARRA))), h = (x: number) => Math.max(0.01, Math.min(0.99, 0.5 + x / (2 * MEIA)));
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
function malhaCorpo(luvas: boolean, golaV: boolean, porte: Porte, leve: boolean) {
  const m = new Malha(leve, LARGURA[porte]);
  m.tubo([an(0, 1.46, -0.014, 0.074, 0.064, ["peito"]), an(0, 1.5, -0.014, 0.058, 0.056, ["peito", "pescoco", 0.5]), an(0, 1.54, -0.008, 0.0505, 0.053, ["pescoco"]), an(0, 1.6, -0.004, 0.0495, 0.055, ["pescoco", "cabeca", 0.7]), an(0, 1.622, 0.002, 0.047, 0.052, ["cabeca"]), an(0, 1.65, 0.012, 0.036, 0.038, ["cabeca"])], 16, "pele");
  m.tubo([an(0, 1.503, -0.01, 0.078, 0.07, ["peito"]), an(0, 1.52, -0.011, 0.07, 0.066, ["peito"]), an(0, 1.525, -0.011, 0.063, 0.06, ["peito"]), an(0, 1.508, -0.01, 0.06, 0.056, ["peito"])], leve ? 24 : 28, "gola",
    // a gola em V desce na frente, por cima do peito
    golaV ? {mexe: (x, y, z) => { const k = z > 0 ? Math.max(0, 1 - Math.abs(x) / DECOTE.meia) : 0; return [x, y - (1.514 - DECOTE.y) * k, z + 0.024 * k]; }} : undefined);
  // o calção: a cintura e as duas pernas dele, largas, com a barra solta na metade da coxa
  m.tubo([an(0, 0.758, -0.004, 0.03, 0.05, ["quadril"], 3), an(0, 0.76, -0.003, 0.045, 0.07, ["quadril"], 3), an(0, 0.768, -0.003, 0.055, 0.08, ["quadril"], 3), an(0, 0.785, -0.003, 0.066, 0.085, ["quadril"], 3), an(0, 0.845, -0.005, 0.12, 0.094, ["quadril"], 2.6), an(0, 0.885, -0.005, 0.166, 0.108, ["quadril"], 2.3), an(0, 0.93, -0.004, 0.164, 0.114, ["quadril"], 2.3), an(0, 1, 0, 0.158, 0.11, ["quadril", "coluna", 0.4], 2.3)], 24, "calcao");
  for (const [s, E] of [[1, "E"], [-1, "D"]] as const) {
    const cx = `coxa${E}` as Osso, jo = `joelho${E}` as Osso, pe = `pe${E}` as Osso, om = `ombro${E}` as Osso, co = `cotovelo${E}` as Osso, pu = `punho${E}` as Osso, z: Zona = luvas ? "luva" : "pele";
    m.tubo([an(s * 0.077, 0.93, -0.004, 0.083, 0.098, ["quadril", cx, 0.35], 2.7), an(s * 0.084, 0.86, -0.006, 0.096, 0.114, ["quadril", cx, 0.7], 2.7), an(s * 0.091, 0.78, -0.002, 0.104, 0.112, [cx], 2.6), an(s * 0.102, 0.69, 0.002, 0.096, 0.108, [cx], 2.3), an(s * 0.105, 0.605, 0.005, 0.098, 0.111, [cx]), an(s * 0.105, 0.6, 0.005, 0.094, 0.102, [cx]), an(s * 0.103, 0.65, 0.004, 0.085, 0.095, [cx])], 16, "calcao");
    // a lista do lado do calção
    const fora = s > 0 ? 0 : Math.PI, o = leve ? 0.0035 : 0.0015; m.tubo([an(s * (0.084 + o), 0.86, -0.006, 0.096, 0.114, ["quadril", cx, 0.7], 2.7), an(s * (0.091 + o), 0.78, -0.002, 0.104, 0.112, [cx], 2.6), an(s * (0.102 + o), 0.69, 0.002, 0.096, 0.108, [cx], 2.3), an(s * (0.105 + o), 0.6045, 0.005, 0.098, 0.111, [cx])], leve ? 12 : 4, "lista", {de: fora - 0.15, ate: fora + 0.15});
    // a coxa, o joelho e a panturrilha (a barriga da perna para trás)
    m.tubo([an(s * 0.097, 0.82, 0, 0.082, 0.09, [cx]), an(s * 0.099, 0.7, 0.006, 0.077, 0.084, [cx]), an(s * 0.1, 0.61, 0.008, 0.067, 0.073, [cx]), an(s * 0.1, 0.56, 0.009, 0.059, 0.064, [cx, jo, 0.15]), an(s * 0.1, 0.525, 0.012, 0.056, 0.06, [cx, jo, 0.35]), an(s * 0.1, 0.495, 0.013, 0.055, 0.059, [cx, jo, 0.6]), an(s * 0.1, 0.465, 0.007, 0.052, 0.055, [cx, jo, 0.85]), an(s * 0.1, 0.42, -0.004, 0.052, 0.056, [jo])], 16, "pele");
    m.tubo([an(s * 0.1, 0.438, -0.001, 0.0535, 0.0565, [jo]), an(s * 0.1, 0.44, -0.001, 0.059, 0.062, [jo]), an(s * 0.1, 0.41, -0.006, 0.06, 0.064, [jo])], 16, "punhoMeia");
    // as duas listras do meião
    for (const y of [0.391, 0.373]) { const k = (0.41 - y) / 0.06, a = (dy: number) => an(s * 0.1005, y + dy, -0.006 - 0.012 * k, 0.0595 + 0.0024 * k, 0.0642 + 0.0048 * k, [jo]); m.tubo([a(0.0045), a(-0.0045)], 16, "punhoMeia"); }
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

// ---------- as cores e o jogador ----------
export interface Uniforme {textura: DataTexture; calcao: string; /** a lista do lado do calção */ lista?: string; meia: string; /** a barra e as listras do meião */ punho?: string; gola: string; golaV?: boolean; luva?: string}

const guardadas = new Map<string, {g: BufferGeometry; zona: number[]; tom: number[]}>();
function malha(ch: string, faz: () => Malha) { let v = guardadas.get(ch); if (!v) { const m = faz(); v = {g: m.geometria(), zona: m.zona, tom: m.tom}; guardadas.set(ch, v); } return v; }
const corpoDe = (luva: boolean, golaV: boolean, porte: Porte, leve: boolean) => malha(`corpo${luva}${golaV}${porte}${leve}`, () => malhaCorpo(luva, golaV, porte, leve)), camisaDe = (porte: Porte, leve: boolean) => malha(`camisa${porte}${leve}`, () => malhaCamisa(porte, leve));
const cabecaDe = (a: Aparencia, leve: boolean) => malha(`cabeca${a.cabelo}${a.barba}${a.faixa}${leve}`, () => malhaCabeca(a.cabelo, a.barba, a.faixa, leve));
/** as formas de que estes jogadores precisam, uma função para cada: feitas aos poucos antes da primeira cena, ela abre na hora */
export function formas(gente: readonly {ap: Aparencia; golaV: boolean; luva: boolean}[], leve = false): (() => void)[] {
  const l = new Map<string, () => void>();
  for (const {ap, golaV, luva} of gente) { l.set(`a${ap.porte}`, () => { camisaDe(ap.porte, leve); }); l.set(`b${luva}${golaV}${ap.porte}`, () => { corpoDe(luva, golaV, ap.porte, leve); }); l.set(`c${ap.cabelo}${ap.barba}${ap.faixa}`, () => { cabecaDe(ap, leve); }); }
  return [...l.values()];
}
// a mesma forma (compartilhada) com as cores de cada um
function pintada({g, zona, tom}: {g: BufferGeometry; zona: number[]; tom: number[]}, cores: Record<Zona, string>) {
  const n = new BufferGeometry(), c = ZONAS.map(z => new Color(cores[z])), v = new Float32Array(zona.length * 3);
  const p = c[0]; zona.forEach((z, i) => { const k = tom[i], q = c[z]; v[i * 3] = p.r + (q.r - p.r) * k; v[i * 3 + 1] = p.g + (q.g - p.g) * k; v[i * 3 + 2] = p.b + (q.b - p.b) * k; });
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
  const cores: Record<Zona, string> = {pele: ap.pele, calcao: un.calcao, lista: un.lista ?? un.calcao, meia: un.meia, punhoMeia: un.punho ?? un.calcao, chuteira: ap.chuteira, sola: "#23252a", gola: un.gola, luva: un.luva ?? "#f4f4f4", olho: "#ddd6cd", palpebra: mistura("#1a0f0a", 0.6), iris: "#1d130d", boca: mistura("#8c2f2c", 0.42), sobrancelha: mistura(ap.corBarba, 0.8), barba: mistura(ap.corBarba, 0.85), cabelo: ap.corCabelo, faixa: "#f3f3f0"};
  const corpo = pintada(corpoDe(!!un.luva, !!un.golaV, ap.porte, leve), cores), cab = pintada(cabecaDe(ap, leve), cores), cam = camisaDe(ap.porte, leve).g;
  const mCorpo = new MeshStandardMaterial({vertexColors: true, roughness: 0.72, side: DoubleSide}), mCam = new MeshStandardMaterial({map: un.textura, roughness: 0.85, side: DoubleSide});
  const esq = new Skeleton(lista);
  for (const [g, m] of [[corpo, mCorpo], [cam, mCam]] as const) { const s = new SkinnedMesh(g, m); s.bind(esq); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; raiz.add(s); }
  const c = new Mesh(cab, mCorpo); c.castShadow = true; c.position.set(0, 0.115, 0.012); ossos.cabeca.add(c);
  raiz.scale.setScalar(ap.altura);
  return {raiz, ossos, livrar() { corpo.dispose(); cab.dispose(); mCorpo.dispose(); mCam.dispose(); esq.dispose(); }};
}
