// O elenco do replay: o que cada um faz na cena, a partir do roteiro do motor (por onde cada um passa e quando a bola é tocada).
// Primeiro, os toques: quem dá cada um, com que pé, e onde o corpo precisa estar naquele instante. Depois, o caminho de cada um:
// o mais suave que passa por esses lugares na hora certa, perto do roteiro no resto do tempo, sem correr mais do que uma pessoa
// corre. Por fim, a passada (passada.ts) anda em cima do caminho e se acerta para o pé estar na bola em cada toque.
// A mesma cena dá sempre os mesmos movimentos, em qualquer ordem de instantes: os quadros são feitos do começo até onde a tela
// pediu, e guardados.
import {ALTURA, PE as NO_PE, quadroEm, type Roteiro} from "@jogo/motor/replay";
import {goleiroEm, lanceDele, planoDoGoleiro, type Maos, type Plano} from "./goleiro.ts";
import {CINTURA, LAMENTA, VIBRA, alturaDe, emPe, naEspera, type Batida, type Gesto} from "./movimento.ts";
import {NA_ESPERA, SOLTO, andar, apoio, cadencia, criarMemoria, criarPassada, noContato, pontoDo, virado, type Contato, type Memoria, type Passada, type Pe} from "./passada.ts";
import {base, com, giro, lim, mistura, suave, type Postura} from "./postura.ts";
import type {Voo} from "./voo.ts";

/** a altura (em unidades do campo) de uma bola em h = 1; um chute no ângulo (h = 0,8) passa logo abaixo do travessão */
export const ALTO = ALTURA;
/** quadros por segundo da cena; o que uma pessoa aguenta (m/s, m/s² e rad/s) */
const FPS = 60, CORRE = 7.8, ARRANCA = 13, GIRO = 6.5;
/** onde a bola fica em relação ao corpo (m): à frente, conforme o toque, e para o lado do pé */
const FRENTE = {chute: 0.42, toque: 0.6, domina: 0.46, bote: 0.6, cabeca: 0.16, peito: 0.22, lateral: 0.12, corpo: 0.2} as const, LADO = 0.11;
type Tipo = keyof typeof FRENTE;
/** um toque na bola: quem e quando (s); onde ela está, para onde o corpo aponta (u); o lugar do corpo */
interface Toque {i: number; s: number; tipo: Tipo; x: number; y: number; z: number; ux: number; uz: number; pe: Pe; forca: number; jeito: Batida; cx: number; cz: number; contato: Contato | null; /** entre dois toques do roteiro, de quem conduz: a bola vai aonde o corpo passa, e não o contrário */ solto: boolean}
interface Ator {x: Float64Array; z: Float64Array; dir: Float64Array; toques: Toque[]; passos: Passada; mem: Memoria; /** o último toque para o qual ele já escolheu o pé */ vez: Toque | null; /** quadros já feitos: a postura e a altura do quadril de cada um */ feitos: number; quadros: Float32Array; /** quantas unidades do campo vale 1 m do corpo dele: a escala da cena vezes a altura */ e: number}
export interface Elenco {rot: Roteiro; atores: Ator[]; escala: number; voo: Voo; plano: Plano; /** quadros da cena, e quantos segundos ela dura */ n: number; dura: number; toques: Toque[]; /** onde a bola está: a do voo, rolando de um toque ao outro de quem a conduz */ bola(t: number): [number, number, number]}
const JUNTAS = Object.keys(base) as (keyof Postura)[], LARGO = JUNTAS.length + 1;
// quem segura a bola acima da cabeça, no lateral
const NAS_MAOS = com({tronco: -0.1, cabeca: 0.05, omE: 2.3, omEa: 0.1, coE: 1.1, omD: 2.3, omDa: 0.1, coD: 1.1});

