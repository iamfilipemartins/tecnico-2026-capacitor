// Um lance do motor (um gol, uma grande chance, um pênalti) no meio do jogo que está rolando no campinho. É a mesma cena do replay
// (o roteiro, o elenco, o voo da bola), nas medidas do campinho, com uma diferença: ninguém pula para o lugar dele no roteiro. Cada
// um continua de onde está, na velocidade em que vem e com os pés onde estão, e entra no caminho da cena até a hora de tocar na
// bola; quem não chega a tempo recebe a bola um pouco antes do lugar, e a jogada volta ao roteiro até o gol, que não sai do lugar.
// As contas são feitas nas medidas da cena (x de 0 a 100 na largura, z da linha do gol para o meio) e viradas para as do campinho.
import {CAMPINHO} from "@jogo/motor/campo";
import {CAMPO, type Roteiro} from "@jogo/motor/replay";
import type {Id, Lado} from "@jogo/motor/tipos";
import {MEDIDAS, vooDa} from "./cena.ts";
import type {Queda} from "./chao.ts";
import {continua, elencoAosPoucos, instante, lugarDe, type Elenco, type Toque} from "./elenco.ts";
import {lanceDele, type Maos, type Plano} from "./goleiro.ts";
import type {P3} from "./estadio.ts";
import type {Memoria, Passada} from "./passada.ts";
import {giro, lim, suave, type Postura} from "./postura.ts";

const {larg: W, alt: H} = CAMPINHO, {corpo: E, bola: RB} = MEDIDAS;
/** do campo do roteiro (x de 0 a 100, y a partir da linha do gol) para as medidas do campinho */
export const KX = H / 100, KZ = W / 2 / CAMPO.fundo;
/** quem joga, no campinho: onde está, como vem, os passos dele e a última postura desenhada (null: não apareceu há pouco) */
export interface Posto {x: number; z: number; vx: number; vz: number; dir: number; gira: number; passos: Passada; mem: Memoria | null}
/** o corpo de quem está no lance, nas medidas do campinho */
export interface NoLanceDoCampo {x: number; z: number; dir: number; postura: Postura; alt: number; quadril?: [number, number]; maos?: Maos; solo?: [number, number]}
/** quem volta ao jogo depois do lance; queda e defesa: o que ele ainda está fazendo no chão (instantes a partir de agora) */
export interface Sai {id: Id; x: number; z: number; vx: number; vz: number; dir: number; passos: Passada; mem: Memoria; queda: Queda | null; defesa: {t: number; plano: Plano; ini: number} | null}
export interface Lance {
  readonly rot: Roteiro;
  /** o time que ataca */
  readonly l: Lado;
  /** prepara mais um pouco, por até ms milissegundos (sem limite: tudo). true: está pronto */
  prepara(ms?: number): boolean;
  /** o ator de quem é o id; -1: não está no lance */
  ator(id: Id): number;
  /** onde cada um começa, quem dá o primeiro toque e para onde ele vai (campinho) */
  lugares(): Map<Id, [number, number]>;
  readonly primeiro: Id | null; readonly rumo: [number, number];
  /** na bola parada, quem tem de estar no lugar antes: quem bate, o goleiro e a barreira */
  readonly firmes: Set<Id>;
  /** a jogada daqui: quantos metros a bola sai do roteiro na finalização e, no pior toque, antes dela (mais de 4, se o goleiro não chega a tempo) */
  custo(quem: (id: Id) => Posto | null, bola: P3, aparece: (x: number, z: number) => boolean): [number, number];
  /** começa, de onde cada um está. aparece: o ponto está na tela (quem não está, nem vai estar, começa no lugar dele) */
  comeca(quem: (id: Id) => Posto | null, bola: P3, aparece: (x: number, z: number) => boolean): void;
  readonly rolando: boolean;
  anda(dt: number): void;
  /** vai para o instante s, para mostrar de novo o que já aconteceu */
  ir(s: number): void;
  /** o tempo do lance (s; 0: o começo do roteiro do motor), o do gol e o do fim da cena; e a bola já fez o que tinha de fazer (entrou, ou não) */
  readonly s: number; readonly tGol: number; readonly dura: number; readonly foi: boolean;
  /** a bola daqui a mais segundos (campinho; y: a altura) */
  bola(mais?: number): P3;
  /** onde está o ator i, para onde olha e a velocidade dele */
  lugar(i: number): {x: number; z: number; dir: number; vx: number; vz: number};
  corpo(i: number): NoLanceDoCampo;
  /** onde o ator i acaba a cena: quem marcou, no fim da corrida da comemoração */
  fica(i: number): [number, number];
  /** quem está com a bola, ou a quem ela vai */
  readonly dono: Id | null;
  /** o caminho que a bola tem de um jogador a outro (ou até o gol), quando passa de um a outro */
  readonly vai: number;
  /** o lance acaba para o ator i, que volta ao jogo */
  sai(i: number): Sai;
  /** a bola em cada instante, no gol dela (x ao longo da linha, a partir do meio; altura; z para dentro do campo): para a rede; e quando ela bate
   *  na rede (null: não bate) */
  noGol(s: number): P3; readonly naRede: number | null;
}

