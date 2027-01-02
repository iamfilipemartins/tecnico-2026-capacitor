// O que fica em volta do jogo no campinho ao vivo: o gramado, as placas, os bancos de reservas, as bandeirinhas, a
// arquibancada com a torcida e o radar (o campo visto de cima, pequeno, no canto da tela). Cada coisa é uma malha só, com a
// cor em cada ponto, para a placa de vídeo desenhar tudo em poucas chamadas. As medidas são as de verdade: uma unidade do campo é
// pouco mais de 1 m.
import {BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial} from "three";
import {CAMPINHO} from "@jogo/motor/campo";
import {TORCIDA, pintarGrama, pintarTorcida} from "./camisa.ts";
import {Chao} from "./estadio.ts";
import {suave} from "./postura.ts";

const {larg: W, alt: H} = CAMPINHO, MEIO = H / 2, /* onde começa a arquibancada do fundo; a largura de um lugar no banco */ MURO = -8, V = 0.84;
type V3 = readonly [number, number, number];
/** os bancos: o meio de cada um (x), do mandante e do visitante, e a que distância da lateral do fundo eles ficam (z) */
export const BANCOS = {h: 41, a: 61, z: -4.4} as const;

/** uma malha de quadriláteros, cada um com a sua cor */
class Pecas {
  p: number[] = []; n: number[] = []; c: number[] = []; uv: number[] = []; /* em que ponto do pulo cada canto está (torcida e reservas) */ f: number[] = []; fase = 0;
  /** os cantos em volta, vistos de frente no sentido anti-horário */
  quad(a: V3, b: V3, c: V3, d: V3, cor: Color, uv: number[] = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, q = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(cor.r, cor.g, cor.b); this.uv.push(uv[i * 2], uv[i * 2 + 1]); this.f.push(this.fase); }
  }
  /** uma caixa, sem o fundo */
  caixa(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cor: Color) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cor); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cor);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cor); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cor); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], cor);
  }
  geometria(pula = false) {
    const g = new BufferGeometry(); for (const [k, v, t] of [["position", this.p, 3], ["normal", this.n, 3], ["color", this.c, 3], ["uv", this.uv, 2]] as const) g.setAttribute(k, new Float32BufferAttribute(v, t));
    if (pula) g.setAttribute("fase", new Float32BufferAttribute(this.f, 1));
    return g;
  }
}