// ---------- os toques ----------
// as finalizações de chapa e as que vão por baixo da bola; as outras são de peito de pé
const DE_CHAPA = /x:(col|saida|emp|toque)|pen:(desloca|meio|parad|quase|dist)/, POR_BAIXO = /x:cob|pen:cav|fal:(ang|cima|efeito|cai|cantog)/;
type Lugar = [x: number, z: number];
function osToques(rot: Roteiro, voo: Voo, E: number, n: number, dura: number, altura: readonly number[]): Toque[] {
  const bola = (s: number) => voo.bola(lim(s / dura)), quem = rot.atores.map(a => a.papel), l: Toque[] = [], EPS = 0.03;
  // no roteiro, a bola de quem a leva fica a NO_PE da camisa dele (para não sumir embaixo dela, vista de cima)
  const comEla = (t: number, folga: number) => { const q = quadroEm(rot, t), [bx, by, h] = q.bola; let m = -1, md = folga; if (h < 0.06) q.atores.forEach(([x, y], i) => { if (quem[i] === "g") return; const e = Math.min(Math.hypot(x - bx, y - NO_PE - by), Math.hypot(x - bx, y + NO_PE - by)); if (e < md) { md = e; m = i; } }); return m; };
  const vel = (s: number, para: 1 | -1): Lugar => { const a = bola(s), b = bola(s + para * 0.08); return [(b[0] - a[0]) * para / 0.08, (b[1] - a[1]) * para / 0.08]; };
  const corpo = (i: number, s: number): Lugar => quadroEm(rot, lim(s / dura)).atores[i];
  const novo = (i: number, s: number, tipo: Tipo, u: Lugar, forca = 0, solto = false) => {
    const e = E * (altura[i] ?? 1);
    // correndo, ele chega nela pela frente dele: quem corta para o lado empurra a bola de lado, sem dar a volta nela
    const [qx, qz] = corpo(i, s - 0.38), [ex, ez] = corpo(i, s - 0.03), vem = Math.hypot(ex - qx, ez - qz) / 0.35 / E, corre = Math.atan2(ex - qx, ez - qz), folga = tipo === "toque" ? 0.7 : 1.1, para = Math.atan2(u[0], u[1]), dir = (tipo === "toque" || tipo === "chute") && vem > 1.5 ? corre + lim(giro(para - corre), -folga, folga) : para;
    const [x, z, y] = bola(s), ux = Math.sin(dir), uz = Math.cos(dir), f = (FRENTE[tipo] + (tipo === "chute" ? 0.55 * suave((y / e - 0.3) / 0.6) : 0)) * e;  // no voleio, a perna vai esticada
    // o pé bom de cada um (um em cada cinco é canhoto); se ele vem do outro lado da bola, o outro
    const [px, pz] = corpo(i, s - 0.35), id = rot.atores[i].id ?? i * 31 + rot.i, bom: Pe = id % 5 ? 1 : 0, lado = (x - px) * uz - (z - pz) * ux, p: Pe = tipo === "chute" && Math.abs(lado) > 0.5 * E ? (lado > 0 ? 0 : 1) : bom, noPe = tipo === "chute" || tipo === "toque" || tipo === "domina" || tipo === "bote", k = noPe && tipo !== "toque" ? (p ? -1 : 1) * LADO * e : 0;
    l.push({i, s, tipo, x, y, z, ux, uz, pe: p, forca, jeito: "passe", cx: x - ux * f - uz * k, cz: z - uz * f + ux * k, contato: noPe ? {t: s, pe: p, x, y, z, ux, uz, r: voo.raio} : null, solto});
  };
  // os do roteiro
  const dono = Array.from({length: n + 1}, (_, k) => comEla(k / n, 0.4));
  for (const t of rot.toques) {
    if (t >= rot.tGol - 1e-4 && rot.fim !== "linha") continue;
    const s = t * dura, q = quadroEm(rot, t), y = bola(s)[2] / E, vem = vel(s - EPS, -1), vai = vel(s + EPS, 1), v0 = Math.hypot(...vem) / E, v1 = Math.hypot(...vai) / E;
    let i = comEla(t, 0.7);
    if (i < 0) { let md = 99; q.atores.forEach(([x, z], j) => { const e = Math.hypot(x - q.bola[0], z - q.bola[1]) + (quem[j] === "g" ? 1.5 : 0); if (e < md) { md = e; i = j; } }); }
    if (i < 0 || quem[i] === "g") continue;
    const forte = v0 > 10 && quem[i] === "d" && (rot.fim === "linha" || l.some(k => k.s > s - 0.7 && quem[k.i] !== "d" && k.forca > 2.75));
    if (y > 1.35) novo(i, s, v0 < 1 ? "lateral" : y < 1.8 && v1 < 6.5 ? "peito" : "cabeca", y < 1.8 && v1 < 6.5 && v0 >= 1 ? [-vem[0], -vem[1]] : vai);
    else if (forte) novo(i, s, y > 0.6 ? "corpo" : "bote", [-vem[0], -vem[1]]);
    else novo(i, s, "chute", vai, v1 * 0.2);
  }
  // quem recebe a bola domina; quem a leva dá um toque a cada meio segundo, mais ou menos
  for (let k = 0; k <= n;) {
    const i = dono[k]; let f = k; while (f < n && dono[f + 1] === i) f++;
    if (i >= 0 && f - k >= 6) {
      const s0 = k / n * dura, s1 = f / n * dura, meus = l.filter(q => q.i === i && q.s > s0 - 0.06 && q.s < s1 + 0.06).sort((a, b) => a.s - b.s), prim = meus[0]?.s ?? s1;
      if (k > 0 && prim - s0 > 0.28) {
        const vem = vel(s0 - EPS, -1), [ax, az] = corpo(i, s0 - 0.1), [bx, bz] = corpo(i, s0 + 0.1), v: Lugar = [(bx - ax) / 0.2, (bz - az) / 0.2], junto = (v[0] * vem[0] + v[1] * vem[1]) / (Math.hypot(...vem) || 1) / E;
        novo(i, s0, junto > 1.5 ? "toque" : "domina", junto > 1.5 ? v : [-vem[0], -vem[1]]);
      }
      const marcos = [...(k > 0 && prim - s0 > 0.28 ? [s0] : [s0 - 0.2]), ...meus.map(q => q.s), ...(meus.length && s1 - meus[meus.length - 1].s < 0.3 ? [] : [s1 + 0.2])];
      for (let j = 1; j < marcos.length; j++) {
        const a = marcos[j - 1], b = marcos[j], p = bola(a), q = bola(b), v = Math.hypot(q[0] - p[0], q[1] - p[1]) / (b - a) / E; if (v < 0.7) continue;
        const m = Math.round((b - a) / 0.46); for (let c = 1; c < m; c++) { const s = a + (b - a) * c / m; if (s > 0.12) novo(i, s, "toque", vel(s, 1), 0, true); }
      }
    }
    k = f + 1;
  }
  l.sort((a, b) => a.s - b.s);
  // como cada um bate: na finalização, o jeito da jogada; antes dela, um passe, ou por baixo da bola, para ir pelo alto. No passe,
  // quanto mais curto, menor o balanço
  for (const q of l) if (q.tipo === "chute") {
    if (Math.abs(q.s - voo.chute * dura) < 0.02) { q.jeito = DE_CHAPA.test(rot.jogada) ? "chapa" : POR_BAIXO.test(rot.jogada) ? "alto" : "forte"; continue; }
    const sobe = Math.max(...[0.15, 0.3, 0.45].map(d => bola(q.s + d)[2])) > 1.1 * E; q.jeito = sobe ? "alto" : quem[q.i] === "d" ? "forte" : "passe";
  }
  // o toque de quem segue com ela: empurra, sem chutar
  l.forEach((q, j) => { const prox = l[j + 1]; if (q.tipo === "chute" && prox?.i === q.i && prox.tipo !== "cabeca" && q.forca < 2.4) q.tipo = "toque"; });
  return l;
}

