// O voo da bola em 3D. Até o último toque antes do lance, ela segue o roteiro do motor. Dali em diante, o chute é uma curva
// só, que continua depois da linha do gol na mesma direção e velocidade: a rede cede, a segura e a devolve devagar, e ela
// escorre pelo pano, cai e rola até parar (quem mexe o pano é rede.ts); na trave e na mão do goleiro, sai dali e quica; para
// fora, segue até as placas. No roteiro, feito para a vista de cima, a bola muda de rumo ao cruzar a linha.
import {GRAVIDADE, quadroEm, rolando, type Roteiro} from "@jogo/motor/replay";
import {suave} from "./postura.ts";
import type {MedidasGol, P3} from "./rede.ts";

export interface Voo {
  /** onde está a bola no instante t (0 a 1): x, z (o y do motor) e a altura do centro dela, em unidades do campo */
  bola(t: number): P3;
  /** onde e quando a bola bate na rede; null se não bate */
  impacto: {p: P3; t: number} | null;
  /** num lançamento ou cruzamento, onde a bola vai cair (x, z) e quanto do caminho ela já fez (0 a 1); null: não é um */
  destino(t: number): [x: number, z: number, feito: number] | null;
  /** o pé que dá o efeito da bola que sai no instante t: 1, o direito (ela fecha para a esquerda); 0, o esquerdo; null: ela vai reta */
  efeito(t: number): 0 | 1 | null;
  /** o instante do último toque antes do lance */
  chute: number;
  /** o raio da bola */
  raio: number;
}
// a gravidade é a do roteiro; quanto a bola perde ao quicar e ao rolar
const G = GRAVIDADE, QUICA = 0.55, ATRITO = 0.9, PLACA = -10.7, PELO_ALTO = 0.36;
// a rede é uma mola frouxa: um chute de 25 m/s a leva quase 1 m para trás, num décimo de segundo. MOLA: a pressa dela (1/s);
// FREIO: o quanto segura a bola que a empurra; VOLTA: o quanto ela demora para voltar ao lugar, sem atirar a bola; ROCA: o atrito do pano (1/s)
const MOLA = 13, FREIO = 0.6, VOLTA = 5, ROCA = 4, PRESO = 0.12;
/** alto: quantas unidades vale h = 1 no roteiro; rb: o raio da bola */
export function criarVoo(rot: Roteiro, gol: MedidasGol, alto: number, rb: number): Voo {
  // no voleio, a bola já caiu até a altura que o pé alcança
  const chute = Math.max(0, ...rot.toques.filter(q => q < rot.tGol - 1e-3)); if (rot.jogada.includes("x:vol")) rot = {...rot, bola: rot.bola.map(p => Math.abs(p[0] - chute) < 2e-4 && p[3] > PELO_ALTO ? [p[0], p[1], p[2], PELO_ALTO] : p)};
  // o gol, no canto de verdade: o roteiro a deixa mais longe da trave, para o desenho visto de cima
  const {canto, gx} = rot; if (canto != null) rot = {...rot, bola: rot.bola.map(p => p[0] > chute && p[0] <= rot.tGol + 1e-4 ? [p[0], p[1] + (canto - gx) * (p[0] - chute) / (rot.tGol - chute), p[2], p[3]] : p)};
  const s1 = rot.dur / 1000, tg = rot.tGol, noRoteiro = (t: number): P3 => { const q = quadroEm(rot, t).bola; return [q[0], q[1], q[2] * alto + rb]; }, fim = rot.fim ?? "gol", tk = rot.quica ?? chute, B = rot.bola;
  // o chute no roteiro: uma reta, ou uma parábola em pedaços; os três pontos dão a curva inteira
  const i0 = Math.max(0, B.findIndex(p => p[0] >= tk - 2e-4)), i1 = Math.max(i0 + 1, B.findIndex(p => p[0] >= tg - 2e-4)), a = B[i0], b = B[i1] ?? B[B.length - 1], n = i1 - i0, m = n > 1 ? B[i0 + (n >> 1)] : null, t0 = a[0], T = Math.max(1e-4, b[0] - t0), sm = m ? (m[0] - t0) / T : 0.5;
  const curva = (k: 1 | 2 | 3) => { const c0 = a[k], c1 = b[k], cm = m ? m[k] : (c0 + c1) / 2, q = (cm - c0 - (c1 - c0) * sm) / (sm * sm - sm); return [c0, c1 - c0 - q, q]; };
  const cx = curva(1), cz = curva(2), ch = curva(3).map(v => v * alto);
  // no travessão: na altura dele
  if (fim === "trave" && rot.alto) ch[1] += gol.alt - rb * 0.6 - (ch[0] + ch[1] + ch[2]) - rb;
  const val = (c: number[], s: number) => c[0] + c[1] * s + c[2] * s * s, der = (c: number[], s: number) => (c[1] + 2 * c[2] * s) / (T * s1);
  // depois do lance, passo a passo
  const dt = 1 / 240, N = Math.ceil((1 - tg) * s1 / dt) + 1, X = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N);
  let x = val(cx, 1), z = val(cz, 1), h = Math.max(0, val(ch, 1)) + rb, vx = der(cx, 1), vz = der(cz, 1), vh = h <= rb + 0.02 && ch[1] <= 0.01 ? 0 : der(ch, 1), impacto: Voo["impacto"] = null;
  if (fim === "def" || fim === "trave" || fim === "linha") {
    // bate e volta: a direção é a do roteiro; a altura, a de uma bola que sobe um pouco e quica
    const r = B[B.length - 1], tr = B.find(p => p[0] > b[0] + 0.02 / s1 && p[2] > b[2] + 1) ?? r, d = Math.max(0.2, (tr[0] - b[0]) * s1); vx = (tr[1] - x) / d; vz = Math.max(2, (tr[2] - z) / d); vh = fim === "trave" ? (rot.alto ? 1.8 : 3.2) : 4.4;
    if (r === b) { vx = 0; vz = 3; }
  }
  // cada pano cede menos perto de onde está preso: nas hastes de trás, no travessão e nas traves (PRESO: quase nada); no chão, a barra corre um pouco
  const solto = (v: number, a: number) => a + (1 - a) * suave(v), segura = (v: number, p: number, cede: number) => { const w = MOLA / cede, volta = -Math.min(1.2 * gol.m, w * p / (2 * VOLTA)); return v > 0 ? Math.max(volta, (v - w * w * p * dt) / (1 + 2 * FREIO * w * dt)) : Math.min(v, volta); };
  // e, ao escorrer para perto de onde o pano é preso, ela é trazida para dentro
  const traz = (p: number, cede: number) => Math.max(0, p - cede * gol.m) * 34 * dt;
  for (let i = 0; i < N; i++) {
    X[i] = x; Z[i] = z; H[i] = h;
    const u = i * dt;
    // o ar e a gravidade; no chão, rola e vai parando
    const noChao = h <= rb + 1e-3 && Math.abs(vh) < 0.6;
    if (noChao) { h = rb; vh = 0; const f = Math.exp(-(impacto ? 2.2 : ATRITO) * dt); vx *= f; vz *= f; } else vh -= G * dt;
    x += vx * dt; z += vz * dt; h += vh * dt;
    if (h < rb) { h = rb; if (vh < -0.6) { vh = -vh * QUICA; vx *= 0.86; vz *= 0.86; } else vh = 0; }
    if (fim === "gol") {
      const lado = Math.min(x - gol.p0, gol.p1 - x), chao = solto((h - rb) / (0.9 * gol.m), 0.6), trave = solto(-z / (0.8 * gol.fundo), PRESO), haste = solto((z + gol.fundo - rb) / (0.8 * gol.m), PRESO), canto = solto((lado - rb) / (0.8 * gol.m), PRESO), pf = rb - gol.fundo - z, pt = z < 0 ? h + rb - gol.alt : 0, s = x < (gol.p0 + gol.p1) / 2 ? -1 : 1, pl = z < 0 ? rb - (s < 0 ? x - gol.p0 : gol.p1 - x) : 0;
      if (pf > 0 || pt > 0 || pl > 0) {
        impacto ??= {p: [x, h, z], t: tg + u / s1}; const f = Math.exp(-ROCA * dt);
        if (pf > 0) { const c = Math.min(chao, canto); vz = -segura(-vz, pf, c); z += traz(pf, c); vx *= f; vh *= f; } if (pt > 0) { const c = Math.min(trave, canto); vh = segura(vh, pt, c); h -= traz(pt, c); vx *= f; vz *= f; } if (pl > 0) { const c = Math.min(chao, trave, haste); vx = s * segura(s * vx, pl, c); x -= s * traz(pl, c); vz *= f; vh *= f; }
      }
    } else if (z < PLACA && Z[i] >= PLACA && h < 1.5 + rb) { z = PLACA; vz = Math.abs(vz) * 0.35; vx *= 0.7; }  // as placas atrás do gol
    if (fim === "fora" && z < -14) { vz = vx = 0; }
  }
  // o passe rasteiro sai mais depressa do pé e perde força até chegar
  const rolos = rot.rolos.map(([p, q]) => { const u = B[p], v = B[q]; return {de: u[0], T: Math.max(1e-4, v[0] - u[0]), u, v}; });
  // antes do último toque, cada bola no ar é também uma curva só: três pontos dela dão a parábola inteira
  const arcos = rot.arcos.filter(([p]) => B[p][0] < t0 - 1e-6).map(([p, q]) => { const u = B[p], v = B[q], w = B[(p + q) >> 1], T = Math.max(1e-4, v[0] - u[0]), s = (w[0] - u[0]) / T; return {de: u[0], T, c: ([1, 2, 3] as const).map(k => { const d = v[k] - u[k], e = (w[k] - u[k] - d * s) / (s * s - s); return [u[k], d - e, e]; })}; });
  const em = (A: Float32Array, t: number) => { const p = Math.max(0, Math.min(N - 1.001, (t - tg) * s1 / dt)), i = Math.floor(p); return A[i] + (A[i + 1] - A[i]) * (p - i); };
  // (o que ela sai da reta, no meio do caminho: a diferença entre a parábola e a corda)
  const pe = (x: number[], z: number[]): 0 | 1 | null => { const dx = x[1] + x[2], dz = z[1] + z[2], d = Math.hypot(dx, dz) || 1, abre = -(x[2] * dz - z[2] * dx) / d / 4; return Math.abs(abre) < 0.15 ? null : abre > 0 ? 0 : 1; };
  return {impacto, chute, raio: rb,
    efeito(t) { if (Math.abs(t - t0) < 0.02 / s1) return pe(cx, cz); const o = arcos.find(o => Math.abs(t - o.de) < 0.02 / s1); return o ? pe(o.c[0], o.c[1]) : null; },
    destino(t) { const o = arcos.find(o => t >= o.de && t <= o.de + o.T); if (!o) return null; const [x, z] = o.c.map(c => val(c, 1)); return Math.hypot(x - o.c[0][0], z - o.c[1][0]) > 20 ? [x, z, (t - o.de) / o.T] : null; },
    bola(t) {
      if (t >= tg) return rot.segura ? noRoteiro(t) : [em(X, t), em(Z, t), em(H, t)];
      if (t > t0) { const s = (t - t0) / T; return [val(cx, s), val(cz, s), Math.max(0, val(ch, s)) + rb]; }
      const o = arcos.find(o => t >= o.de && t <= o.de + o.T); if (o) { const s = (t - o.de) / o.T; return [val(o.c[0], s), val(o.c[1], s), Math.max(0, val(o.c[2], s)) * alto + rb]; }
      const r = rolos.find(r => t >= r.de && t <= r.de + r.T); if (r) { const s = rolando((t - r.de) / r.T); return [r.u[1] + (r.v[1] - r.u[1]) * s, r.u[2] + (r.v[2] - r.u[2]) * s, rb]; }
      return noRoteiro(t);
    }
  };
}
