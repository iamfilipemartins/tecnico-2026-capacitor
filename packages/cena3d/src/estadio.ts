// O que o replay (cena.ts) e o campinho ao vivo (campo.ts) têm em comum: o chão com as faixas e as linhas, numa malha só, e
// o gol com a rede.
import {BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3} from "three";
import {pintarRede} from "./camisa.ts";

export type P3 = [number, number, number];
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** retângulos, linhas e arcos no chão, com a cor em cada ponto. g: a metade da largura das linhas */
export class Chao {
  p: number[] = []; c: number[] = []; uv: number[] = []; g: number; linha: Color;
  constructor(g: number, linha = "#f2f7f3") { this.g = g; this.linha = new Color(linha); }
  quad(q: number[][], y: number, cor: Color) { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(q[i][0], y, q[i][1]); this.c.push(cor.r, cor.g, cor.b); this.uv.push(q[i][0] / 6, q[i][1] / 6); } }
  ret(x0: number, z0: number, x1: number, z1: number, y: number, cor: Color) { this.quad([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y, cor); }
  lin(x0: number, z0: number, x1: number, z1: number) { const G = this.g; this.ret(Math.min(x0, x1) - G, Math.min(z0, z1) - G, Math.max(x0, x1) + G, Math.max(z0, z1) + G, 0.02, this.linha); }
  arco(cx: number, cz: number, r: number, a0: number, a1: number) {
    const n = Math.ceil(Math.abs(a1 - a0) * r / 0.8), e = (a: number, R: number) => [cx + R * Math.cos(a), cz + R * Math.sin(a)], G = this.g;
    for (let i = 0; i < n; i++) { const a = mix(a0, a1, i / n), b = mix(a0, a1, (i + 1) / n); this.quad([e(a, r - G), e(b, r - G), e(b, r + G), e(a, r + G)].reverse(), 0.02, this.linha); }
  }
  geometria() {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new Float32BufferAttribute(this.c, 3)); g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2)); g.setAttribute("normal", new Float32BufferAttribute(this.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    return g;
  }
}
/** as medidas de um gol: de onde a onde vão as traves (x), a altura, até onde vai o teto da rede e o fundo dela no chão */
export interface MedidasGol {p0: number; p1: number; alt: number; teto: number; fundo: number}
/** até onde vai o fundo da rede na altura y: do teto, ela cai em curva e abre até o chão */
export const fundoDaRede = (m: MedidasGol, y: number) => mix(m.teto, m.fundo, Math.min(1, Math.max(0, 1 - y / m.alt)) ** 1.4);
/** a rede no instante: a bola (centro) que a empurra, e o balanço que fica depois da batida no ponto p */
export interface NaRede {bola: P3 | null; raio: number; onda: number; p: P3}
export interface Gol {grupo: Group; rede(r: NaRede | null): void; livrar(): void}
/** o gol, com a linha em z = 0 e o campo em z > 0: as traves (de raio r), a armação de trás e a rede de cordas, em quatro
 *  panos (teto, fundo e lados) que cedem onde a bola empurra */