// ---------- o caminho ----------
// o x que fica perto de q (com os pesos w) e muda de velocidade o menos possível: mínimo de Σ w (x - q)² + k Σ (x'')²
function suaviza(q: Float64Array, w: Float64Array, k: number): Float64Array {
  const n = q.length, a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { a[i] = w[i]; x[i] = w[i] * q[i]; }
  for (let i = 1; i < n - 1; i++) { a[i - 1] += k; a[i] += 4 * k; a[i + 1] += k; b[i - 1] -= 2 * k; b[i] -= 2 * k; c[i - 1] += k; }
  // o sistema tem cinco diagonais: LDLᵀ
  for (let i = 0; i < n; i++) {
    if (i + 1 < n) { const f = b[i] / a[i]; a[i + 1] -= f * b[i]; if (i + 2 < n) b[i + 1] -= f * c[i]; x[i + 1] -= f * x[i]; b[i] = f; }
    if (i + 2 < n) { const f = c[i] / a[i]; a[i + 2] -= f * c[i]; x[i + 2] -= f * x[i]; c[i] = f; }
  }
  for (let i = 0; i < n; i++) x[i] /= a[i];
  for (let i = n - 2; i >= 0; i--) x[i] -= b[i] * x[i + 1] + (i + 2 < n ? c[i] * x[i + 2] : 0);
  return x;
}
// por onde um ator anda: perto do roteiro (q), nos lugares dos toques dele na hora certa, e sem passar do que uma pessoa corre
function caminho(q: [number, number][], toques: Toque[], n: number, dt: number, E: number): [Float64Array, Float64Array] {
  const x = Float64Array.from(q, p => p[0]), z = Float64Array.from(q, p => p[1]), w = new Float64Array(n + 1).fill(1);
  // perto de um toque, o roteiro (visto de cima, com a bola longe da camisa) vale pouco: quem manda é a bola
  for (const t of toques) for (let k = 0; k <= n; k++) w[k] = Math.min(w[k], 0.01 + suave((Math.abs(k * dt - t.s) - 0.25) / 0.7));
  for (const t of toques) { const k = lim(Math.round(t.s / dt), 0, n); x[k] = t.cx; z[k] = t.cz; w[k] = 1e7; }
  let px: Float64Array = x, pz: Float64Array = z;
  for (let tau = 0.17; tau < 3; tau *= 1.16) {
    const k = (tau / dt) ** 4; px = suaviza(x, w, k); pz = suaviza(z, w, k); let v = 0, ac = 0;
    for (let j = 1; j < n; j++) { v = Math.max(v, Math.hypot(px[j + 1] - px[j - 1], pz[j + 1] - pz[j - 1]) / (2 * dt)); ac = Math.max(ac, Math.hypot(px[j + 1] - 2 * px[j] + px[j - 1], pz[j + 1] - 2 * pz[j] + pz[j - 1]) / (dt * dt)); }
    if (v < CORRE * E && ac < ARRANCA * E) break;
  }
  return [px, pz];
}
/** por onde a bola vai: a do voo (voo.ts); com quem a conduz, ela rola de um toque ao outro: sai mais depressa do pé e perde força */
function aBola(toques: Toque[], voo: Voo, dura: number): (t: number) => [number, number, number] {
  const fora = toques.map((q): Lugar => { const b = voo.bola(q.s / dura); return [q.x - b[0], q.z - b[1]]; }), baixa = (q: Toque) => q.y < voo.raio * 1.5;
  return t => {
    const [x, z, y] = voo.bola(t), s = t * dura; let j = toques.length - 1; while (j >= 0 && toques[j].s > s) j--;
    const p = toques[j], q = toques[j + 1], P: Lugar = p ? fora[j] : q?.solto ? fora[j + 1] : [0, 0], N: Lugar = q ? fora[j + 1] : [0, 0];
    if (p && q && p.i === q.i && p.contato && q.contato && baixa(p) && baixa(q) && q.s - p.s < 1.2) { const T = q.s - p.s, k = 1.6 * T, f = (1 - Math.exp(-k * (s - p.s) / T)) / (1 - Math.exp(-k)); return [p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f, y]; }
    const u = !p ? (q?.solto ? 0 : 1) : q ? lim((s - p.s) / (q.s - p.s)) : lim((s - p.s) / 0.5); return [x + P[0] + (N[0] - P[0]) * u, z + P[1] + (N[1] - P[1]) * u, y];
  };
}
/** a barreira ombro a ombro: no roteiro, ela tem o espaço do desenho visto de cima, com as camisas bem maiores do que um corpo */
const OMBRO = 0.79;  // m entre um e outro
function fechaBarreira(rot: Roteiro, E: number): Roteiro {
  const b = rot.barreira, x0 = (k: string) => rot.atores.find(a => a.k === k)!.q[0][1]; if (!b) return rot;
  const x = b.map(x0), passo = Math.abs(x[1] - x[0]); return {...rot, atores: rot.atores.map(a => { const i = b.indexOf(a.k); if (i < 0) return a; const d = (x[i] - x[1]) * (OMBRO * E / passo - 1); return {...a, q: a.q.map(([t, px, ...r]) => [t, px + d, ...r] as typeof a.q[number])}; })};
}
/** prepara a cena: os toques, o caminho e para onde cada um olha. escala: quantas unidades do campo vale 1 m do corpo; voo: por
 *  onde a bola vai (voo.ts); altura: a de cada ator (1: 1,82 m) */