/** o gramado: as faixas do corte nos dois sentidos, a beirada, e as linhas */
function gramado() {
  const c = new Chao(0.085, "#eef5ea"), A = new Color("#479f4b"), B = new Color("#3b8f43"), F = new Color("#33793c"), fora = new Color("#5b6460"), {area: [ax, ay], pequena: [px, py], marca, raio} = CAMPINHO, k = new Color();
  c.ret(-60, -50, 160, -9, 0, fora); c.ret(-60, H + 3.5, 160, H + 40, 0, F); c.ret(-60, -9, -3.5, H + 3.5, 0, F); c.ret(W + 3.5, -9, 160, H + 3.5, 0, F); c.ret(-3.5, -9, W + 3.5, -3.5, 0, F);
  // 18 faixas ao comprido, com o corte cruzado bem mais fraco
  const N = 18, T = 8;
  for (let i = 0; i < N; i++) for (let j = 0; j < T; j++) {
    const a = i ? i * W / N : -3.5, b = i < N - 1 ? (i + 1) * W / N : W + 3.5, d = j ? j * H / T : -3.5, e = j < T - 1 ? (j + 1) * H / T : H + 3.5;
    c.ret(a, d, b, e, 0, k.copy(i % 2 ? A : B).multiplyScalar(j % 2 ? 1.035 : 0.975).clone());
  }
  c.lin(0, 0, W, 0); c.lin(0, H, W, H); c.lin(0, 0, 0, H); c.lin(W, 0, W, H); c.lin(W / 2, 0, W / 2, H); c.arco(W / 2, MEIO, raio, 0, 2 * Math.PI); c.arco(W / 2, MEIO, 0.12, 0, 2 * Math.PI);
  const ab = Math.acos((ax - marca) / raio);
  for (const [X, s] of [[(v: number) => v, 1], [(v: number) => W - v, -1]] as const) {
    for (const [d, l] of [[ax, ay], [px, py]] as const) { c.lin(X(0), MEIO - l / 2, X(d), MEIO - l / 2); c.lin(X(0), MEIO + l / 2, X(d), MEIO + l / 2); c.lin(X(d), MEIO - l / 2, X(d), MEIO + l / 2); }
    c.arco(X(marca), MEIO, 0.08, 0, 2 * Math.PI); if (s > 0) c.arco(X(marca), MEIO, raio, -ab, ab); else c.arco(X(marca), MEIO, raio, Math.PI - ab, Math.PI + ab);
  }
  c.arco(0, 0, 0.95, 0, Math.PI / 2); c.arco(W, 0, 0.95, Math.PI / 2, Math.PI); c.arco(0, H, 0.95, -Math.PI / 2, 0); c.arco(W, H, 0.95, Math.PI, 1.5 * Math.PI);
  // a área técnica, em frente a cada banco
  for (const x of [BANCOS.h, BANCOS.a]) { const a = x - 5.6, b = x + 5.6; for (let q = a; q < b - 0.3; q += 1.12) c.lin(q, -0.95, q + 0.6, -0.95); for (const l of [a, b]) c.lin(l, -3, l, -0.95); }
  return c.geometria();
}
/** as placas em volta do campo (com um vão no fundo, na frente dos bancos), os bancos (sem os reservas), as bandeirinhas e o
 *  muro da arquibancada; cores: as do mandante e as do visitante */
