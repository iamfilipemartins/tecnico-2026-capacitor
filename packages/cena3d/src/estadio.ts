// O que o replay (cena.ts) e o campinho ao vivo (campo.ts) têm em comum: o chão com as faixas e as linhas, numa malha só, e
// o gol com a rede.
import {BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3} from "three";
import {pintarRede} from "./camisa.ts";
import {criarPano, type MedidasGol, type P3, type Pano} from "./rede.ts";

export type {MedidasGol, P3} from "./rede.ts";
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** retângulos, linhas e arcos no chão, com a cor em cada ponto. g: a metade da largura das linhas */
export class Chao {
  p: number[] = []; c: number[] = []; uv: number[] = []; g: number; linha: Color;
  constructor(g: number, linha = "#f2f7f3") { this.g = g; this.linha = new Color(linha); }
  quad(q: number[][], y: number, cor: Color) { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(q[i][0], y, q[i][1]); this.c.push(cor.r, cor.g, cor.b); this.uv.push(q[i][0] / 6, q[i][1] / 6); } }
  ret(x0: number, z0: number, x1: number, z1: number, y: number, cor: Color) { this.quad([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y, cor); }
  lin(x0: number, z0: number, x1: number, z1: number) { const G = this.g; this.ret(Math.min(x0, x1) - G, Math.min(z0, z1) - G, Math.max(x0, x1) + G, Math.max(z0, z1) + G, 0.02, this.linha); }
  arco(cx: number, cz: number, r: number, a0: number, a1: number) {
    // de a0 até a1, crescendo: é o sentido em que a face fica para cima
    const n = Math.ceil((a1 - a0) * Math.max(r / 0.8, 3)), e = (a: number, R: number) => [cx + R * Math.cos(a), cz + R * Math.sin(a)], G = this.g;
    for (let i = 0; i < n; i++) { const a = mix(a0, a1, i / n), b = mix(a0, a1, (i + 1) / n); this.quad([e(a, r - G), e(b, r - G), e(b, r + G), e(a, r + G)], 0.02, this.linha); }
  }
  geometria() {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new Float32BufferAttribute(this.c, 3)); g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2)); g.setAttribute("normal", new Float32BufferAttribute(this.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    return g;
  }
}
export interface Gol {grupo: Group; /** a rede (rede.ts); quem a mexe chama mostra() depois, para o desenho acompanhar */ pano: Pano; mostra(): void; livrar(): void}
/** o tamanho dos furos da rede (m) */
const FURO = 0.13;
/** o gol, com a linha em z = 0 e o campo em z > 0: as traves (de raio r), a rede em caixa, quadrada, e as duas hastes de trás, que a
 *  seguram pelos cantos. raio: o da bola */
export function criarGol(g: MedidasGol, raio: number, r = 0.06 * g.m, leve = false): Gol {
  const grupo = new Group(), {p0, p1, alt, fundo, m} = g, livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; };
  const branco = guarda(new MeshStandardMaterial({color: "#ffffff", roughness: 0.35})), ferro = guarda(new MeshStandardMaterial({color: "#5d686d", roughness: 0.6})), corda = guarda(new MeshStandardMaterial({color: "#f4f6f5", roughness: 0.9}));
  const cima = new Vector3(0, 1, 0), d = new Vector3();
  const barra = (a: P3, b: P3, raio: number, mat: MeshStandardMaterial, lados = 8) => {
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const o = new Mesh(guarda(new CylinderGeometry(raio, raio, d.length(), lados)), mat);
    o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(cima, d.normalize()); o.castShadow = true; grupo.add(o);
  };
  barra([p0, 0, 0], [p0, alt + r, 0], r, branco, 18); barra([p1, 0, 0], [p1, alt + r, 0], r, branco, 18); barra([p0, alt, 0], [p1, alt, 0], r, branco, 18);
  // a barra no chão prende a rede; as hastes ficam atrás dela, e uma corda vai do alto de cada uma ao canto
  for (const [x, s] of [[p0, -1], [p1, 1]] as const) {
    const h: P3 = [x + s * 0.35 * m, alt + 0.12 * m, -fundo - 0.7 * m]; barra([h[0], 0, h[2]], h, 0.035 * m, ferro); barra(h, [x, alt, -fundo], 0.009 * m, corda, 5); barra([x, 0.03 * m, 0], [x, 0.03 * m, -fundo], 0.022 * m, branco);
  }
  barra([p0, 0.03 * m, -fundo], [p1, 0.03 * m, -fundo], 0.022 * m, branco);
  // a rede: em cada face, um número inteiro de furos, para os fios ficarem rentes às traves
  const pano = criarPano(g, raio, leve), fios = guarda(pintarRede()), mat = guarda(new MeshBasicMaterial({map: fios, color: "#f3f6f4", transparent: true, side: DoubleSide, depthWrite: false, /* os fios são todos da mesma cor: um passo só dá o mesmo desenho, sem o three refazer o material duas vezes por quadro */ forceSinglePass: true})), furos = (v: number) => Math.max(1, Math.round(v / (FURO * m))) / v, U = furos(p1 - p0), V = furos(alt), Z = furos(fundo);
  const telas = pano.faces.map((f, k) => {
    const n = f.no.length, uv = new Float32Array(n * 2), idx: number[] = []; for (let i = 0; i < n; i++) { uv[i * 2] = f.fio[i * 2] * (k < 2 ? U : Z); uv[i * 2 + 1] = f.fio[i * 2 + 1] * (k ? V : Z); }
    for (let j = 0; j < f.nv; j++) for (let i = 0; i < f.nu; i++) { const a = j * (f.nu + 1) + i, b = a + 1, c = a + f.nu + 1; idx.push(a, c, b, b, c, c + 1); }
    const geo = guarda(new BufferGeometry()), at = new Float32BufferAttribute(new Float32Array(n * 3), 3); geo.setAttribute("position", at); geo.setAttribute("uv", new Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const o = new Mesh(geo, mat); o.frustumCulled = false; grupo.add(o); return {no: f.no, at};
  });
  // a corda grossa da beira de cima, no fundo
  const beira = pano.faces[1], nu = beira.nu, tira = new Float32BufferAttribute(new Float32Array((nu + 1) * 6), 3), fita = guarda(new BufferGeometry()); fita.setAttribute("position", tira);
  fita.setIndex(Array.from({length: nu}, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat()); const cordao = new Mesh(fita, guarda(new MeshBasicMaterial({color: "#f3f6f4", side: DoubleSide}))); cordao.frustumCulled = false; grupo.add(cordao);
  const mostra = () => {
    for (const {no, at} of telas) { const v = at.array as Float32Array; for (let i = 0; i < no.length; i++) { const o = no[i] * 3; v[i * 3] = pano.pos[o]; v[i * 3 + 1] = pano.pos[o + 1]; v[i * 3 + 2] = pano.pos[o + 2]; } at.needsUpdate = true; }
    const v = tira.array as Float32Array; for (let i = 0; i <= nu; i++) { const o = beira.no[i] * 3; for (const s of [0, 1]) { const q = (i * 2 + s) * 3; v[q] = pano.pos[o]; v[q + 1] = pano.pos[o + 1] + (s ? -0.012 : 0.012) * m; v[q + 2] = pano.pos[o + 2]; } } tira.needsUpdate = true;
  };
  mostra(); return {grupo, pano, mostra, livrar() { for (const l of livres) l.dispose(); }};
}
