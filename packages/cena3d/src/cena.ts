// A cena do replay em 3D: o campo, o gol com a rede que segura a bola, os jogadores (corpo.ts, elenco.ts), a bola, a luz e a
// câmera. O roteiro é o do motor (@jogo/motor/replay). Quem usa dá um renderer do three e chama ir(t), com t de 0 a 1.
// Mundo: x de 0 a 100 na largura do campo, z da linha do gol (0) ao meio-campo (77,2), negativo atrás do gol, y para cima.
import {BoxGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene, SphereGeometry, Vector3, type BufferGeometry, type Material, type Texture} from "three";
import {CAMPO, METRO, quadroEm, type Roteiro} from "@jogo/motor/replay";
import type {Id} from "@jogo/motor/tipos";
import {aparenciaDe, type Aparencia} from "./aparencia.ts";
import {pintarBola, pintarCamisa, pintarGrama} from "./camisa.ts";
import {criarJogador, type Uniforme} from "./corpo.ts";
import {Chao, criarGol, mix, type MedidasGol, type P3} from "./estadio.ts";
import {ALTO, instante, prepararElenco} from "./elenco.ts";
import {alcancar, assentar, posar} from "./movimento.ts";
import type {Vestes} from "./opcoes.ts";
import {filmar} from "./rede.ts";
import {criarVoo, type Voo} from "./voo.ts";

/** tudo na mesma escala, a do campo (uma unidade são 0,68 m): quantas unidades vale 1 m do corpo, o raio da bola (12 cm, um a mais
 *  do que a de verdade), a altura do travessão (2,44 m), a de uma bola em h = 1 e a profundidade do gol (2 m) */
export const MEDIDAS = {corpo: 1 / METRO, bola: 0.12 / METRO, trave: 2.44 / METRO, alto: ALTO, fundo: 2 / METRO} as const;
const [P0, P1] = CAMPO.gol, {corpo: CORPO, bola: RB, trave: HG, alto: ALT, fundo: FUNDO} = MEDIDAS;
const suave = (k: number) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const GOL: MedidasGol = {p0: P0, p1: P1, alt: HG, fundo: FUNDO, m: CORPO};
/** por onde a bola vai no roteiro (voo.ts), com o gol e a bola desta cena */
export const vooDa = (rot: Roteiro) => criarVoo(rot, GOL, ALT, RB);

// PERTO: o quanto ela chega, para os jogadores, do tamanho de verdade no campo, serem bem vistos; e quanto precisa recuar (na
// direção em que olha) para o ponto p caber em f da tela (dos lados, com mais folga: quem está com a bola também aparece)
const PERTO = 0.79, CAMPO_DE_VISAO = 32, TAN = Math.tan(CAMPO_DE_VISAO * Math.PI / 360), PROPORCAO = 1.42;
function recuoPara(de: P3, para: P3, p: P3, f: number) {
  const n = (v: P3): P3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }, x = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], e = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const olha = n([para[0] - de[0], para[1] - de[1], para[2] - de[2]]), lado = n(x(olha, [0, 1, 0])), cima = x(lado, olha), d: P3 = [p[0] - de[0], p[1] - de[1], p[2] - de[2]];
  return Math.max(0, Math.abs(e(d, lado)) / (f * 0.82 * TAN * PROPORCAO) - e(d, olha), Math.abs(e(d, cima)) / (f * TAN) - e(d, olha));
}
/** quando, depois do gol (s), a cena corta da rede para quem marcou */
export const CORTE = 1.15;
// de frente para quem comemora, com o gol atrás dele: ele corre na direção da câmera, que recua mais devagar
// o ângulo da câmera na comemoração, uma vez por cena: o mais perto de r em que ninguém fica entre ela e quem marcou
const ANGULO = new WeakMap<Roteiro, number>();
function semNinguem(rot: Roteiro, i: number, r: number, L: number): number {
  const quadros = [0, 0.2, 0.4, 0.6, 0.8, 1].map(k => quadroEm(rot, mix(Math.min(1, rot.tGol + CORTE * 1000 / rot.dur), 1, k)).atores);
  const custo = (g: number) => {
    const s = Math.sin(r + g), c = Math.cos(r + g); let q = Math.abs(g) * 0.25;
    for (const l of quadros) { const [x, z] = l[i]; l.forEach(([px, pz], j) => { if (j === i) return; const dx = px - x, dz = pz - z, vem = dx * s + dz * c, lado = Math.abs(dx * c - dz * s), pede = (0.6 + 0.9 * vem / L) * CORPO; if (vem > 0.2 * CORPO && vem < L + CORPO && lado < pede) q += 1 - 0.5 * lado / pede; }); }
    return q;
  };
  return r + [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2].reduce((m, g) => custo(g) < custo(m) - 1e-9 ? g : m, 0);
}
function naFesta(rot: Roteiro, i: number, t: number): {de: P3; para: P3} {
  const onde = (t: number) => { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const p = quadroEm(rot, Math.min(1, t + k * 0.012)).atores[i]; x += p[0] / 5; z += p[1] / 5; } return [x, z]; };
  const [fx, fz] = onde(1), [x, z] = onde(t), L = 6.4 * CORPO; let r = ANGULO.get(rot);
  if (r == null) { r = semNinguem(rot, i, Math.atan2(fx - 50, fz + 1) + (fx < 50 ? 0.3 : -0.3), L); ANGULO.set(rot, r); }
  return {de: [mix(fx, x, 0.6) + Math.sin(r) * L, 1.75 * CORPO, mix(fz, z, 0.6) + Math.cos(r) * L], para: [x, 1.02 * CORPO, z]};
}
/** a câmera no instante t: onde está (de) e para onde olha (para). Segue a jogada por trás, como na TV; num lançamento, vai na
 *  frente da bola, para mostrar quem vai receber; quando a bola
 *  entra, chega perto do gol pelo outro lado, para a trave não ficar na frente dela; e termina em quem marcou */