export function prepararElenco(roteiro: Roteiro, escala: number, voo: Voo, altura: readonly number[] = []): Elenco {
  const E = escala, rot = fechaBarreira(roteiro, E), dura = rot.dur / 1000, n = Math.ceil(dura * FPS), dt = dura / n, toques = osToques(rot, voo, E, n, dura, altura), lance = lanceDele(rot),
    // o goleiro se firma pouco antes do chute e fica onde está até saltar: o caminho dele no roteiro, dali em diante, é o do salto (goleiro.ts)
    firme = rot.salto ? Math.min(rot.salto.t, voo.chute) - 0.16 / dura : 1, Q = Array.from({length: n + 1}, (_, k) => { const q = quadroEm(rot, k / n).atores; return k / n > firme ? q.map((p, i) => rot.atores[i].papel === "g" ? quadroEm(rot, firme).atores[i] : p) : q; }), noTempo = (s: number) => lim(Math.round(s / dt), 0, n);
  const atores = rot.atores.map((a, i): Ator => {
    const e = E * (altura[i] ?? 1), meus = toques.filter(q => q.i === i), [px, pz] = caminho(Q.map(q => q[i]), meus.filter(q => !q.solto), n, dt, E);
    // os toques de quem conduz: um pouco à frente dele, no caminho
    for (const q of meus) if (q.solto) {
      const k = noTempo(q.s), a = Math.max(0, k - 3), b = Math.min(n, k + 3), vx = px[b] - px[a], vz = pz[b] - pz[a], v = Math.hypot(vx, vz) || 1, ux = q.ux = vx / v, uz = q.uz = vz / v, f = FRENTE.toque * e;
      q.cx = px[k]; q.cz = pz[k]; q.x = q.cx + ux * f; q.z = q.cz + uz * f; if (q.contato) Object.assign(q.contato, {x: q.x, z: q.z, ux, uz});
    }
    return {x: px, z: pz, dir: new Float64Array(n + 1), toques: meus, passos: criarPassada(a.id ?? i), mem: criarMemoria(), vez: null, feitos: 0, quadros: new Float32Array((n + 1) * LARGO), e};
  });
  const g = atores[rot.atores.findIndex(a => a.papel === "g")], planeja = (): Plano => g ? planoDoGoleiro(rot, voo, t => [em(g.x, t), em(g.z, t)], dura, g.e) : {tipo: "olha"}; let plano = planeja();
  // na ponte e na defesa em pé, ele sai de onde está quando começa (goleiro.ts), que pode ser um pouco antes do chute
  if (plano.tipo === "ponte" || plano.tipo === "empe") { const k = noTempo(Math.min(voo.chute * dura, lance * dura + plano.ini)); for (let j = k + 1; j <= n; j++) { g.x[j] = g.x[k]; g.z[j] = g.z[k]; } plano = planeja(); }
  const bola = aBola(toques, voo, dura);
  atores.forEach((o, i) => olhar(o, rot.atores[i].papel === "g", k => bola(k / n), n, dt, E));
  return {rot, atores, escala, voo, plano, n, dura, toques, bola};
}
// para onde cada um olha: para onde corre; devagar, para a bola; no toque, para onde ele manda. Sem virar mais depressa do que dá
function olhar(o: Ator, goleiro: boolean, bola: (k: number) => number[], n: number, dt: number, E: number) {
  const alvo = new Float64Array(n + 1), w = new Float64Array(n + 1).fill(1); let era = 0;
  for (let k = 0; k <= n; k++) {
    const a = Math.max(0, k - 2), b = Math.min(n, k + 2), vx = (o.x[b] - o.x[a]) / ((b - a) * dt) / E, vz = (o.z[b] - o.z[a]) / ((b - a) * dt) / E, v = Math.hypot(vx, vz), q = bola(k), paraBola = Math.atan2(q[0] - o.x[k], q[1] - o.z[k]);
    let d = goleiro ? paraBola : paraBola + giro(Math.atan2(vx, vz) - paraBola) * suave((v - 0.9) / 1.5);
    for (const q of o.toques) { const u = k * dt - q.s; if (Math.abs(u) < dt * 0.75) { d = virado(Math.atan2(q.ux, q.uz), vx, vz); w[k] = 1e5; } else if (u > -0.4 && u < 0.12) w[k] = Math.min(w[k], 0.02); }
    if (!k) era = d; era += giro(d - era); alvo[k] = era;
  }
  for (let tau = 0.12; tau < 2; tau *= 1.2) { o.dir = suaviza(alvo, w, (tau / dt) ** 4); let m = 0; for (let k = 1; k <= n; k++) m = Math.max(m, Math.abs(o.dir[k] - o.dir[k - 1]) / dt); if (m < GIRO) break; }
}
const em = (v: Float64Array, t: number) => { const p = lim(t) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(p)); return v[i] + (v[i + 1] - v[i]) * (p - i); };