function pecas(casa: readonly string[], fora: readonly string[]) {
  const g = new Pecas(), cor = (c: string) => new Color(c), [c1, c2] = [cor(casa[0]), cor(casa[1] ?? casa[0])], escuro = cor("#1b2422"), claro = cor("#e8ece9"), aro = cor("#cfd6d3");
  // uma placa, de a até b, de frente para o campo: o fundo numa cor e três faixas inclinadas na outra
  const placa = (a: readonly [number, number], b: readonly [number, number], i: number) => {
    const [f, l] = i % 3 === 2 ? [escuro, i % 2 ? c1 : c2] : i % 2 ? [c2, c1] : [c1, c2], h = 0.95, e = (k: number, y: number, s = 0): V3 => { const dx = b[0] - a[0], dz = b[1] - a[1], c = Math.hypot(dx, dz); return [a[0] + dx * k - dz / c * s, y, a[1] + dz * k + dx / c * s]; };
    g.quad(e(0, 0), e(1, 0), e(1, h), e(0, h), f); g.quad(e(0, h), e(1, h), e(1, h, -0.15), e(0, h, -0.15), aro);
    for (const k of [0.36, 0.47, 0.58]) g.quad(e(k - 0.03, 0.18, 0.03), e(k + 0.03, 0.18, 0.03), e(k + 0.06, h - 0.18, 0.03), e(k, h - 0.18, 0.03), l);
  };
  let n = 0; const fundo = -4.2, L = 5.7;
  for (const [x0, x1] of [[-6, 33], [69, 106]]) for (let x = x0; x < x1 - 1; x += L) placa([x + 0.05, fundo], [x + L - 0.05, fundo], n++);
  for (let z = H + 1; z > -3; z -= L) { placa([-6, z - 0.05], [-6, z - L + 0.05], n); placa([W + 6, z - L + 0.05], [W + 6, z - 0.05], n++); }
  // os bancos: a cobertura, o vidro de trás e os assentos na cor do time
  for (const [x, cs] of [[BANCOS.h, casa], [BANCOS.a, fora]] as const) {
    const N = 10, a = x - N * V / 2 - 0.15, b = x + N * V / 2 + 0.15, z = BANCOS.z, time = cor(cs[0]);
    g.caixa(a, 0, z - 1.05, b, 0.1, z + 0.25, cor("#59625f")); g.quad([a, 0.1, z - 0.95], [b, 0.1, z - 0.95], [b, 1.95, z - 0.95], [a, 1.95, z - 0.95], cor("#4a5a5e")); g.caixa(a - 0.1, 1.95, z - 1.1, b + 0.1, 2.1, z + 0.2, time);
    for (const l of [a, b]) g.quad([l, 0.1, z - 0.95], [l, 0.1, z - 0.13], [l, 1.95, z - 0.13], [l, 1.95, z - 0.95], cor("#5c6d72"));
    for (let i = 0; i < N; i++) {
      const c = a + 0.15 + V * (i + 0.5); g.caixa(c - 0.29, 0.1, z - 0.8, c + 0.29, 0.5, z - 0.3, time.clone().multiplyScalar(0.8)); g.caixa(c - 0.29, 0.5, z - 0.9, c + 0.29, 1.05, z - 0.77, time.clone().multiplyScalar(0.7));
    }
  }
  // as bandeirinhas de escanteio
  for (const x of [0, W]) for (const z of [0, H]) { g.caixa(x - 0.03, 0, z - 0.03, x + 0.03, 1.5, z + 0.03, claro); const s = x ? -1 : 1; for (const [a, b] of [[0, 0.46 * s], [0.46 * s, 0]]) g.quad([x + a, 1.15, z], [x + b, 1.15, z], [x + b, 1.48, z], [x + a, 1.48, z], cor("#e8442e")); }
  // o muro e a grade na frente da torcida
  g.quad([-12, 0, MURO], [W + 12, 0, MURO], [W + 12, 1.3, MURO], [-12, 1.3, MURO], cor("#39443f")); g.quad([-12, 1.3, MURO + 0.02], [W + 12, 1.3, MURO + 0.02], [W + 12, 1.42, MURO + 0.02], [-12, 1.42, MURO + 0.02], aro);
  return g.geometria();
}
/** os reservas do banco em x: sentados ou, com um gol do time deles, de pé na frente dele, de braços para cima */
function reservas(x: number, cs: readonly string[], casa: boolean, dePe: boolean) {
  const g = new Pecas(), cor = (c: string) => new Color(c), N = 10, a = x - N * V / 2 - 0.15, z = BANCOS.z, colete = cor(cs[1] ?? "#dddddd").lerp(cor("#e6e04a"), 0.35), escuro = cor("#1b2422"), claro = cor("#e8ece9"), peles = ["#f0c5a2", "#c98e62", "#7f4f31", "#a86f47", "#5c3825"].map(cor);
  for (let i = 0; i < N; i++) {
    if (i === 6) continue; const c = a + 0.15 + V * (i + 0.5), pele = peles[(i * 3 + (casa ? 0 : 2)) % 5], dois = [-0.095, 0.095]; g.fase = i * 1.7;
    if (dePe) {
      const q = z + 1.5 + (i * 7 % 3) * 0.28; g.caixa(c - 0.2, 0.84, q - 0.12, c + 0.2, 1.48, q + 0.12, colete); g.caixa(c - 0.1, 1.52, q - 0.1, c + 0.1, 1.76, q + 0.1, pele); g.caixa(c - 0.11, 1.7, q - 0.13, c + 0.11, 1.81, q + 0.09, escuro);
      for (const l of dois) { g.caixa(c + l - 0.07, 0.48, q - 0.1, c + l + 0.07, 0.84, q + 0.1, escuro); g.caixa(c + l - 0.06, 0.09, q - 0.05, c + l + 0.06, 0.48, q + 0.05, pele); g.caixa(c + l - 0.065, 0, q - 0.08, c + l + 0.065, 0.09, q + 0.14, claro); const o = l * 2.6; g.caixa(c + o - 0.05, 1.36, q - 0.05, c + o + 0.05, 1.98, q + 0.05, pele); }
      continue;
    }
    g.caixa(c - 0.18, 0.5, z - 0.76, c + 0.18, 1.07, z - 0.53, colete); g.caixa(c - 0.17, 0.51, z - 0.53, c + 0.17, 0.66, z - 0.13, escuro); for (const l of dois) { g.caixa(c + l - 0.06, 0.19, z - 0.21, c + l + 0.06, 0.51, z - 0.13, pele); g.caixa(c + l - 0.065, 0.1, z - 0.23, c + l + 0.065, 0.19, z - 0.05, claro); } g.caixa(c - 0.1, 1.09, z - 0.75, c + 0.1, 1.32, z - 0.55, pele); g.caixa(c - 0.11, 1.26, z - 0.78, c + 0.11, 1.37, z - 0.56, escuro);
  }
  return g.geometria(true);
}
// a arquibancada em degraus: cada fila um pouco atrás e acima da outra. ALTO: a tira de gente; LUGAR: a largura de cada um
const FILAS = 26, SOBE = 0.68, RECUA = 0.86, ALTO = 0.95, LUGAR = 0.62;
/** um lado dela, de a a b no chão e subindo para trás (nx, nz): cada fila é uma tira de gente em pé, com uma beirada em cima. Num gol, ela pula em
 *  ondas: cada punhado de gente na sua hora */