export function cameraEm(rot: Roteiro, voo: Voo, t: number): {de: P3; para: P3} {
  if (rot.festa && (t - rot.tGol) * rot.dur > CORTE * 1000) { const i = rot.atores.findIndex(a => a.papel === "a"); if (i >= 0) return naFesta(rot, i, t); }
  let bx = 0, bz = 0, n = 0; for (let d = -0.08; d <= 0.0801; d += 0.01) { const u = Math.min(1, Math.max(0, t + d)), q = voo.bola(u), v = voo.destino(u), k = v ? 0.4 * suave(v[2] / 0.35) : 0; bx += v ? mix(q[0], v[0], k) : q[0]; bz += v ? mix(q[1], v[1], k * 0.5) : q[1]; n++; }
  bx /= n; bz = Math.max(0, bz / n);
  const longe = Math.max(0, bz - 18), aberta = Math.abs(bx - 50) / 28;  // da ponta, um pouco de lado, olhando para ela
  let para: P3 = [mix(bx, 50, 0.22 - 0.09 * aberta), 0.9, bz * 0.74 - longe * 0.1], de: P3 = [mix(para[0], 50, 0.25), 7.6 + bz * 0.1, bz + 17.5 - longe * 0.16];
  de = de.map((v, i) => mix(para[i], v, PERTO)) as P3;
  const k = suave((t - rot.tGol + 0.03) / 0.2);
  if (k > 0) {
    const gol = !rot.fim || rot.fim === "gol", g = Math.max(P0 - 2, Math.min(P1 + 2, voo.bola(gol ? 1 : rot.tGol)[0])), l = g >= 50 ? -1 : 1, para2: P3 = [mix(g, 50, 0.4), 1.45, -0.6], a = (gol ? 0.75 : 0.35) * suave((t - rot.tGol - 0.06) / 0.4) * l;
    const de2: P3 = [para2[0] + Math.sin(a) * 14.5 + l * 1.7, mix(4.7, 4.2, Math.abs(a)), para2[2] + Math.cos(a) * 14.5];
    para = para.map((v, i) => mix(v, para2[i], k)) as P3; de = de.map((v, i) => mix(v, de2[i], k)) as P3;
  }
  // na finalização ela já desceu: de cima, a bola no ângulo pareceria passar por cima do travessão
  const desce = suave((t - rot.tGol + 0.15) / 0.13); de[1] = Math.min(de[1], mix(de[1], 4.7, desce)); para[1] = mix(para[1], 1.45, desce);
  // recua o quanto for preciso para a bola (com quem está nela) caber na tela e, na finalização, também o gol
  const [x, y, h] = voo.bola(t), errou = !!rot.fim && rot.fim !== "gol", recuo = Math.max(recuoPara(de, para, [x, h, y], 0.78) * (errou ? 1 - suave((t - rot.tGol) / 0.1) : 1), recuoPara(de, para, [50, HG / 2, 0], 0.8) * suave((t - rot.tGol + 0.16) / 0.12));
  const L = Math.hypot(de[0] - para[0], de[1] - para[1], de[2] - para[2]);
  return {de: de.map((v, i) => v + (v - para[i]) / L * recuo) as P3, para};
}
// as linhas e as faixas do gramado
function chao(claro: string, escuro: string, fora: string) {
  const c = new Chao(0.1), F = new Color(fora), A = new Color(claro), B = new Color(escuro);
  c.ret(-70, -60, 170, -14, 0, F); c.ret(-70, 95, 170, 160, 0, F); c.ret(-70, -14, -9, 95, 0, F); c.ret(109, -14, 170, 95, 0, F);
  for (let z = -14, i = 0; z < 95; i++) { const f = Math.min(95, z < 0 && z + 5.5 > 0 ? 0 : z + 5.5); c.ret(-9, z, 109, f, 0, i % 2 ? A : B); z = f; }
  const [a0, a1, az] = CAMPO.area, [b0, b1, bz] = CAMPO.pequena, M = CAMPO.marca, R = CAMPO.raio, H = CAMPO.fundo, ab = Math.asin((az - M) / R);
  c.lin(0, 0, 100, 0); c.lin(0, H, 100, H); c.lin(0, 0, 0, H); c.lin(100, 0, 100, H); c.lin(a0, 0, a0, az); c.lin(a1, 0, a1, az); c.lin(a0, az, a1, az); c.lin(b0, 0, b0, bz); c.lin(b1, 0, b1, bz); c.lin(b0, bz, b1, bz);
  c.arco(50, M, R, ab, Math.PI - ab); c.arco(50, H, R, Math.PI, 2 * Math.PI); c.arco(50, M, 0.095, 0, 2 * Math.PI); c.arco(0, 0, 1.5, 0, Math.PI / 2); c.arco(100, 0, 1.5, Math.PI / 2, Math.PI);
  return c.geometria();
}