export function criarGol(m: MedidasGol, r = 0.115): Gol {
  const grupo = new Group(), {p0, p1, alt} = m, meio = (p0 + p1) / 2, livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; };
  const branco = guarda(new MeshStandardMaterial({color: "#ffffff", roughness: 0.35})), ferro = guarda(new MeshStandardMaterial({color: "#aeb8bd", roughness: 0.5})), corda = guarda(new MeshStandardMaterial({color: "#f4f6f5", roughness: 0.9}));
  const cima = new Vector3(0, 1, 0), d = new Vector3();
  const barra = (a: P3, b: P3, raio: number, mat: MeshStandardMaterial, lados = 8) => {
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const o = new Mesh(guarda(new CylinderGeometry(raio, raio, d.length(), lados)), mat);
    o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(cima, d.normalize()); o.castShadow = true; grupo.add(o);
  };
  barra([p0, 0, 0], [p0, alt + r, 0], r, branco, 18); barra([p1, 0, 0], [p1, alt + r, 0], r, branco, 18); barra([p0, alt, 0], [p1, alt, 0], r, branco, 18);
  // a armação: de cada trave para trás e até o chão, e a barra no chão que segura a rede; a corda grossa na beira de cima
  const curva = (x: number): P3[] => Array.from({length: 9}, (_, j): P3 => { const y = alt * (1 - j / 8); return [x, y, -fundoDaRede(m, y)]; });
  for (const x of [p0, p1]) { barra([x, alt, 0], [x, alt, -m.teto], 0.045, ferro); const c = curva(x); for (let j = 0; j < 8; j++) barra(c[j], c[j + 1], 0.045, ferro); barra([x, 0.05, 0], [x, 0.05, -m.fundo], 0.04, ferro); }
  barra([p0, 0.05, -m.fundo], [p1, 0.05, -m.fundo], 0.05, ferro); barra([p0, alt, -m.teto], [p1, alt, -m.teto], 0.035, corda);
  // os panos: a malha acompanha o comprimento de cada um, para os fios ficarem do mesmo tamanho em todos
  const pano = guarda(pintarRede()), mat = guarda(new MeshBasicMaterial({map: pano, color: "#eef2f0", transparent: true, opacity: 0.8, side: DoubleSide, depthWrite: false}));
  type Pano = {g: BufferGeometry; pos: Float32BufferAttribute; ini: Float32Array; n: P3; preso: Float32Array};
  const panos: Pano[] = [], U = 0.62, V = U * Math.sqrt(3);
  const tecido = (nu: number, nv: number, em: (u: number, v: number) => P3, fio: (u: number, v: number) => [number, number], n: P3) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], preso: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, f = fio(u, v); pos.push(...em(u, v)); uv.push(f[0] / U, f[1] / V); preso.push(Math.min(1, 5 * Math.min(u, 1 - u)) * Math.min(1, 5 * v, 0.35 + 5 * (1 - v))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, c, b, b, c, c + 1); }
    const g = guarda(new BufferGeometry()), at = new Float32BufferAttribute(pos, 3); g.setAttribute("position", at); g.setAttribute("uv", new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const o = new Mesh(g, mat); o.frustumCulled = false; grupo.add(o); panos.push({g, pos: at, ini: new Float32Array(pos), n, preso: new Float32Array(preso)});
  };
  // o comprimento do fundo, do teto ao chão
  const desce = Array.from({length: 25}, (_, j) => { const y = alt * (1 - j / 24); return [y, fundoDaRede(m, y)]; }), comp = [0]; for (let j = 1; j < 25; j++) comp.push(comp[j - 1] + Math.hypot(desce[j][0] - desce[j - 1][0], desce[j][1] - desce[j - 1][1]));
  const ao = (v: number) => { const p = v * 24, i = Math.min(23, Math.floor(p)); return mix(comp[i], comp[i + 1], p - i); };
  tecido(12, 4, (u, v) => [mix(p0, p1, u), alt - 0.16 * Math.sin(Math.PI * u) ** 0.5 * Math.sin(Math.PI * v), -m.teto * v], (u, v) => [mix(p0, p1, u), -m.teto * (1 - v)], [0, 1, 0]);
  tecido(34, 20, (u, v) => [mix(p0, p1, u), alt * (1 - v), -fundoDaRede(m, alt * (1 - v)) - 0.05 * Math.sin(u * 19) * Math.sin(Math.PI * v)], (u, v) => [mix(p0, p1, u), ao(v)], [0, 0, -1]);
  for (const [x, s] of [[p0, -1], [p1, 1]] as const) tecido(12, 14, (u, v) => { const y = alt * (1 - v); return [x + s * 0.07 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), y, -fundoDaRede(m, y) * u]; }, (u, v) => { const y = alt * (1 - v); return [fundoDaRede(m, y) * u, alt - y]; }, [s, 0, 0]);
  let parada = true;
  const rede = (q: NaRede | null) => {
    if (!q || (!q.bola && Math.abs(q.onda) < 0.004)) { if (!parada) { for (const p of panos) { (p.pos.array as Float32Array).set(p.ini); p.pos.needsUpdate = true; } parada = true; } return; }
    parada = false;
    for (const p of panos) {
      const v = p.pos.array as Float32Array, I = p.ini, b = q.bola;
      for (let i = 0; i < v.length; i += 3) {
        const x = I[i], y = I[i + 1], z = I[i + 2]; let e = 0;
        if (b) { // a bola passou do pano: ele vai junto, em volta dela, como um lençol
          const dx = x - b[0], dy = y - b[1], dz = z - b[2], fora = -(dx * p.n[0] + dy * p.n[1] + dz * p.n[2]) + q.raio, lado2 = dx * dx + dy * dy + dz * dz - (fora - q.raio) ** 2;
          if (fora > 0) e = fora * Math.exp(-lado2 / 1.5) * Math.min(1, p.preso[i / 3] * 1.6);
        }
        if (q.onda) { const d2 = (x - q.p[0]) ** 2 + (y - q.p[1]) ** 2 + (z - q.p[2]) ** 2; e += q.onda * Math.exp(-d2 / 7) * p.preso[i / 3]; }
        v[i] = x + p.n[0] * e; v[i + 1] = y + p.n[1] * e; v[i + 2] = z + p.n[2] * e;
      }
      p.pos.needsUpdate = true;
    }
  };
  return {grupo, rede, livrar() { for (const l of livres) l.dispose(); }};
}
