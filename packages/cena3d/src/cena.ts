// A cena do replay em 3D: o campo, o gol com a rede que estufa, os jogadores (corpo.ts, movimento.ts), a bola, a luz e a
// câmera. O roteiro é o do motor (@jogo/motor/replay). Quem usa dá um renderer do three e chama ir(t), com t de 0 a 1.
// Mundo: x de 0 a 100 na largura do campo, z da linha do gol (0) ao meio-campo (77,2), negativo atrás do gol, y para cima.
import {BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SphereGeometry, Vector3, type Material, type Texture} from "three";
import {CAMPO, estufaCena, quadroEm, type Roteiro} from "@jogo/motor/replay";
import {pintarBola, pintarCamisa, pintarGrama, type Camisa} from "./camisa.ts";
import {aparenciaDe, criarJogador, type Uniforme} from "./corpo.ts";
import {ALTO, instante, posar, prepararElenco} from "./movimento.ts";

/** quantas unidades do campo vale 1 m do corpo (o campo tem 0,68 m por unidade; os jogadores são um pouco
 *  maiores que os de verdade, para se ver bem na tela), o raio da bola (na proporção dos corpos, 13 cm em vez de 11), a
 *  altura do travessão e a de uma bola em h = 1 */
export const MEDIDAS = {corpo: 1.9, bola: 0.25, trave: 3.59, alto: ALTO, teto: 2} as const;
const [P0, P1] = CAMPO.gol, {corpo: CORPO, bola: RB, trave: HG, alto: ALT, teto: TETO} = MEDIDAS, FUNDO = CAMPO.rede;
const mix = (a: number, b: number, k: number) => a + (b - a) * k, suave = (k: number) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const valorEm = (q: readonly (readonly [number, number])[], t: number) => { for (let j = q.length - 1; j >= 0; j--) if (t >= q[j][0]) { const n = q[j + 1]; return n ? mix(q[j][1], n[1], (t - q[j][0]) / (n[0] - q[j][0])) : q[j][1]; } return q[0][1]; };
type P3 = [number, number, number];

// quanto a câmera precisa recuar (na direção em que olha) para o ponto p caber em f da tela (dos lados, com mais
// folga: quem está com a bola também aparece)
const CAMPO_DE_VISAO = 32, TAN = Math.tan(CAMPO_DE_VISAO * Math.PI / 360), PROPORCAO = 1.42;
function recuoPara(de: P3, para: P3, p: P3, f: number) {
  const n = (v: P3): P3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }, x = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], e = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const olha = n([para[0] - de[0], para[1] - de[1], para[2] - de[2]]), lado = n(x(olha, [0, 1, 0])), cima = x(lado, olha), d: P3 = [p[0] - de[0], p[1] - de[1], p[2] - de[2]];
  return Math.max(0, Math.abs(e(d, lado)) / (f * 0.82 * TAN * PROPORCAO) - e(d, olha), Math.abs(e(d, cima)) / (f * TAN) - e(d, olha));
}
/** a câmera no instante t: onde está (de) e para onde olha (para). Segue a jogada por trás, como na TV; quando a bola
 *  entra, chega perto do gol e dá a volta para o lado dele */