export interface OpcoesCena {
  /** a duração da cena em ms */
  dur: number;
  /** largura dividida pela altura */
  proporcao: number;
  /** o que veste o time que ataca, o que defende e o goleiro dele */
  vestes: Vestes;
  /** a aparência de cada jogador, pelo id; sem ela, a sorteada */
  aparencia?(id: Id): Aparencia;
  /** o número de cada ator, pela chave dele */
  numeros?: Record<string, number>;
  /** o nome nas costas de cada ator, pela chave dele */
  nomes?: Record<string, string>;
  /** o tamanho do mapa de sombras */
  sombra?: number;
  /** a rede com menos nós, para o app */
  leve?: boolean;
}
export interface Cena3D {cena: Scene; camera: PerspectiveCamera; ir(t: number): void; /** onde fica na tela (0 a 1) o nome de um ator, em cima da cabeça; null se não aparece */ nome(k: string): [x: number, y: number] | null; livrar(): void}
export function criarCena(rot: Roteiro, op: OpcoesCena): Cena3D {
  const cena = new Scene(), livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; }, ceu = "#123524";
  cena.background = new Color(ceu); cena.fog = new Fog(ceu, 60, 135);
  const camera = new PerspectiveCamera(CAMPO_DE_VISAO, op.proporcao, 0.5, 260), ponha = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(guarda(g), guarda(m)); o.position.set(x, y, z); cena.add(o); return o; };
  cena.add(new HemisphereLight("#f4f8ff", "#4a7a55", 1.5));
  const sol = new DirectionalLight("#fff3dc", 2.5), S = op.sombra ?? 2048; sol.castShadow = true; sol.shadow.mapSize.set(S, S); Object.assign(sol.shadow.camera, {left: -23, right: 23, top: 23, bottom: -23, near: 10, far: 130}); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; cena.add(sol, sol.target);
  const grama = guarda(pintarGrama() as Texture); ponha(chao("#38a262", "#2f9156", "#1f6a3e"), new MeshLambertMaterial({vertexColors: true, map: grama})).receiveShadow = true;
  // as placas atrás do gol e a arquibancada escura no fundo
  const placa = new MeshLambertMaterial({color: "#174a80"}), filete = new MeshLambertMaterial({color: "#e8c22a"});
  ponha(new BoxGeometry(220, 1.5, 0.3), placa, 50, 0.75, -11); ponha(new BoxGeometry(220, 0.12, 0.34), filete, 50, 1.5, -11);
  const banca = new MeshLambertMaterial({color: "#1a4a34"}); for (let i = 0; i < 6; i++) ponha(new BoxGeometry(260, 1.8, 3), banca, 50, 0.9 + i * 1.8, -17 - i * 3);
  const voo = vooDa(rot), gol = criarGol(GOL, RB, undefined, op.leve); cena.add(gol.grupo); livres.push({dispose: gol.livrar});
  // os jogadores
  const pinta = {at: pintarCamisa(op.vestes.at.camisa), def: pintarCamisa(op.vestes.def.camisa), gol: pintarCamisa(op.vestes.gol.camisa)}, caras = rot.atores.map((a, i) => a.id == null ? aparenciaDe(i * 31 + rot.i) : (op.aparencia ?? aparenciaDe)(a.id)), elenco = prepararElenco(rot, CORPO, voo, caras.map(c => c.altura));
  const gente = rot.atores.map((a, i) => {
    const l = a.papel === "g" ? "gol" : a.papel === "d" ? "def" : "at", v = op.vestes[l], un: Uniforme = {...v, textura: guarda(pinta[l](op.numeros?.[a.k], op.nomes?.[a.k])), corte: v.camisa.corte, luva: l === "gol" ? "#eef1f3" : undefined};
    const j = criarJogador(caras[i], un); j.raiz.scale.multiplyScalar(CORPO); cena.add(j.raiz); livres.push({dispose: j.livrar}); return j;
  });
  const bola = ponha(new SphereGeometry(RB, 32, 24), new MeshStandardMaterial({map: guarda(pintarBola()), roughness: 0.4})); bola.castShadow = true;
  // quanto a bola já rolou em cada instante: o giro dela é o mesmo em qualquer ordem de instantes. Pelo ar, ela gira para trás
  const NB = 200, giros = [new Quaternion()], q1 = new Quaternion(), eixo = new Vector3();
  for (let i = 1; i <= NB; i++) { const a = elenco.bola((i - 1) / NB), b = elenco.bola(i / NB), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), q = giros[i - 1].clone(), ar = Math.min(a[2], b[2]) > RB * 1.5 && i / NB <= rot.tGol; if (d > 1e-4) q.premultiply(q1.setFromAxisAngle(eixo.set(dz / d, 0, -dx / d), Math.min(0.9, d / RB) * (ar ? -0.4 : 1))); giros.push(q); }
  const v = new Vector3(), S1 = rot.dur / 1000, estufa = voo.impacto && filmar(gol.pano, s => { const [x, z, h] = elenco.bola(Math.min(1, s / S1)); return [x, h, z]; }, voo.impacto.t * S1 - 0.02, S1);
  return {cena, camera,
    ir(t) {
      gente.forEach((j, i) => { const m = instante(elenco, i, t); j.raiz.position.set(m.x, 0, m.y); j.raiz.rotation.y = m.dir; posar(j, m.postura, m.quadril, m.alt, m.solo?.[0]); if (m.solo) assentar(j, ...m.solo); if (m.maos) alcancar(j, m.maos); });
      const [bx, bz, bh] = elenco.bola(t), g = Math.min(NB - 1, Math.floor(t * NB)); bola.position.set(bx, bh, bz); bola.quaternion.slerpQuaternions(giros[g], giros[g + 1], Math.min(1, t * NB - g));
      if (estufa && estufa(t * S1)) gol.mostra();
      const {de, para} = cameraEm(rot, voo, t); camera.position.set(...de); camera.lookAt(...para); camera.updateMatrixWorld();
      sol.target.position.set(para[0], 0, para[2]); sol.position.set(para[0] - 22, 46, para[2] + 26);
    },
    nome(k) {
      const i = rot.atores.findIndex(a => a.k === k); if (i < 0) return null;
      gente[i].raiz.updateMatrixWorld(true); gente[i].ossos.cabeca.getWorldPosition(v); v.y += 0.4 * CORPO; v.project(camera);
      return v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.98 ? null : [v.x / 2 + 0.5, 0.5 - v.y / 2];
    },
    livrar() { for (const l of livres) l.dispose(); sol.shadow.map?.dispose(); }
  };
}
