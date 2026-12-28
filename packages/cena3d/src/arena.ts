// O que fica em volta do jogo no campinho ao vivo: o gramado, as placas, os bancos de reservas, as bandeirinhas, a
// arquibancada com a torcida e o radar (o campo visto de cima, pequeno, no canto da tela). Cada coisa é uma malha só, com a
// cor em cada ponto, para a placa de vídeo desenhar tudo em poucas chamadas.
import {BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial} from "three";
import {CAMPINHO} from "@jogo/motor/campo";
import {TORCIDA, pintarGrama, pintarTorcida} from "./camisa.ts";
import {Chao} from "./estadio.ts";

const {larg: W, alt: H} = CAMPINHO, MEIO = H / 2;
type V3 = readonly [number, number, number];
/** os bancos: o meio de cada um (x), do mandante e do visitante, e a que distância da lateral do fundo eles ficam (z) */
export const BANCOS = {h: 39, a: 61, z: -5.6} as const;

/** uma malha de quadriláteros, cada um com a sua cor */
class Pecas {
  p: number[] = []; n: number[] = []; c: number[] = []; uv: number[] = [];
  /** os cantos em volta, vistos de frente no sentido anti-horário */
  quad(a: V3, b: V3, c: V3, d: V3, cor: Color, uv: number[] = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, q = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(cor.r, cor.g, cor.b); this.uv.push(uv[i * 2], uv[i * 2 + 1]); }
  }
  /** uma caixa, sem o fundo */
  caixa(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cor: Color) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cor); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cor);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cor); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cor); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], cor);
  }
  geometria() {
    const g = new BufferGeometry(); for (const [k, v, t] of [["position", this.p, 3], ["normal", this.n, 3], ["color", this.c, 3], ["uv", this.uv, 2]] as const) g.setAttribute(k, new Float32BufferAttribute(v, t));
    return g;
  }
}

/** o gramado: as faixas do corte nos dois sentidos, a beirada, e as linhas */
function gramado() {
  const c = new Chao(0.13, "#eef5ea"), A = new Color("#479f4b"), B = new Color("#3b8f43"), F = new Color("#33793c"), fora = new Color("#5b6460"), {area: [ax, ay], pequena: [px, py], marca, raio} = CAMPINHO, k = new Color();
  c.ret(-60, -50, 160, -9, 0, fora); c.ret(-60, H + 3.5, 160, H + 40, 0, F); c.ret(-60, -9, -3.5, H + 3.5, 0, F); c.ret(W + 3.5, -9, 160, H + 3.5, 0, F); c.ret(-3.5, -9, W + 3.5, -3.5, 0, F);
  // 18 faixas ao comprido, com o corte cruzado bem mais fraco
  const N = 18, T = 8;
  for (let i = 0; i < N; i++) for (let j = 0; j < T; j++) {
    const a = i ? i * W / N : -3.5, b = i < N - 1 ? (i + 1) * W / N : W + 3.5, d = j ? j * H / T : -3.5, e = j < T - 1 ? (j + 1) * H / T : H + 3.5;
    c.ret(a, d, b, e, 0, k.copy(i % 2 ? A : B).multiplyScalar(j % 2 ? 1.035 : 0.975).clone());
  }
  c.lin(0, 0, W, 0); c.lin(0, H, W, H); c.lin(0, 0, 0, H); c.lin(W, 0, W, H); c.lin(W / 2, 0, W / 2, H); c.arco(W / 2, MEIO, raio, 0, 2 * Math.PI); c.arco(W / 2, MEIO, 0.3, 0, 2 * Math.PI);
  const ab = Math.acos((ax - marca) / raio);
  for (const [X, s] of [[(v: number) => v, 1], [(v: number) => W - v, -1]] as const) {
    for (const [d, l] of [[ax, ay], [px, py]] as const) { c.lin(X(0), MEIO - l / 2, X(d), MEIO - l / 2); c.lin(X(0), MEIO + l / 2, X(d), MEIO + l / 2); c.lin(X(d), MEIO - l / 2, X(d), MEIO + l / 2); }
    c.arco(X(marca), MEIO, 0.26, 0, 2 * Math.PI); if (s > 0) c.arco(X(marca), MEIO, raio, -ab, ab); else c.arco(X(marca), MEIO, raio, Math.PI - ab, Math.PI + ab);
  }
  c.arco(0, 0, 1.3, 0, Math.PI / 2); c.arco(W, 0, 1.3, Math.PI / 2, Math.PI); c.arco(0, H, 1.3, -Math.PI / 2, 0); c.arco(W, H, 1.3, Math.PI, 1.5 * Math.PI);
  // a área técnica, em frente a cada banco
  for (const x of [BANCOS.h, BANCOS.a]) { const a = x - 8, b = x + 8; for (let q = a; q < b - 0.5; q += 2) c.lin(q, -1.6, q + 1.1, -1.6); for (const l of [a, b]) c.lin(l, -3.4, l, -1.6); }
  return c.geometria();
}
/** as placas em volta do campo (com um vão no fundo, na frente dos bancos), os bancos com os reservas, as bandeirinhas e o
 *  muro da arquibancada; cores: as do mandante e as do visitante */