function arquibancada(ax: number, az: number, bx: number, bz: number, nx: number, nz: number) {
  const g = new Pecas(), L = Math.hypot(bx - ax, bz - az), todos = L / LUGAR, branco = new Color(1, 1, 1);
  for (let f = 0; f < FILAS; f++) {
    const x = nx * RECUA * f, z = nz * RECUA * f, y = 1.05 + SOBE * f, v = f % TORCIDA.filas / TORCIDA.filas, e = 0.35 / 192, d = (f * 7 % 24) / 24, luz = branco.clone().multiplyScalar(1 - f * 0.008);
    for (let p = 0, k = f; p < todos; k++) {
      const n = Math.min(todos, p + 4 + (k * 5 + f) % 4), [q, r] = [p / todos, n / todos], X = (w: number) => ax + (bx - ax) * w + x, Z = (w: number) => az + (bz - az) * w + z, u = d + p / TORCIDA.pessoas, w = d + n / TORCIDA.pessoas; g.fase = p * 0.16 + f * 0.5 + (k * 13 + f * 7) % 10 * 0.16;
      g.quad([X(q), y, Z(q)], [X(r), y, Z(r)], [X(r), y + ALTO, Z(r)], [X(q), y + ALTO, Z(q)], luz, [u, v + e, w, v + e, w, v + 1 / TORCIDA.filas - e, u, v + 1 / TORCIDA.filas - e]); p = n;
    }
  }
  return g.geometria(true);
}
/** quem pula: cada canto sobe e desce na hora dele (fase), conta feita na placa de vídeo */
function pulam(m: MeshLambertMaterial, alto: number) {
  const pulo = {value: 0}, tempo = {value: 0};
  m.onBeforeCompile = s => { s.uniforms.uPulo = pulo; s.uniforms.uTempo = tempo; s.vertexShader = "attribute float fase;\nuniform float uPulo;\nuniform float uTempo;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  transformed.y += uPulo * abs(sin(uTempo * 5.2 - fase));"); }; m.customProgramCacheKey = () => "pulam";
  return (k: number, t: number) => { pulo.value = k * alto; tempo.value = t % 600; };
}
// as escadas entre os setores da arquibancada do fundo, e o que há atrás dela
function escadas() {
  const g = new Pecas(), c = new Color("#6f7a76"), t = new Color("#1a2422"), topo = 1.05 + SOBE * FILAS + 0.5, z = MURO - RECUA * FILAS;
  for (let x = 5; x < W; x += 12.8) for (let f = 0; f < FILAS; f++) { const k = MURO - RECUA * f + 0.03, y = 1.05 + SOBE * f, L = 1.1; g.quad([x, y, k], [x + L, y, k], [x + L, y + SOBE, k], [x, y + SOBE, k], c); g.quad([x, y + SOBE, k], [x + L, y + SOBE, k], [x + L, y + SOBE, k - RECUA], [x, y + SOBE, k - RECUA], c.clone().multiplyScalar(1.25)); }
  g.quad([-60, 0, z], [160, 0, z], [160, topo + 14, z], [-60, topo + 14, z], t); return g.geometria();
}
export interface Arena {
  grupo: Group;
  /** a torcida e o banco de cada time: o quanto vibram (0 a 1), no instante t (s) */
  vibra(h: number, a: number, t: number): void;
  livrar(): void;
}
/** tudo o que fica em volta do jogo */
export function criarArena(torcida: {h: readonly string[]; a: readonly string[]}): Arena {
  const grupo = new Group(), livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; };
  const cor = guarda(new MeshLambertMaterial({vertexColors: true})), chao = new Mesh(guarda(gramado()), guarda(new MeshLambertMaterial({vertexColors: true, map: guarda(pintarGrama())}))), volta = new Mesh(guarda(pecas(torcida.h, torcida.a)), cor);
  chao.receiveShadow = true; volta.castShadow = volta.receiveShadow = true; grupo.add(chao, volta, new Mesh(guarda(escadas()), cor));
  // a torcida: a do mandante em quase tudo, a do visitante num canto. A do lado de cá só aparece no replay, visto de trás do gol
  const deCasa = guarda(new MeshLambertMaterial({vertexColors: true, map: guarda(pintarTorcida(torcida.h))})), deFora = guarda(new MeshLambertMaterial({vertexColors: true, map: guarda(pintarTorcida(torcida.a))}));
  for (const [g, m] of [[arquibancada(-12, MURO, 76, MURO, 0, -1), deCasa], [arquibancada(76, MURO, W + 12, MURO, 0, -1), deFora], [arquibancada(-9.5, H + 6, -9.5, MURO, -1, 0), deCasa], [arquibancada(W + 9.5, MURO, W + 9.5, H + 6, 1, 0), deFora], [arquibancada(W + 12, H + 8.5, -12, H + 8.5, 0, 1), deCasa]] as const) grupo.add(new Mesh(guarda(g), m));
  // os reservas de cada time, sentados e de pé: aparece um ou o outro
  const banco = (x: number, cs: readonly string[], casa: boolean) => {
    const m = guarda(new MeshLambertMaterial({vertexColors: true})), [sentados, dePe] = [false, true].map(p => { const o = new Mesh(guarda(reservas(x, cs, casa, p)), m); o.castShadow = true; o.visible = !p; grupo.add(o); return o; }), pula = pulam(m, 0.16);
    return (k: number, t: number) => { const sobe = suave((k - 0.15) / 0.5); sentados.visible = sobe === 0; dePe.visible = sobe > 0; dePe.scale.y = 0.72 + 0.28 * sobe; dePe.position.z = -1.5 * (1 - sobe); pula(sobe, t); };
  };
  const lados = {h: [pulam(deCasa, 0.3), banco(BANCOS.h, torcida.h, true)], a: [pulam(deFora, 0.3), banco(BANCOS.a, torcida.a, false)]};
  return {grupo, vibra(h, a, t) { for (const f of lados.h) f(h, t); for (const f of lados.a) f(a, t); }, livrar() { for (const l of livres) l.dispose(); }};
}