/** a mesma cena, com todos parados no lugar por mais s segundos antes: quem vai bater uma bola parada parte do lugar */
function espera(rot: Roteiro, s: number): Roteiro {
  const dur = rot.dur + s * 1000, T = (t: number) => (t * rot.dur + s * 1000) / dur, q = <Q extends readonly [number, ...number[]]>(l: Q[]): Q[] => [[0, ...l[0].slice(1)] as unknown as Q, ...l.map(p => [T(p[0]), ...p.slice(1)] as unknown as Q)];
  return {...rot, dur, atores: rot.atores.map(a => ({...a, q: q(a.q)})), bola: q(rot.bola), arcos: rot.arcos.map(([a, b]) => [a + 1, b + 1]), rolos: rot.rolos.map(([a, b]) => [a + 1, b + 1]), tGol: T(rot.tGol), toques: rot.toques.map(T), ...(rot.quica != null ? {quica: T(rot.quica)} : {}),
    ...(rot.salto ? {salto: {...rot.salto, t: T(rot.salto.t), ...(rot.salto.bola != null ? {bola: T(rot.salto.bola)} : {})}} : {}), ...(rot.dribles ? {dribles: rot.dribles.map(d => ({...d, ini: T(d.ini), t: T(d.t)}))} : {})};
}
// o que um corpo ainda muda do caminho dele em s segundos, além do que a cena pede (m)
const alcance = (s: number) => s < 0.4 ? 3.6 * s * s : 0.576 + 3 * (s - 0.4), VOLTA = 1.5, FREIA = 0.26, /* o mais que alguém corre (m/s), em média, até um toque */ PIQUE = 8.6;
/** quem está fora do que a câmera mostra, em g, e tem de ir a (X, Z): o ponto mais perto de lá que ela não mostra, do lado de onde ele vem, de
 *  trás ou de uma das laterais (null: o próprio lugar) */
export function naBeira(g: {x: number; z: number}, X: number, Z: number, aparece: (x: number, z: number) => boolean): [number, number] | null {
  if (!aparece(X, Z)) return null; const d = Math.hypot(g.x - X, g.z - Z) || 1; let m: [number, number] = [g.x, g.z], n = d;
  for (const [ux, uz] of [[(g.x - X) / d, (g.z - Z) / d], [X < W / 2 ? 1 : -1, 0], [0, 1], [0, -1]]) for (let k = 1; k < n; k++) { const x = X + ux * k, z = Z + uz * k; if (x < 1 || x > W - 1 || z < 1 || z > H - 1) break; if (!aparece(x, z)) { n = k; m = [x, z]; break; } }
  return m;
}
interface Real {x: number; z: number; vx: number; vz: number; dir: number; gira: number}
type No = [s: number, x: number, z: number, y: number];