// ---------- os quadros ----------
// faz os quadros do ator i até o k: um depende do anterior
function ate(el: Elenco, i: number, ate: number) {
  const {rot, n, dura} = el, o = el.atores[i], E = o.e, a = rot.atores[i], dt = dura / n, goleiro = a.papel === "g", gol = !rot.fim || rot.fim === "gol", chute = Math.min(el.voo.chute, rot.salto?.t ?? 1) * dura, fim = rot.tGol * dura;
  // no primeiro quadro ele já vem andando: a passada começou um pouco antes
  if (!o.feitos) for (let k = -45; k < 0; k++) {
    const vx = (o.x[1] - o.x[0]) / dt, vz = (o.z[1] - o.z[0]) / dt, q = o.toques.find(q => q.contato);
    // com um toque logo no começo, já no pé certo
    if (k === -45 && q && q.s < 0.7) { const v = Math.hypot(vx, vz) / E, B = apoio(v); o.passos.fase = (((q.tipo === "chute" ? B * 0.34 + 0.5 : B + (1 - B) * 0.78) - q.pe * 0.5 - cadencia(v) * (q.s + 45 * dt)) % 1 + 1) % 1; }
    andar(o.passos, {x: o.x[0] + vx * k * dt, z: o.z[0] + vz * k * dt, dir: o.dir[0], vx, vz}, E, dt, k * dt, goleiro ? NA_ESPERA : SOLTO);
  }
  for (let k = o.feitos; k <= ate; k++) {
    const s = k * dt, p = Math.max(0, k - 1), q = Math.min(n, k + 1), c = {x: o.x[k], z: o.z[k], dir: o.dir[k], vx: (o.x[q] - o.x[p]) / ((q - p) * dt), vz: (o.z[q] - o.z[p]) / ((q - p) * dt)}, v = Math.hypot(c.vx, c.vz) / E;
    // o próximo toque marca a hora do pé: no chute, o de apoio pisa ao lado da bola; nos outros, o que toca está no ar, indo a ela
    const prox = o.toques.find(q => q.contato && q.s > s);
    if (prox && prox.s - s < 0.95) {
      // quem só empurra a bola usa o pé que vai estar mais perto da hora
      if (prox.tipo === "toque" && o.vez !== prox) { o.vez = prox; const f = cadencia(v) * (prox.s - s), B = apoio(v), erra = (pe: Pe) => { const d = B + (1 - B) * 0.78 - pontoDo(o.passos, pe) - f; return Math.abs(d - Math.round(d)); }; prox.contato!.pe = prox.pe = erra(0) + (prox.pe ? 0.08 : 0) < erra(1) + (prox.pe ? 0 : 0.08) ? 0 : 1; }
      const l = prox.pe ? -1 : 1, B = apoio(v), firme = prox.tipo === "chute";
      o.passos.marcado = firme ? {t: prox.s, pe: prox.pe ? 0 : 1, fase: B * 0.34, x: prox.x - l * prox.uz * 0.25 * E - prox.ux * 0.13 * E, z: prox.z + l * prox.ux * 0.25 * E - prox.uz * 0.13 * E} : {t: prox.s, pe: prox.pe, fase: B + (1 - B) * 0.78};
      if (firme && prox.y / E > 0.55) { o.passos.marcado.x = prox.cx - l * prox.uz * 0.1 * E; o.passos.marcado.z = prox.cz + l * prox.ux * 0.1 * E; }
    } else o.passos.marcado = null;
    andar(o.passos, c, E, dt, s, goleiro ? NA_ESPERA : SOLTO);
    // o gesto em curso: o do toque mais recente que já começou
    let t: Toque | null = null, contato: Contato | null = null; for (const q of o.toques) { const u = s - q.s; if (u > -0.38 && u < 0.55 && q.tipo !== "toque" && q.tipo !== "corpo") t = q; if (q.contato && noContato(u) > 0 && (!contato || Math.abs(u) < Math.abs(s - contato.t))) contato = q.contato; }
    const u = t ? s - t.s : 0, pulo = t?.tipo === "cabeca" ? lim(t.y / E - 1.55, 0, 0.62) : 0, gesto: Gesto | null = t && t.tipo !== "lateral" ? {tipo: t.tipo as Gesto["tipo"], u, direita: t.pe === 1, forca: t.jeito === "passe" ? lim(t.forca * 0.8, 0.9, 1.6) : 1.6, jeito: t.jeito, pulo} : null, lado = o.toques.find(q => q.tipo === "lateral"), depois = s - fim;
    const r = emPe(o.passos, o.mem, c, E, s, gesto, contato, t, p => {
      if (goleiro) return {...naEspera(p), y: 0.07 * Math.max(0, 1 - ((s - chute + 0.1) / 0.13) ** 2)};
      if (lado && s < lado.s + 0.4) p = mistura(p, NAS_MAOS, 1 - suave((s - lado.s - 0.05) / 0.35));
      // a emoção depois do lance: quem marcou vibra correndo; na chance perdida, a mão na cabeça
      if (depois > 0.25) {
        const k = suave((depois - 0.3 - (i % 3) * 0.12) / 0.4), ataca = a.papel !== "d", corre = suave((v - 0.35) / 1.1), q = ataca ? gol ? VIBRA : LAMENTA : gol ? CINTURA : null;
        if (q) { const m = mistura(p, q, k * (ataca || corre < 0.5 ? 1 : 0.3)); p = {...m, y: p.y + (ataca && gol ? Math.max(0, Math.sin(depois * 7 + i)) * 0.14 * k * (1 - suave((v - 0.6) / 0.6)) : 0)}; }
      }
      return p;
    });
    const at = k * LARGO; JUNTAS.forEach((j, m) => { o.quadros[at + m] = r.postura[j]; }); o.quadros[at + LARGO - 1] = r.alt; o.feitos = k + 1;
  }
}
/** alt: a altura do quadril fora do chão, a da passada; quadril: a do salto do goleiro, e quanto vale; maos: o que as mãos procuram */
export interface Instante {x: number; y: number; dir: number; postura: Postura; alt: number; quadril?: [number, number]; maos?: Maos}
/** onde está e o que faz o ator i no instante t (0 a 1) */
export function instante(el: Elenco, i: number, t: number): Instante {
  const {rot, n, dura} = el, o = el.atores[i], p = lim(t) * n, k = Math.min(n - 1, Math.floor(p)), f = p - k; if (o.feitos < k + 2) ate(el, i, k + 1);
  const A = k * LARGO, B = A + LARGO, postura = {} as Postura; JUNTAS.forEach((j, m) => { postura[j] = o.quadros[A + m] + (o.quadros[B + m] - o.quadros[A + m]) * f; });
  const alt = o.quadros[A + LARGO - 1] + (o.quadros[B + LARGO - 1] - o.quadros[A + LARGO - 1]) * f, x = em(o.x, t), y = em(o.z, t), dir = em(o.dir, t);
  if (rot.atores[i].papel === "g") {
    // no lance, o que está em goleiro.ts
    const u = (t - lanceDele(rot)) * dura, [bx, bz, bh] = el.bola(t), l = goleiroEm(el.plano, u, postura, [bx, bh, bz], o.e); if (!l) return {x, y, dir, postura, alt};
    const so = alturaDe(l.postura), sai = "ini" in el.plano ? suave((u - el.plano.ini) / 0.2) : 1;
    return {x: l.x === l.x ? l.x : x, y: l.z === l.z ? l.z : y, dir: dir + giro(0 - dir) * l.frente, postura: l.postura, alt: alt + (so - alt) * sai, quadril: l.quadril, maos: l.maos};
  }
  const lado = o.toques.find(q => q.tipo === "lateral"); if (!lado) return {x, y, dir, postura, alt};
  // no lateral, as mãos levam a bola até a hora de soltar
  const w = 1 - suave((t * dura - lado.s) / 0.12), [bx, bz, bh] = w > 0 ? el.bola(Math.min(t, lado.s / dura)) : [0, 0, 0]; return {x, y, dir, postura, alt, maos: w > 0 ? {E: [[bx, bh, bz], w], D: [[bx, bh, bz], w], bola: 1} : undefined};
}