/** um ponto no radar: onde está no campo, a cor e o tamanho */
export interface NoRadar {x: number; z: number; cor: Color; raio: number}
/** o radar: o campo pequeno, visto de cima, com quem está nele. É filho da câmera; larg: a largura dele, a 10 da câmera */
export function criarRadar(larg: number, vagas = 50) {
  const e = larg / (W + 6), grupo = new Group(), fundo = new Pecas(), X = (x: number) => (x - W / 2) * e, Y = (z: number) => (MEIO - z) * e, claro = new Color("#dff0e2");
  const ret = (x0: number, z0: number, x1: number, z1: number, cor: Color) => fundo.quad([X(x0), Y(z1), 0], [X(x1), Y(z1), 0], [X(x1), Y(z0), 0], [X(x0), Y(z0), 0], cor), lin = (x0: number, z0: number, x1: number, z1: number) => ret(x0 - 0.45, z0 - 0.45, x1 + 0.45, z1 + 0.45, claro);
  ret(-3, -3, W + 3, H + 3, new Color("#0c2417")); const {area: [ax, ay], raio} = CAMPINHO, a0 = MEIO - ay / 2, a1 = MEIO + ay / 2;
  lin(0, 0, W, 0); lin(0, H, W, H); lin(0, 0, 0, H); lin(W, 0, W, H); lin(W / 2, 0, W / 2, H); for (const [x0, x1] of [[0, ax], [W - ax, W]]) { lin(x0, a0, x1, a0); lin(x0, a1, x1, a1); const d = x0 ? x0 : x1; lin(d, a0, d, a1); }
  const G = 40, no = (r: number, k: number): [number, number, number] => [r * e * Math.cos(k * 2 * Math.PI / G), r * e * Math.sin(k * 2 * Math.PI / G), 0];  // o círculo central
  for (let k = 0; k < G; k++) fundo.quad(no(raio - 0.45, k), no(raio + 0.45, k), no(raio + 0.45, k + 1), no(raio - 0.45, k + 1), claro);
  // cada ponto é um octógono; os que não estão em uso ficam sem tamanho
  const L = 8, CO = Array.from({length: L + 1}, (_, k) => Math.cos(k * Math.PI * 2 / L)), SE = Array.from({length: L + 1}, (_, k) => Math.sin(k * Math.PI * 2 / L)), pos = new Float32BufferAttribute(new Float32Array(vagas * L * 9), 3), cor = new Float32BufferAttribute(new Float32Array(vagas * L * 9), 3), pontos = new BufferGeometry(); pos.setUsage(DynamicDrawUsage); cor.setUsage(DynamicDrawUsage); pontos.setAttribute("position", pos); pontos.setAttribute("color", cor);
  const gF = fundo.geometria(), mF = new MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false}), mP = new MeshBasicMaterial({vertexColors: true, transparent: true, depthTest: false, depthWrite: false});
  const a = new Mesh(gF, mF), b = new Mesh(pontos, mP); a.renderOrder = 20; b.renderOrder = 21; a.frustumCulled = b.frustumCulled = false; grupo.add(a, b);
  return {grupo, alt: (H + 6) * e,
    /** os times trocaram de lado: os pontos giram meia-volta */
    gira(virado: boolean) { b.rotation.z = virado ? Math.PI : 0; },
    mostra(l: readonly NoRadar[]) {
      const p = pos.array as Float32Array, c = cor.array as Float32Array, n = Math.min(l.length, vagas); p.fill(0, n * L * 9);
      for (let i = 0; i < n; i++) {
        const q = l[i], x = X(Math.max(0, Math.min(W, q.x))), y = Y(Math.max(0, Math.min(H, q.z))), r = q.raio * e, {r: R, g, b} = q.cor;
        for (let k = 0, o = i * L * 9; k < L; k++, o += 9) { p[o] = x; p[o + 1] = y; p[o + 3] = x + r * CO[k]; p[o + 4] = y + r * SE[k]; p[o + 6] = x + r * CO[k + 1]; p[o + 7] = y + r * SE[k + 1]; for (let v = o; v < o + 9; v += 3) { c[v] = R; c[v + 1] = g; c[v + 2] = b; } }
      }
      pos.needsUpdate = cor.needsUpdate = true;
    },
    livrar() { gF.dispose(); mF.dispose(); mP.dispose(); pontos.dispose(); }};
}