export function cameraEm(rot: Roteiro, t: number): {de: P3; para: P3} {
  let bx = 0, bz = 0, n = 0; for (let d = -0.08; d <= 0.0801; d += 0.01) { const q = quadroEm(rot, Math.min(1, Math.max(0, t + d))).bola; bx += q[0]; bz += q[1]; n++; }
  bx /= n; bz = Math.max(0, bz / n);
  const longe = Math.max(0, bz - 18), aberta = Math.abs(bx - 50) / 28;  // da ponta, um pouco de lado, olhando para ela
  let para: P3 = [mix(bx, 50, 0.22 - 0.05 * aberta), 0.6, bz * 0.74 - longe * 0.1], de: P3 = [mix(para[0], 50, 0.25), 9 + bz * 0.2, bz + 17.5 + longe * 0.12 + aberta * 1.5];
  const k = suave((t - rot.tGol + 0.03) / 0.2);
  if (k > 0) {
    const gol = !rot.fim || rot.fim === "gol", g = Math.max(P0 - 2, Math.min(P1 + 2, quadroEm(rot, gol ? 1 : rot.tGol).bola[0])), l = g >= 50 ? 1 : -1, para2: P3 = [mix(g, 50, 0.4), 1.2, -1], a = (gol ? 0.75 : 0.35) * suave((t - rot.tGol - 0.06) / 0.4) * l;
    const de2: P3 = [para2[0] + Math.sin(a) * 17 + l * 2, mix(8.5, 6.5, Math.abs(a)), para2[2] + Math.cos(a) * 17];
    para = para.map((v, i) => mix(v, para2[i], k)) as P3; de = de.map((v, i) => mix(v, de2[i], k)) as P3;
  }
  // recua o quanto for preciso para a bola (com quem está nela) caber na tela e, na finalização, também o gol
  const [x, y, h] = quadroEm(rot, t).bola, errou = !!rot.fim && rot.fim !== "gol", recuo = Math.max(recuoPara(de, para, [x, h * ALT + RB, y], 0.78) * (errou ? 1 - suave((t - rot.tGol) / 0.1) : 1), recuoPara(de, para, [50, HG / 2, 0], 0.8) * suave((t - rot.tGol + 0.16) / 0.12));
  const L = Math.hypot(de[0] - para[0], de[1] - para[1], de[2] - para[2]);
  return {de: de.map((v, i) => v + (v - para[i]) / L * recuo) as P3, para};
}
/** a rede no instante t: grades de pontos do teto, do fundo (que estufa onde a bola bate) e dos lados */
function gradesDaRede(es: ReturnType<typeof estufaCena>, t: number): P3[][][] {
  const b = es ? valorEm(es.q, t) : 0, ex = es?.x ?? 50, teto: P3[][] = [], fundo: P3[][] = [], lados: P3[][][] = [[], []], nx = 22, nv = 10;
  for (let i = 0; i <= nx; i++) {
    const x = mix(P0, P1, i / nx);
    teto.push([0, 1, 2, 3, 4].map((j): P3 => [x, HG, -TETO * j / 4]));
    fundo.push(Array.from({length: nv + 1}, (_, j): P3 => { const v = j / nv, d = b * 1.15 * Math.exp(-(((x - ex) / 2.2) ** 2)) * Math.sin(Math.PI * Math.min(1, v * 1.12)); return [x, mix(HG, 0, v), mix(-TETO, -FUNDO, v) - d]; }));
  }
  [P0, P1].forEach((x, s) => { for (let i = 0; i <= 9; i++) { const z = -FUNDO * i / 9, topo = z >= -TETO ? HG : HG * (FUNDO + z) / (FUNDO - TETO); lados[s].push(Array.from({length: 8}, (_, j): P3 => [x, topo * j / 7, z])); } });
  return [teto, fundo, ...lados];
}
// as linhas e as faixas do gramado: retângulos e arcos no chão, numa malha só, com a cor em cada ponto
function chao(claro: string, escuro: string, fora: string) {
  const p: number[] = [], c: number[] = [], uv: number[] = [], quad = (q: number[][], y: number, cor: Color) => { for (const i of [0, 1, 2, 0, 2, 3]) { p.push(q[i][0], y, q[i][1]); c.push(cor.r, cor.g, cor.b); uv.push(q[i][0] / 6, q[i][1] / 6); } };
  const ret = (x0: number, z0: number, x1: number, z1: number, y: number, cor: Color) => quad([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y, cor), F = new Color(fora), A = new Color(claro), B = new Color(escuro), L = new Color("#f2f7f3"), G = 0.1;
  ret(-70, -60, 170, -14, 0, F); ret(-70, 95, 170, 160, 0, F); ret(-70, -14, -9, 95, 0, F); ret(109, -14, 170, 95, 0, F);
  for (let z = -14, i = 0; z < 95; i++) { const f = Math.min(95, z < 0 && z + 5.5 > 0 ? 0 : z + 5.5); ret(-9, z, 109, f, 0, i % 2 ? A : B); z = f; }
  const lin = (x0: number, z0: number, x1: number, z1: number) => ret(Math.min(x0, x1) - G, Math.min(z0, z1) - G, Math.max(x0, x1) + G, Math.max(z0, z1) + G, 0.02, L);
  const arco = (cx: number, cz: number, r: number, a0: number, a1: number) => { const n = Math.ceil(Math.abs(a1 - a0) * r / 0.8), e = (a: number, R: number) => [cx + R * Math.cos(a), cz + R * Math.sin(a)]; for (let i = 0; i < n; i++) { const a = mix(a0, a1, i / n), b = mix(a0, a1, (i + 1) / n); quad([e(a, r - G), e(b, r - G), e(b, r + G), e(a, r + G)].reverse(), 0.02, L); } };
  const [a0, a1, az] = CAMPO.area, [b0, b1, bz] = CAMPO.pequena, M = CAMPO.marca, R = CAMPO.raio, H = CAMPO.fundo, ab = Math.asin((az - M) / R);
  lin(0, 0, 100, 0); lin(0, H, 100, H); lin(0, 0, 0, H); lin(100, 0, 100, H); lin(a0, 0, a0, az); lin(a1, 0, a1, az); lin(a0, az, a1, az); lin(b0, 0, b0, bz); lin(b1, 0, b1, bz); lin(b0, bz, b1, bz);
  arco(50, M, R, ab, Math.PI - ab); arco(50, H, R, Math.PI, 2 * Math.PI); arco(50, M, 0.16, 0, 2 * Math.PI); arco(0, 0, 1.5, 0, Math.PI / 2); arco(100, 0, 1.5, Math.PI / 2, Math.PI);
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("color", new Float32BufferAttribute(c, 3)); g.setAttribute("uv", new Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  return g;
}

export interface OpcoesCena {
  /** a duração da cena em ms */
  dur: number;
  /** largura dividida pela altura */
  proporcao: number;
  camisas: {at: Camisa; def: Camisa; gol: Camisa};
  /** o calção e as meias de cada time e do goleiro */
  calcoes: {at: [calcao: string, meia: string]; def: [string, string]; gol: [string, string]};
  golas: {at: string; def: string; gol: string};
  /** o número de cada ator, pela chave dele */
  numeros?: Record<string, number>;
  /** o tamanho do mapa de sombras */
  sombra?: number;
}
export interface Cena3D {cena: Scene; camera: PerspectiveCamera; ir(t: number): void; /** onde fica na tela (0 a 1) o nome de um ator, em cima da cabeça; null se não aparece */ nome(k: string): [x: number, y: number] | null; livrar(): void}
export function criarCena(rot: Roteiro, op: OpcoesCena): Cena3D {
  const cena = new Scene(), livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; }, ceu = "#123524";
  cena.background = new Color(ceu); cena.fog = new Fog(ceu, 60, 135);
  const camera = new PerspectiveCamera(CAMPO_DE_VISAO, op.proporcao, 0.5, 260), ponha = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(guarda(g), guarda(m)); o.position.set(x, y, z); cena.add(o); return o; };
  cena.add(new HemisphereLight("#f4f8ff", "#4a7a55", 1.5));
  const sol = new DirectionalLight("#fff3dc", 2.5), S = op.sombra ?? 2048; sol.castShadow = true; sol.shadow.mapSize.set(S, S); Object.assign(sol.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 130}); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; cena.add(sol, sol.target);
  const grama = guarda(pintarGrama() as Texture); ponha(chao("#38a262", "#2f9156", "#1f6a3e"), new MeshLambertMaterial({vertexColors: true, map: grama})).receiveShadow = true;
  // as placas atrás do gol e a arquibancada escura no fundo
  const placa = new MeshLambertMaterial({color: "#174a80"}), filete = new MeshLambertMaterial({color: "#e8c22a"});
  ponha(new BoxGeometry(220, 1.5, 0.3), placa, 50, 0.75, -11); ponha(new BoxGeometry(220, 0.12, 0.34), filete, 50, 1.5, -11);
  const banca = new MeshLambertMaterial({color: "#1a4a34"}); for (let i = 0; i < 6; i++) ponha(new BoxGeometry(260, 1.8, 3), banca, 50, 0.9 + i * 1.8, -17 - i * 3);
  const branco = new MeshStandardMaterial({color: "#ffffff", roughness: 0.4}), poste = (g: BufferGeometry, x: number, y: number) => { const o = ponha(g, branco, x, y, 0); o.castShadow = true; return o; };
  for (const x of [P0, P1]) poste(new CylinderGeometry(0.11, 0.11, HG + 0.11, 14), x, HG / 2);
  poste(new CylinderGeometry(0.11, 0.11, P1 - P0, 14), 50, HG).rotation.z = Math.PI / 2;
  const fios = new LineSegments(guarda(new BufferGeometry()), guarda(new LineBasicMaterial({color: "#ffffff", transparent: true, opacity: 0.55}))), veu = ponha(new BufferGeometry(), new MeshBasicMaterial({color: "#ffffff", transparent: true, opacity: 0.07, side: DoubleSide, depthWrite: false})); fios.frustumCulled = veu.frustumCulled = false; cena.add(fios);
  const es = estufaCena(rot); let b0 = NaN;
  const rede = (t: number) => {
    const b = es ? Math.round(valorEm(es.q, t) * 200) : 0; if (b === b0) return; b0 = b;
    const seg: number[] = [], tri: number[] = [];
    for (const g of gradesDaRede(es, t)) for (let i = 0; i < g.length; i++) for (let j = 0; j < g[i].length; j++) { const p = g[i][j], d = g[i][j + 1], e = g[i + 1]?.[j], f = g[i + 1]?.[j + 1]; if (d) seg.push(...p, ...d); if (e) seg.push(...p, ...e); if (f) tri.push(...p, ...e, ...f, ...p, ...f, ...d); }
    for (const [o, v] of [[fios, seg], [veu, tri]] as const) { const a = o.geometry.getAttribute("position"); if (a) { (a.array as Float32Array).set(v); a.needsUpdate = true; } else o.geometry.setAttribute("position", new Float32BufferAttribute(v, 3)); }
  };
  // os jogadores
  const pinta = {at: pintarCamisa(op.camisas.at), def: pintarCamisa(op.camisas.def), gol: pintarCamisa(op.camisas.gol)}, elenco = prepararElenco(rot, op.dur, CORPO);
  const gente = rot.atores.map((a, i) => {
    const l = a.papel === "g" ? "gol" : a.papel === "d" ? "def" : "at", un: Uniforme = {textura: guarda(pinta[l](op.numeros?.[a.k])), calcao: op.calcoes[l][0], meia: op.calcoes[l][1], gola: op.golas[l], luva: l === "gol" ? "#eef1f3" : undefined};
    const j = criarJogador(aparenciaDe(a.id ?? i * 31 + rot.i), un); j.raiz.scale.multiplyScalar(CORPO); cena.add(j.raiz); livres.push({dispose: j.livrar}); return j;
  });
  const bola = ponha(new SphereGeometry(RB, 32, 24), new MeshStandardMaterial({map: guarda(pintarBola()), roughness: 0.4})); bola.castShadow = true;
  // quanto a bola já rolou em cada instante: o giro dela é o mesmo em qualquer ordem de instantes
  const NB = 200, giros = [new Quaternion()], q1 = new Quaternion(), eixo = new Vector3();
  for (let i = 1; i <= NB; i++) { const a = quadroEm(rot, (i - 1) / NB).bola, b = quadroEm(rot, i / NB).bola, dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), q = giros[i - 1].clone(); if (d > 1e-4) q.premultiply(q1.setFromAxisAngle(eixo.set(dz / d, 0, -dx / d), Math.min(0.9, d / RB))); giros.push(q); }
  const v = new Vector3();
  return {cena, camera,
    ir(t) {
      gente.forEach((j, i) => { const m = instante(elenco, i, t); j.raiz.position.set(m.x, 0, m.y); j.raiz.rotation.y = m.dir; posar(j, m.postura); });
      const [bx, bz, bh] = quadroEm(rot, t).bola, g = Math.min(NB - 1, Math.floor(t * NB)); bola.position.set(bx, bh * ALT + RB, bz); bola.quaternion.slerpQuaternions(giros[g], giros[g + 1], Math.min(1, t * NB - g));
      rede(t);
      const {de, para} = cameraEm(rot, t); camera.position.set(...de); camera.lookAt(...para); camera.updateMatrixWorld();
      sol.target.position.set(para[0], 0, para[2]); sol.position.set(para[0] - 22, 46, para[2] + 26);
    },
    nome(k) {
      const i = rot.atores.findIndex(a => a.k === k); if (i < 0) return null;
      gente[i].raiz.updateMatrixWorld(true); gente[i].ossos.cabeca.getWorldPosition(v); v.y += 0.75; v.project(camera);
      return v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.98 ? null : [v.x / 2 + 0.5, 0.5 - v.y / 2];
    },
    livrar() { for (const l of livres) l.dispose(); sol.shadow.map?.dispose(); }
  };
}