function pecas(casa: readonly string[], fora: readonly string[]) {
  const g = new Pecas(), cor = (c: string) => new Color(c), [c1, c2] = [cor(casa[0]), cor(casa[1] ?? casa[0])], escuro = cor("#1b2422"), claro = cor("#e8ece9"), aro = cor("#cfd6d3");
  // uma placa, de a até b, de frente para o campo: o fundo numa cor e três faixas inclinadas na outra
  const placa = (a: readonly [number, number], b: readonly [number, number], i: number) => {
    const [f, l] = i % 3 === 2 ? [escuro, i % 2 ? c1 : c2] : i % 2 ? [c2, c1] : [c1, c2], h = 1.55, e = (k: number, y: number, s = 0): V3 => { const dx = b[0] - a[0], dz = b[1] - a[1], c = Math.hypot(dx, dz); return [a[0] + dx * k - dz / c * s, y, a[1] + dz * k + dx / c * s]; };
    g.quad(e(0, 0), e(1, 0), e(1, h), e(0, h), f); g.quad(e(0, h), e(1, h), e(1, h, -0.3), e(0, h, -0.3), aro);
    for (const k of [0.36, 0.47, 0.58]) g.quad(e(k - 0.035, 0.3, 0.03), e(k + 0.025, 0.3, 0.03), e(k + 0.065, h - 0.3, 0.03), e(k + 0.005, h - 0.3, 0.03), l);
  };
  let n = 0; const fundo = -4.6;
  for (const [x0, x1] of [[-6, 28], [72, 106]]) for (let x = x0; x < x1 - 1; x += 8.5) placa([x + 0.1, fundo], [x + 8.4, fundo], n++);
  for (let z = 60; z > -4; z -= 8.6) { placa([-7.5, z], [-7.5, z - 8.4], n); placa([W + 7.5, z - 8.4], [W + 7.5, z], n++); }
  // os bancos: a cobertura, o vidro de trás, os assentos na cor do time e os reservas sentados
  for (const [x, cs] of [[BANCOS.h, casa], [BANCOS.a, fora]] as const) {
    const a = x - 7.5, b = x + 7.5, z = BANCOS.z, time = cor(cs[0]), colete = cor(cs[1] ?? "#dddddd").lerp(cor("#e6e04a"), 0.35), peles = ["#f0c5a2", "#c98e62", "#7f4f31", "#a86f47", "#5c3825"].map(cor);
    g.caixa(a, 0, z - 2.4, b, 0.25, z + 0.6, cor("#59625f")); g.quad([a, 0.25, z - 2.2], [b, 0.25, z - 2.2], [b, 4.4, z - 2.2], [a, 4.4, z - 2.2], cor("#4a5a5e")); g.caixa(a - 0.2, 4.4, z - 2.5, b + 0.2, 4.75, z + 0.5, time);
    for (const l of [a, b]) g.quad([l, 0.25, z - 2.2], [l, 0.25, z - 0.3], [l, 4.4, z - 0.3], [l, 4.4, z - 2.2], cor("#5c6d72"));
    for (let i = 0; i < 7; i++) {
      const c = a + 1.1 + i * 2.13; g.caixa(c - 0.7, 0.25, z - 1.9, c + 0.7, 1.2, z - 0.7, time.clone().multiplyScalar(0.8)); g.caixa(c - 0.7, 1.2, z - 2.1, c + 0.7, 2.5, z - 1.8, time.clone().multiplyScalar(0.7));
      if (i === 5) continue; const pele = peles[(i * 3 + (cs === casa ? 0 : 2)) % 5];
      g.caixa(c - 0.42, 1.2, z - 1.8, c + 0.42, 2.55, z - 1.25, colete); g.caixa(c - 0.4, 1.21, z - 1.25, c + 0.4, 1.56, z - 0.3, escuro); for (const l of [-0.22, 0.22]) { g.caixa(c + l - 0.14, 0.45, z - 0.5, c + l + 0.14, 1.21, z - 0.3, pele); g.caixa(c + l - 0.15, 0.25, z - 0.55, c + l + 0.15, 0.45, z - 0.12, claro); } g.caixa(c - 0.24, 2.6, z - 1.78, c + 0.24, 3.15, z - 1.3, pele); g.caixa(c - 0.26, 3.0, z - 1.84, c + 0.26, 3.25, z - 1.32, escuro);
    }
  }
  // as bandeirinhas de escanteio
  for (const x of [0, W]) for (const z of [0, H]) { g.caixa(x - 0.06, 0, z - 0.06, x + 0.06, 3.1, z + 0.06, claro); const s = x ? -1 : 1; for (const [a, b] of [[0, s], [s, 0]]) g.quad([x + a, 2.35, z], [x + b, 2.35, z], [x + b, 3.05, z], [x + a, 3.05, z], cor("#e8442e")); }
  // o muro e a grade na frente da torcida
  g.quad([-12, 0, -9], [W + 12, 0, -9], [W + 12, 2.2, -9], [-12, 2.2, -9], cor("#39443f")); g.quad([-12, 2.2, -8.98], [W + 12, 2.2, -8.98], [W + 12, 2.45, -8.98], [-12, 2.45, -8.98], aro);
  return g.geometria();
}
// a arquibancada em degraus: 16 filas, cada uma um pouco atrás e acima da outra
const FILAS = 16, SOBE = 1.42, RECUA = 1.8, ALTO = 1.95;
/** um lado dela, de a a b no chão e subindo para trás (nx, nz): cada fila é uma tira de gente em pé, com uma beirada em cima */
function arquibancada(ax: number, az: number, bx: number, bz: number, nx: number, nz: number) {
  const g = new Pecas(), u = Math.hypot(bx - ax, bz - az) / (TORCIDA.pessoas * 1.28), branco = new Color(1, 1, 1);
  for (let f = 0; f < FILAS; f++) {
    const x = nx * RECUA * f, z = nz * RECUA * f, y = 1.7 + SOBE * f, v = f % TORCIDA.filas / TORCIDA.filas, e = 0.35 / 192, d = (f * 7 % 24) / 24, luz = branco.clone().multiplyScalar(1 - f * 0.012);
    g.quad([ax + x, y, az + z], [bx + x, y, bz + z], [bx + x, y + ALTO, bz + z], [ax + x, y + ALTO, az + z], luz, [d, v + e, d + u, v + e, d + u, v + 1 / TORCIDA.filas - e, d, v + 1 / TORCIDA.filas - e]);
  }
  return g.geometria();
}
// as escadas entre os setores da arquibancada do fundo, e o que há atrás dela
function escadas() {
  const g = new Pecas(), c = new Color("#6f7a76"), t = new Color("#1a2422"), topo = 1.7 + SOBE * FILAS + 1, z = -9 - RECUA * FILAS;
  for (let x = 5; x < W; x += 18) for (let f = 0; f < FILAS; f++) { const k = -9 - RECUA * f + 0.05, y = 1.7 + SOBE * f; g.quad([x, y, k], [x + 1.7, y, k], [x + 1.7, y + SOBE, k], [x, y + SOBE, k], c); g.quad([x, y + SOBE, k], [x + 1.7, y + SOBE, k], [x + 1.7, y + SOBE, k - RECUA], [x, y + SOBE, k - RECUA], c.clone().multiplyScalar(1.25)); }
  g.quad([-60, 0, z], [160, 0, z], [160, topo + 14, z], [-60, topo + 14, z], t); return g.geometria();
}
/** tudo o que não se mexe: o grupo para pôr na cena e o que soltar depois */
export function criarArena(torcida: {h: readonly string[]; a: readonly string[]}): {grupo: Group; livrar(): void} {
  const grupo = new Group(), livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; };
  const cor = guarda(new MeshLambertMaterial({vertexColors: true})), chao = new Mesh(guarda(gramado()), guarda(new MeshLambertMaterial({vertexColors: true, map: guarda(pintarGrama())}))), volta = new Mesh(guarda(pecas(torcida.h, torcida.a)), cor);
  chao.receiveShadow = true; volta.castShadow = volta.receiveShadow = true; grupo.add(chao, volta, new Mesh(guarda(escadas()), cor));
  // a torcida: a do mandante em quase tudo, a do visitante num canto
  const deCasa = guarda(new MeshLambertMaterial({vertexColors: true, map: guarda(pintarTorcida(torcida.h))})), deFora = guarda(new MeshLambertMaterial({vertexColors: true, map: guarda(pintarTorcida(torcida.a))}));
  for (const [g, m] of [[arquibancada(-12, -9, 76, -9, 0, -1), deCasa], [arquibancada(76, -9, W + 12, -9, 0, -1), deFora], [arquibancada(-11, H + 6, -11, -9, -1, 0), deCasa], [arquibancada(W + 11, -9, W + 11, H + 6, 1, 0), deFora]] as const) grupo.add(new Mesh(guarda(g), m));
  return {grupo, livrar() { for (const l of livres) l.dispose(); }};
}