/** parada: quem bate parte do lugar (escanteio, falta, lateral, pênalti) */
export function criarLance(roteiro: Roteiro, parada: boolean, altura: (id: Id) => number): Lance {
  const antes = parada ? 0.7 : 0, rot = antes ? espera(roteiro, antes) : roteiro, {l} = rot, casa = l === "h", voo = vooDa(rot), indice = new Map<Id, number>(); rot.atores.forEach((a, i) => { if (a.id != null) indice.set(a.id, i); });
  const passos = elencoAosPoucos(rot, E, voo, rot.atores.map(a => a.id == null ? 1 : altura(a.id))); let el: Elenco | null = null, base: Elenco["bola"] = voo.bola, nos: No[] = [], s = 0, rolando = false;
  // ---------- as medidas ----------
  const x = (cx: number, cz: number) => casa ? W - cz * KZ : cz * KZ, z = (cx: number) => casa ? cx * KX : H - cx * KX, y = (h: number) => 0.14 + (h - RB) * KZ, vx = (_: number, b: number) => casa ? -b * KZ : b * KZ, vz = (a: number) => casa ? a * KX : -a * KX, vira = casa ? -Math.PI / 2 : Math.PI / 2;
  const cx = (pz: number) => casa ? pz / KX : (H - pz) / KX, cz = (px: number) => casa ? (W - px) / KZ : px / KZ, ch = (py: number) => RB + (py - 0.14) / KZ, cvx = (_: number, b: number) => casa ? b / KX : -b / KX, cvz = (a: number) => casa ? -a / KZ : a / KZ;
  /** os passos vistos do outro lado: p, um ponto; v, um vetor; g, só a direção */
  const outros = (s: Passada, p: (a: number, b: number) => [number, number], v: (a: number, b: number) => [number, number], g: (a: number, b: number) => [number, number]): Passada => {
    const [ax, az] = g(s.ax, s.az), [ux, uz] = g(s.vx, s.vz); return {...s, ax, az, vx: ux, vz: uz, marcado: null, pes: s.pes.map(q => { const [x, z] = p(q.x, q.z), [dx, dz] = v(q.dx, q.dz); return {...q, x, z, dx, dz, ate: q.ate && v(...q.ate)}; }) as Passada["pes"]};
  };
  const praCena = (s: Passada) => outros(s, (a, b) => [cx(b), cz(a)], (a, b) => [cvx(a, b), cvz(a)], (a, b) => casa ? [b, -a] : [-b, a]), praCampo = (s: Passada) => outros(s, (a, b) => [x(a, b), z(a)], (a, b) => [vx(a, b), vz(a)], (a, b) => casa ? [-b, a] : [b, -a]);
  const real = (g: Posto): Real => { const k = Math.min(1, 7.5 / (Math.hypot(g.vx, g.vz) / 0.95 || 1)); return {x: cx(g.z), z: cz(g.x), vx: cvx(g.vx, g.vz) * k, vz: cvz(g.vx) * k, dir: g.dir - vira, gira: g.gira}; };
  const prepara = (ms = Infinity) => { if (el) return true; const t0 = performance.now(); do { const r = passos.next(); if (r.done) { el = r.value; base = el.bola; return true; } } while (performance.now() - t0 < ms); return false; }, pronto = (): Elenco => { prepara(); return el!; };
  const dt = () => el!.dura / el!.n, vel0 = (i: number): [number, number] => { const o = el!.atores[i], h = dt() * 2; return [(o.x[2] - o.x[0]) / h, (o.z[2] - o.z[0]) / h]; };
  /** onde cada um está quando o lance começa (medidas da cena). Quem a câmera não mostra já está no lugar dele ou, se o lugar aparece, na beira
   *  do que ela mostra (null: no lugar) */
  const reaisDe = (quem: (id: Id) => Posto | null, aparece: (x: number, z: number) => boolean) => rot.atores.map((a, i): Real | null => {
    const g = a.id == null ? null : quem(a.id); if (!g) return null; const r = real(g), {x: px, z: pz} = el!.atores[i]; if (aparece(g.x, g.z)) return r; const b = naBeira(g, x(px[0], pz[0]), z(px[0]), aparece); return b && {...r, x: cx(b[1]), z: cz(b[0])};
  });
  // ---------- o caminho até o roteiro ----------
  /** o quanto a bola fica fora do roteiro em cada toque: em cada um, aonde quem toca nela consegue chegar; no resto, de volta ao roteiro. O
   *  gol, a defesa e o que vem depois são sempre no lugar deles */
  const desvio = (reais: (Real | null)[], b: P3): No[] => {
    const {toques, dura, atores} = el!, b0 = base(0), l: No[] = [[0, b[0] - b0[0], b[2] - b0[1], b[1] - b0[2]]], ancora = new Map<number, [number, number, number, number, number]>(), chute = voo.chute * dura + 0.01, defende = rot.salto?.bola != null ? rot.salto.bola * dura : Infinity;
    for (const q of toques) {
      if (q.s > chute || q.s <= 0.02) continue; const [s0, x0, z0] = l[l.length - 1]; if (s0 < defende && q.s > defende) l.push([defende, 0, 0, 0]);
      const [sa, ax, az] = l[l.length - 1], d = Math.hypot(ax, az), k = d ? Math.max(0, 1 - VOLTA * E * (q.s - sa) / d) : 0; let nx = ax * k, nz = az * k;
      const r = reais[q.i], a = ancora.get(q.i) ?? (r ? (() => { const [v, w] = vel0(q.i); return [0, r.x - atores[q.i].x[0], r.z - atores[q.i].z[0], r.vx - v, r.vz - w] as [number, number, number, number, number]; })() : null);
      if (a) { const o = atores[q.i], h = dt(), T = q.s - a[0], f = FREIA * (1 - Math.exp(-T / FREIA)), px = a[1] + a[3] * f, pz = a[2] + a[4] * f, e = Math.hypot(nx - px, nz - pz), K = Math.round(a[0] / h), J = Math.min(o.x.length - 1, Math.round(q.s / h)), R = Math.min(alcance(T), Math.max(0.5 * T, PIQUE * T - Math.hypot(o.x[J] - o.x[K], o.z[J] - o.z[K]) / E)) * E; if (e > R) { nx = px + (nx - px) / e * R; nz = pz + (nz - pz) / e * R; } }
      l.push([q.s, nx, nz, 0]); ancora.set(q.i, [q.s, nx, nz, 0, 0]);
    }
    const g = rot.tGol * dura; if (l[l.length - 1][0] < g) l.push([Math.min(g, defende > l[l.length - 1][0] ? defende : g), 0, 0, 0]); return l;
  };
  const noNo = (l: No[], s: number): [number, number, number] => { let j = 0; while (j < l.length - 1 && l[j + 1][0] <= s) j++; const a = l[j], b = l[j + 1]; if (!b) return [a[1], a[2], a[3]]; const k = lim((s - a[0]) / (b[0] - a[0] || 1)); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; };
  /** em que hora do lance (s) o goleiro já tem de estar no lugar, firme para o chute */
  const firma = () => { const {dura, plano} = el!; return Math.max(0.3, Math.min(voo.chute * dura - 0.2, lanceDele(rot) * dura + ("ini" in plano ? plano.ini : 0) - 0.05)); };
  /** o ator i sai de onde está e entra no caminho dele: passa pelos toques (com o desvio da bola) e, no resto, volta ao roteiro sem correr mais do
   *  que uma pessoa. O corpo vira para onde ele corre, no ritmo de uma pessoa */
  const entra = (i: number, r: Real) => {
    const {atores, n, dura} = el!, o = atores[i], h = dt(), goleiro = rot.atores[i].papel === "g", [v0, w0] = vel0(i), D: [s: number, x: number, z: number, vx: number, vz: number][] = [[0, r.x - o.x[0], r.z - o.z[0], r.vx - v0, r.vz - w0]];
    for (const q of el!.toques) if (q.i === i) { const p = nos.find(p => p[0] === q.s); if (p) D.push([p[0], p[1], p[2], 0, 0]); }
    for (let j = 1; j < D.length; j++) { const a = D[j - 1], b = D[j + 1], c = D[j], T = (b ? b[0] : c[0] + 0.8) - a[0]; let ux = ((b ? b[1] : 0) - a[1]) / T, uz = ((b ? b[2] : 0) - a[2]) / T; const m = Math.hypot(ux, uz), k = m > 2.5 * E ? 2.5 * E / m : 1; c[3] = ux * k; c[4] = uz * k; }
    // até onde vai o desvio de quem já não toca nela; o goleiro, até a hora em que ele se firma para o chute
    const u = D[D.length - 1], gap = Math.hypot(u[1], u[2]) / E, solto = D.length === 1, salta = goleiro ? firma() : Infinity;
    let T = Math.max(solto ? 0.6 : 0.5, 1.9 * gap / 3.2); const px = o.x.slice(), pz = o.z.slice(), tira: [number, number, number][] = [];
    // (fica: quem não toca nela, e só chegaria ao roteiro correndo mais do que uma pessoa, faz o lance um pouco ao lado: a parte do desvio que sobra)
    let fica = 0;
    for (let vez = 0; ; vez++) {
      const fim = Math.min(u[0] + T, Math.max(u[0] + 0.3, salta)), rx = u[1] * fica, rz = u[2] * fica, freia = solto && !goleiro && T > 1.5 && Math.hypot(u[3], u[4]) * T > 2.5 * gap * E ? FREIA * 1.4 : 0, fx = u[3] * freia, fz = u[4] * freia,
        // (quem vinha correndo para outro lado freia primeiro, e só depois volta ao roteiro)
        l = freia ? [[0, u[1], u[2], 0, 0] as typeof u, [fim, rx - fx, rz - fz, 0, 0] as typeof u] : [...D, [fim, rx, rz, 0, 0] as typeof u]; let j = 0, pico = 0; tira.length = 0;
      for (let k = 0; k <= n; k++) {
        const s = k * h; while (j < l.length - 2 && l[j + 1][0] <= s) j++; const a = l[j], b = l[j + 1]; if (s >= fim) { o.x[k] = px[k] + rx; o.z[k] = pz[k] + rz; tira.push([0, 0, 0]); continue; }
        const L = b[0] - a[0], q = (s - a[0]) / L, q2 = q * q, q3 = q2 * q, A = 2 * q3 - 3 * q2 + 1, B = q3 - 2 * q2 + q, C = -2 * q3 + 3 * q2, F = q3 - q2, x0 = freia ? (1 - Math.exp(-s / freia)) / (1 - Math.exp(-fim / freia)) : 0, dx = A * a[1] + B * L * a[3] + C * b[1] + F * L * b[3] + fx * x0, dz = A * a[2] + B * L * a[4] + C * b[2] + F * L * b[4] + fz * x0; o.x[k] = px[k] + dx; o.z[k] = pz[k] + dz;
        tira.push([dx, dz, 0]); if (k) { const p = tira[k - 1], v = Math.hypot(dx - p[0], dz - p[1]) / h; p[2] = v / E; if (s > u[0]) pico = Math.max(pico, Math.hypot(o.x[k] - o.x[k - 1], o.z[k] - o.z[k - 1]) / h / E); }
      }
      if (pico < 7.6 || goleiro) break; if (vez <= 9 && u[0] + T <= dura * 1.5) T *= 1.25; else if (solto && pico > 9.5 && fica < 0.7) fica += 0.2; else break;
    }
    // quem só toca na bola lá na frente, e está longe do roteiro, corre direto para esse toque, em vez de somar o desvio à corrida do roteiro
    if (!goleiro && D.length > 1 && D[1][0] > 0.8) {
      const J = Math.round(D[1][0] / h), L = J * h, pico = (ax: ArrayLike<number>, az: ArrayLike<number>) => { let m = 0; for (let k = 1; k <= J; k++) m = Math.max(m, Math.hypot(ax[k] - ax[k - 1], az[k] - az[k - 1]) / h / E); return m; }, m = pico(o.x, o.z);
      if (J < n && m > 9) {
        const cx: number[] = [], cz: number[] = [], vx1 = (o.x[J + 1] - o.x[J]) / h, vz1 = (o.z[J + 1] - o.z[J]) / h;
        for (let k = 0; k <= J; k++) { const q = k / J, q2 = q * q, q3 = q2 * q, A = 2 * q3 - 3 * q2 + 1, B = q3 - 2 * q2 + q, C = -2 * q3 + 3 * q2, F = q3 - q2; cx.push(A * r.x + B * L * r.vx + C * o.x[J] + F * L * vx1); cz.push(A * r.z + B * L * r.vz + C * o.z[J] + F * L * vz1); }
        if (pico(cx, cz) < m) for (let k = 0; k <= J; k++) { o.x[k] = cx[k]; o.z[k] = cz[k]; const p = tira[k] = [cx[k] - px[k], cz[k] - pz[k], 0]; if (k) p[2] = Math.hypot(p[0] - tira[k - 1][0], p[1] - tira[k - 1][1]) / h / E; }
      }
    }
    // para onde ele olha
    const meus = o.toques.map(q => q.s), fora = tira.reduce((m, p, k) => p[0] || p[1] ? k * h : m, 0) + 0.25, roteiro = o.dir.slice(); let d = r.dir, g = r.gira; d = roteiro[0] + giro(d - roteiro[0]);
    for (let k = 0; k <= n; k++) {
      const s = k * h, p = Math.max(0, k - 1), q = Math.min(n, k + 1), ux = (o.x[q] - o.x[p]) / ((q - p) * h) / E, uz = (o.z[q] - o.z[p]) / ((q - p) * h) / E, v = Math.hypot(ux, uz), toca = meus.reduce((m, t) => Math.max(m, suave((s - t + 0.5) / 0.25) * (1 - suave((s - t - 0.05) / 0.2))), 0), w = goleiro ? 0 : suave(((tira[k]?.[2] ?? 0) - 0.7) / 1.2) * suave((v - 1.6) / 1.2) * (1 - toca);
      const quer = roteiro[k] + giro(Math.atan2(ux, uz) - roteiro[k]) * w; if (k) { g += (lim(giro(quer - d) * 9, -6.2, 6.2) - g) * (1 - Math.exp(-h * 16)); d += g * h; }
      const solta = suave((s - fora) / 0.4); o.dir[k] = d + giro(roteiro[k] - d) * solta; if (solta >= 1) { const volta = Math.round((o.dir[k] - roteiro[k]) / (2 * Math.PI)) * 2 * Math.PI; for (let j = k; j <= n; j++) o.dir[j] = roteiro[j] + volta; break; }
    }
  };
  /** o toque sai do lugar com a bola, e o pé bate nela para onde ela vai agora */
  const muda = (q: Toque) => {
    const [ox, oz] = noNo(nos, q.s); if (!ox && !oz) return; q.x += ox; q.z += oz; q.cx += ox; q.cz += oz; const c = q.contato; if (!c) return; c.x += ox; c.z += oz;
    const D = el!.dura, a = base(q.s / D), b = base(Math.min(1, (q.s + 0.05) / D)), ux = (b[0] - a[0]) / 0.05, uz = (b[1] - a[1]) / 0.05; if (Math.hypot(ux, uz) < 4 * E || q.tipo !== "chute") return;
    const [px, pz] = noNo(nos, q.s + 0.05), g = giro(Math.atan2(ux + (px - ox) / 0.05, uz + (pz - oz) / 0.05) - Math.atan2(ux, uz)), S = Math.sin(g), C = Math.cos(g), {ux: vx, uz: vz} = c; c.ux = vx * C + vz * S; c.uz = vz * C - vx * S;
  };
  const em = (t: number) => lim(t / el!.dura), queda = (t: number): P3 => { const [a, b, h] = el!.bola(em(t)); return [a, h, b]; };
  /** o toque que mandou a bola para onde ela vai agora, e o seguinte */
  const trecho = (t: number) => { const {toques} = el!; let j = toques.length - 1; while (j >= 0 && toques[j].s > t) j--; return [toques[j] ?? null, toques[j + 1] ?? null] as const; };
  const fimDe = (q: Queda) => Math.min(q.ate, q.s + 1.9);
  const o: Lance = {rot: roteiro, l, prepara, ator: id => indice.get(id) ?? -1,
    fica(i) { const q = rot.atores[i].q, u = q[q.length - 1]; return [x(u[1], u[2]), z(u[1])]; },
    lugares() { const {atores} = pronto(); return new Map(rot.atores.flatMap((a, i) => a.id == null ? [] : [[a.id, [x(atores[i].x[0], atores[i].z[0]), z(atores[i].x[0])] as [number, number]]])); },
    get primeiro() { const q = pronto().toques[0]; return q ? rot.atores[q.i].id : null; },
    get firmes() { return new Set(rot.atores.flatMap(a => a.id != null && (a.papel === "g" || rot.barreira?.includes(a.k)) ? [a.id] : []).concat(o.primeiro ?? [])); },
    get rumo(): [number, number] { const q = pronto().toques[0]; if (!q) return [casa ? 1 : -1, 0]; const [a, b] = vel0(q.i); return [vx(a, b), vz(a)]; },
    custo(quem, b, aparece) {
      pronto(); const reais = reaisDe(quem, aparece), g = rot.atores.findIndex(a => a.papel === "g"), r = reais[g], o = el!.atores[g], longe = r ? Math.hypot(r.x - o.x[0], r.z - o.z[0]) / E - 5 * firma() : 0, l = desvio(reais, [cx(b[2]), ch(b[1]), cz(b[0])]), m = l.slice(1).map(p => Math.hypot(p[1], p[2]) / E), longes: number[] = [], c = l.findLastIndex(p => p[0] <= voo.chute * el!.dura + 0.01);
      // quem toca nela depois do chute (o zagueiro que a afasta) tem de chegar lá correndo como uma pessoa: dali em diante, ela já não muda de caminho
      if (c > 0) { const [s0, x0, z0] = l[c], D = el!.dura, b0 = base(s0 / D), t1 = l[c + 1]?.[0] ?? rot.tGol * D, b1 = base(t1 / D), v = Math.hypot(b1[0] - b0[0] - x0, b1[1] - b0[1] - z0) / E / Math.max(0.05, t1 - s0); if (v > 36 && (x0 || z0)) longes.push(4 + (v - 36) * 1.5); }
      for (const q of el!.toques) { const r = reais[q.i], a = el!.atores[q.i]; if (!r || q.s <= voo.chute * el!.dura + 0.01 || el!.toques.some(w => w.i === q.i && w.s < q.s)) continue; const J = Math.min(a.x.length - 1, Math.round(q.s / dt())), e = (Math.hypot(r.x - a.x[J], r.z - a.z[J]) / E - PIQUE * 0.9 * q.s); if (e > 0) longes.push(e * 2 + 3); }
      return [c > 0 ? m[c - 1] : 0, Math.max(0, longe > 0 ? 4 + longe : 0, ...longes, ...m.slice(0, Math.max(0, c - 1)))];
    },
    comeca(quem, b, aparece) {
      pronto(); const reais = reaisDe(quem, aparece);
      nos = desvio(reais, [cx(b[2]), ch(b[1]), cz(b[0])]); for (const q of el!.toques) muda(q); const ida = base; el!.bola = t => { const [a, b, h] = ida(t), [ox, oz, oy] = noNo(nos, t * el!.dura); return [a + ox, b + oz, Math.max(RB, h + oy)]; };
      reais.forEach((r, i) => { const {id} = rot.atores[i], g = id == null ? null : quem(id); if (!r) return; entra(i, r); if (g?.mem && !g.passos.nova) continua(el!, i, praCena(g.passos), g.mem); });
      // quem cai não fica no chão até o fim, a não ser no gol
      if (rot.fim && rot.fim !== "gol") for (const a of el!.atores) for (const q of a.quedas) q.ate = fimDe(q);
      rolando = true; s = 0;
    },
    get rolando() { return rolando; }, anda(h) { if (rolando) s = Math.min(el!.dura, s + h); }, ir(q) { if (rolando) s = lim(q + antes, 0, el!.dura); },
    get s() { return s - antes; }, get tGol() { return rot.tGol * rot.dur / 1000 - antes; }, get dura() { return rot.dur / 1000 - antes; }, get foi() { return rolando && s >= rot.tGol * rot.dur / 1000; },
    bola(mais = 0) { const [a, h, b] = queda(s + mais); return [x(a, b), y(h), z(a)]; },
    lugar(i) {
      const t = em(s), h = dt(), [a, b, d] = lugarDe(el!, i, t), t0 = em(s - h), t1 = em(s + h), p = lugarDe(el!, i, t0), q = lugarDe(el!, i, t1), T = (t1 - t0) * el!.dura || 1; let X = a, Z = b, dir = d;
      if (rot.atores[i].papel === "g" || el!.atores[i].quedas.length) { const m = instante(el!, i, t); X = m.x; Z = m.y; dir = m.dir; } return {x: x(X, Z), z: z(X), dir: dir + vira, vx: vx(0, (q[1] - p[1]) / T), vz: vz((q[0] - p[0]) / T)};
    },
    corpo(i) { const m = instante(el!, i, em(s)), v = ([a, h, b]: P3): P3 => [x(a, b), h * KZ, z(a)]; return {x: x(m.x, m.y), z: z(m.x), dir: m.dir + vira, postura: m.postura, alt: m.alt, quadril: m.quadril, solo: m.solo, maos: m.maos && {E: [v(m.maos.E[0]), m.maos.E[1]], D: [v(m.maos.D[0]), m.maos.D[1]], bola: m.maos.bola}}; },
    get dono() { const [p, q] = trecho(s), chute = voo.chute * el!.dura; if (s > chute + 0.05) return null; const a = !p ? q : q && q.i !== p.i && s > p.s + 0.12 ? q : p; return a ? rot.atores[a.i].id : null; },
    get vai() { const [p, q] = trecho(s + 0.25); if (!p || s > rot.tGol * el!.dura || (q && q.i === p.i)) return 0; const [a, , b] = queda(p.s), [c, , d] = queda(q ? q.s : rot.tGol * el!.dura); return Math.hypot((a - c) * KX, (b - d) * KZ); },
    sai(i) {
      const g = o.lugar(i), a = el!.atores[i], m = instante(el!, i, em(s)), q = a.quedas.find(q => s > q.s - 0.4 && s < q.ate), {plano} = el!, tg = lanceDele(rot) * el!.dura, k = (P: Plano): Plano => { if (!("x0" in P)) return "alvo" in P ? {...P, alvo: noGol(P.alvo)} : P; return {...P, x0: (P.x0 - 50) * KX, z0: P.z0 * KZ, x: (P.x - 50) * KX, z: P.z * KZ, alvo: noGol(P.alvo)}; };
      return {id: rot.atores[i].id!, ...g, passos: praCampo(a.passos), mem: {...a.mem, ultima: m.postura, falta: null, alt: m.alt}, queda: q ? {tipo: q.tipo, s: q.s - s, ate: q.ate - s, l: q.l} : null,
        defesa: rot.atores[i].papel === "g" && (plano.tipo === "ponte" || plano.tipo === "empe") && s < tg + 2 ? {t: tg - s, plano: k(plano), ini: voo.chute * el!.dura - s} : null};
    },
    noGol: t => noGol(queda(t + antes)), get naRede() { return voo.impacto && voo.impacto.t * rot.dur / 1000 - antes; }
  };
  const noGol = ([a, h, b]: P3): P3 => [(a - 50) * KX, y(h), b * KZ];
  return o;
}