/** um ponto no radar: onde está no campo, a cor e o tamanho */
export interface NoRadar {x: number; z: number; cor: Color; raio: number}
/** o radar: o campo pequeno, visto de cima, com quem está nele. É filho da câmera; larg: a largura dele, a 10 da câmera */
export function criarRadar(larg: number, vagas = 50) {
  const e = larg / (W + 6), grupo = new Group(), fundo = new Pecas(), X = (x: number) => (x - W / 2) * e, Y = (z: number) => (MEIO - z) * e, claro = new Color("#dff0e2");
  const ret = (x0: number, z0: number, x1: number, z1: number, cor: Color) => fundo.quad([X(x0), Y(z1), 0], [X(x1), Y(z1), 0], [X(x1), Y(z0), 0], [X(x0), Y(z0), 0], cor), lin = (x0: number, z0: number, x1: number, z1: number) => ret(x0 - 0.45, z0 - 0.45, x1 + 0.45, z1 + 0.45, claro);
  ret(-3, -3, W + 3, H + 3, new Color("#0c2417")); const {area: [ax, ay]} = CAMPINHO, a0 = MEIO - ay / 2, a1 = MEIO + ay / 2;
  lin(0, 0, W, 0); lin(0, H, W, H); lin(0, 0, 0, H); lin(W, 0, W, H); lin(W / 2, 0, W / 2, H); for (const [x0, x1] of [[0, ax], [W - ax, W]]) { lin(x0, a0, x1, a0); lin(x0, a1, x1, a1); const d = x0 ? x0 : x1; lin(d, a0, d, a1); }
  // cada ponto é um octógono; os que não estão em uso ficam sem tamanho
  const L = 8, pos = new Float32BufferAttribute(new Float32Array(vagas * L * 9), 3), cor = new Float32BufferAttribute(new Float32Array(vagas * L * 9), 3), pontos = new BufferGeometry(); pos.setUsage(DynamicDrawUsage); cor.setUsage(DynamicDrawUsage); pontos.setAttribute("position", pos); pontos.setAttribute("color", cor);
  const gF = fundo.geometria(), mF = new MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false}), mP = new MeshBasicMaterial({vertexColors: true, transparent: true, depthTest: false, depthWrite: false});
  const a = new Mesh(gF, mF), b = new Mesh(pontos, mP); a.renderOrder = 20; b.renderOrder = 21; a.frustumCulled = b.frustumCulled = false; grupo.add(a, b);
  return {grupo, alt: (H + 6) * e,
    mostra(l: readonly NoRadar[]) {
      const p = pos.array as Float32Array, c = cor.array as Float32Array; p.fill(0);
      l.slice(0, vagas).forEach((q, i) => {
        const x = X(Math.max(0, Math.min(W, q.x))), y = Y(Math.max(0, Math.min(H, q.z))), r = q.raio * e;
        for (let k = 0; k < L; k++) { const o = (i * L + k) * 9, f = (n: number) => n * Math.PI * 2 / L; p[o] = x; p[o + 1] = y; p[o + 3] = x + r * Math.cos(f(k)); p[o + 4] = y + r * Math.sin(f(k)); p[o + 6] = x + r * Math.cos(f(k + 1)); p[o + 7] = y + r * Math.sin(f(k + 1)); for (let v = 0; v < 3; v++) { c[o + v * 3] = q.cor.r; c[o + v * 3 + 1] = q.cor.g; c[o + v * 3 + 2] = q.cor.b; } }
      });
      pos.needsUpdate = cor.needsUpdate = true;
    },
    livrar() { gF.dispose(); mF.dispose(); mP.dispose(); pontos.dispose(); }};
}
