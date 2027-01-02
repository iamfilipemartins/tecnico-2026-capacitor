// O elenco do replay: o que cada um faz na cena, a partir do roteiro do motor (por onde cada um passa e quando a bola é tocada).
// Primeiro, os toques: quem dá cada um, com que pé, e onde o corpo precisa estar naquele instante. Depois, o caminho de cada um:
// o mais suave que passa por esses lugares na hora certa, perto do roteiro no resto do tempo, sem correr mais do que uma pessoa
// corre. Por fim, a passada (passada.ts) anda em cima do caminho e se acerta para o pé estar na bola em cada toque.
// A mesma cena dá sempre os mesmos movimentos, em qualquer ordem de instantes: os quadros são feitos do começo até onde a tela
// pediu, e guardados.
import {ALTURA, PE as NO_PE, lugarEm, peBom, quadroEm, type Papel, type Roteiro} from "@jogo/motor/replay";
import {DERROTA, noChao, type Queda} from "./chao.ts";
import {encontroDaPedalada, noDrible, peDoDrible, pedaladas, porCima, type NoDrible} from "./drible.ts";
import {goleiroEm, lanceDele, passoDoGoleiro, planoDoGoleiro, type Maos, type Plano} from "./goleiro.ts";
import {ABERTOS, ABRACA, CABISBAIXO, CINTURA, LAMENTA, NAS_MAOS, VIBRA, soco, alturaDe, emPe, naEspera, type Batida, type Gesto} from "./movimento.ts";
import {NA_ESPERA, SOLTO, andar, apoio, cadencia, criarMemoria, criarPassada, noContato, peNaBola, pontoDo, virado, type Contato, type Encontro, type Guia, type Memoria, type Passada, type Pe} from "./passada.ts";
import {base, com, giro, janela, lim, mistura, suave, type Postura} from "./postura.ts";
import type {Voo} from "./voo.ts";

/** a altura (em unidades do campo) de uma bola em h = 1; um chute no ângulo (h = 0,8) passa logo abaixo do travessão */
export const ALTO = ALTURA;
/** quadros por segundo da cena; o que uma pessoa aguenta (m/s, m/s² e rad/s) */
const FPS = 60, CORRE = 8.2, ARRANCA = 13, GIRO = 6.5;
/** onde a bola fica em relação ao corpo (m): à frente, conforme o toque, e para o lado do pé */
const FRENTE = {chute: 0.42, toque: 0.6, domina: 0.46, bote: 0.6, cabeca: 0.16, peito: 0.22, lateral: 0.12, corpo: 0.2} as const, LADO = 0.11;
type Tipo = keyof typeof FRENTE;
/** um toque na bola: quem e quando (s); onde ela está, para onde o corpo aponta (u); o lugar do corpo */
export interface Toque {i: number; s: number; tipo: Tipo; x: number; y: number; z: number; ux: number; uz: number; pe: Pe; forca: number; jeito: Batida; cx: number; cz: number; contato: Contato | null; /** entre dois toques do roteiro, de quem conduz: a bola vai aonde o corpo passa, e não o contrário */ solto: boolean; /** o drible pede este pé */ preso?: boolean; /** no elástico, a bola vai primeiro para o lado errado: para que lado (1: para +x) */ fora?: 1 | -1}
export interface Ator {x: Float64Array; z: Float64Array; dir: Float64Array; toques: Toque[]; dribles: NoDrible[]; quedas: Queda[]; passos: Passada; mem: Memoria; /** o último toque para o qual ele já escolheu o pé */ vez: Toque | null; /** quadros já feitos: a postura e a altura do quadril de cada um */ feitos: number; quadros: Float32Array; /** quantas unidades do campo vale 1 m do corpo dele: a escala da cena vezes a altura */ e: number}
export interface Elenco {rot: Roteiro; atores: Ator[]; escala: number; voo: Voo; plano: Plano; /** quadros da cena, e quantos segundos ela dura */ n: number; dura: number; toques: Toque[]; /** onde a bola está: a do voo, rolando de um toque ao outro de quem a conduz */ bola(t: number): [number, number, number]}
const JUNTAS = Object.keys(base) as (keyof Postura)[], LARGO = JUNTAS.length + 1;

// ---------- os toques ----------
// as finalizações de chapa e as que vão por baixo da bola; as outras são de peito de pé
const DE_CHAPA = /x:(col|saida|emp|toque)|pen:(desloca|meio|parad|quase|dist)/, POR_BAIXO = /fal:(ang|cima|efeito|cai|cantog)/, CAVA = /x:cob|pen:cav/;
type Lugar = [x: number, z: number];
// de carrinho e de peixinho, o quadril fica longe da bola: a perna ou o corpo inteiro vai esticado até ela
const DEITADO = 0.95;
function osToques(rot: Roteiro, voo: Voo, E: number, n: number, dura: number, altura: readonly number[]): Toque[] {
  const bola = (s: number) => voo.bola(lim(s / dura)), quem = rot.atores.map(a => a.papel), l: Toque[] = [], EPS = 0.03;
  // no roteiro, a bola de quem a leva fica a NO_PE da camisa dele (para não sumir embaixo dela, vista de cima)
  // (o marcador, na frente dela, também passa por essa distância: quem já estava com ela continua)
  const comEla = (t: number, folga: number, era = -1) => { const q = quadroEm(rot, t), [bx, by, h] = q.bola; let m = -1, md = folga; if (h < 0.06) q.atores.forEach(([x, y], i) => { if (quem[i] === "g") return; const e = Math.min(Math.hypot(x - bx, y - NO_PE - by), Math.hypot(x - bx, y + NO_PE - by)) - (i === era ? 0.5 : 0); if (e < md) { md = e; m = i; } }); return m; };
  const vel = (s: number, para: 1 | -1): Lugar => { const a = bola(s), b = bola(s + para * 0.08); return [(b[0] - a[0]) * para / 0.08, (b[1] - a[1]) * para / 0.08]; };
  const corpo = (i: number, s: number): Lugar => lugarEm(rot.atores[i].q, lim(s / dura)) as Lugar;
  const novo = (i: number, s: number, tipo: Tipo, u: Lugar, forca = 0, solto = false, jeito: Batida | "deitado" = "passe") => {
    const e = E * (altura[i] ?? 1);
    // correndo, ele chega nela pela frente dele: quem corta para o lado empurra a bola de lado, sem dar a volta nela
    const [qx, qz] = corpo(i, s - 0.38), [ex, ez] = corpo(i, s - 0.03), vem = Math.hypot(ex - qx, ez - qz) / 0.35 / E, corre = Math.atan2(ex - qx, ez - qz), folga = tipo === "toque" ? 0.7 : jeito === "deitado" ? 0 : 1.1, para = Math.atan2(u[0], u[1]), dir = (tipo === "toque" || tipo === "chute" || jeito === "deitado") && vem > 1.5 ? corre + lim(giro(para - corre), -folga, folga) : para;
    const [x, z, y] = bola(s), ux = Math.sin(dir), uz = Math.cos(dir), f = (jeito === "deitado" ? DEITADO : FRENTE[tipo] + (tipo === "chute" ? 0.55 * suave((y / e - 0.3) / 0.6) : tipo === "bote" ? 0.2 * suave((y / e - 0.15) / 0.35) : 0)) * e;  // no voleio, a perna vai esticada
    // o pé bom de cada um (um em cada cinco é canhoto); se ele vem do outro lado da bola, o outro. Numa bola com efeito, o que dá aquela curva
    const [px, pz] = corpo(i, s - 0.35), id = rot.atores[i].id ?? i * 31 + rot.i, bom: Pe = peBom(id), lado = (x - px) * uz - (z - pz) * ux, p: Pe = (tipo === "chute" && jeito !== "voleio" ? voo.efeito(s / dura) : null) ?? (tipo === "chute" && Math.abs(lado) > 0.5 * E ? (lado > 0 ? 0 : 1) : bom), noPe = tipo === "chute" || tipo === "toque" || tipo === "domina" || tipo === "bote", k = noPe && tipo !== "toque" ? (p ? -1 : 1) * LADO * e : 0;
    if (jeito === "voleio") {
      // de lado para o gol, com a bola na frente e do lado da perna que bate; o pé vai na direção do chute
      const g = para + (p ? -0.9 : 0.9), S = Math.sin(g), C = Math.cos(g), l0 = p ? -0.33 : 0.33, sx = Math.sin(para), sz = Math.cos(para);
      l.push({i, s, tipo, x, y, z, ux: S, uz: C, pe: p, forca, jeito, cx: x - (sx * 0.28 + S * 0.58 + C * l0) * e, cz: z - (sz * 0.28 + C * 0.58 - S * l0) * e, contato: {t: s, pe: p, x, y, z, ux: sx, uz: sz, r: voo.raio}, solto}); return;
    }
    l.push({i, s, tipo, x, y, z, ux, uz, pe: p, forca, jeito: jeito === "deitado" ? "passe" : jeito, cx: x - ux * f - uz * k, cz: z - uz * f + ux * k, contato: noPe ? {t: s, pe: p, x, y, z, ux, uz, r: voo.raio} : null, solto});
  };
  // os do roteiro
  let era = -1; const dono = Array.from({length: n + 1}, (_, k) => era = comEla(k / n, 0.4, era));
  for (const t of rot.toques) {
    if (t >= rot.tGol - 1e-4 && rot.fim !== "linha") continue;
    const s = t * dura, q = quadroEm(rot, t), y = bola(s)[2] / E, vem = vel(s - EPS, -1), vai = vel(s + EPS, 1), v0 = Math.hypot(...vem) / E, v1 = Math.hypot(...vai) / E;
    // no drible, quem toca é quem dribla, por mais perto que o marcador esteja
    const dri = rot.dribles?.find(d => t > d.ini - 1e-4 && t < d.t + 1e-4); let i = dri ? rot.atores.findIndex(a => a.k === dri.k) : comEla(t, 0.7);
    if (i < 0) { let md = 99; q.atores.forEach(([x, z], j) => { const e = Math.hypot(x - q.bola[0], z - q.bola[1]) + (quem[j] === "g" ? 1.5 : 0); if (e < md) { md = e; i = j; } }); }
    if (i < 0 || quem[i] === "g") continue;
    const ultimo = Math.abs(s - voo.chute * dura) < 0.02 && quem[i] === "a", forte = v0 > 10 && quem[i] === "d" && (rot.fim === "linha" || l.some(k => k.s > s - 0.7 && quem[k.i] !== "d" && k.forca > 2.75));
    const peito = y < 1.7 && v1 < 6.5; if (ultimo && y > 0.6 && rot.jogada.includes("x:peixe")) novo(i, s, "cabeca", vai, 0, false, "deitado");
    else if (y > (peito ? 1.2 : 1.35)) novo(i, s, v0 < 1 ? "lateral" : peito ? "peito" : "cabeca", peito && v0 >= 1 ? [-vem[0], -vem[1]] : vai);
    else if (dri?.tipo === "giro" && t < dri.ini + 1e-4) novo(i, s, "domina", [-vem[0], -vem[1]]);
    else if (forte) { if (rot.fim === "linha" && y < 0.6) novo(i, s, "bote", [-vem[0], -vem[1]], 0, false, "deitado"); else novo(i, s, y > 0.6 ? "corpo" : "bote", [-vem[0], -vem[1]]); }
    else novo(i, s, "chute", vai, v1 * 0.2, false, ultimo && rot.jogada.includes("x:carr") ? "deitado" : ultimo && y > 0.55 && rot.jogada.includes("x:vol") ? "voleio" : "passe");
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
    if (q.jeito === "voleio") continue; if (Math.abs(q.s - voo.chute * dura) < 0.02) { q.jeito = CAVA.test(rot.jogada) ? "cava" : DE_CHAPA.test(rot.jogada) ? "chapa" : POR_BAIXO.test(rot.jogada) ? "alto" : "forte"; continue; }
    const sobe = Math.max(...[0.15, 0.3, 0.45].map(d => bola(q.s + d)[2])) > 1.1 * E; q.jeito = sobe ? "alto" : quem[q.i] === "d" ? "forte" : "passe";
  }
  // no drible, o pé é o dele
  for (const d of rot.dribles ?? []) for (const q of l) if (rot.atores[q.i].k === d.k && q.contato && q.s > d.ini * dura - 0.02 && q.s < d.t * dura + 0.02) {
    const pe = peDoDrible({d, s: d.t * dura, ini: d.ini * dura, l: Math.cos(Math.atan2(q.ux, q.uz)) * d.lado > 0 ? 1 : -1, marca: false}); if (pe == null) continue; q.pe = q.contato.pe = pe; q.preso = true; if (d.tipo === "chapeu") q.jeito = "alto"; if (d.tipo === "elastico" && q.s < d.t * dura - 0.05) { q.solto = true; q.fora = -d.lado as 1 | -1; }
  }
  // o toque de quem segue com ela: empurra, sem chutar
  l.forEach((q, j) => { const prox = l[j + 1]; if (q.tipo === "chute" && prox?.i === q.i && prox.tipo !== "cabeca" && q.forca < 2.4 && q.jeito !== "alto") q.tipo = "toque"; });
  return l;
}

// ---------- o caminho ----------
// o x que fica perto de q (com os pesos w) e muda de velocidade o menos possível: mínimo de Σ w (x - q)² + Σ k (x'')²
function suaviza(qs: readonly Float64Array[], w: Float64Array, firme: Float64Array | number): Float64Array[] {
  const n = w.length, a = Float64Array.from(w), b = new Float64Array(n), c = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) { const k = typeof firme === "number" ? firme : firme[i]; a[i - 1] += k; a[i] += 4 * k; a[i + 1] += k; b[i - 1] -= 2 * k; b[i] -= 2 * k; c[i - 1] += k; }
  // o sistema tem cinco diagonais: LDLᵀ
  for (let i = 0; i < n; i++) {
    if (i + 1 < n) { const f = b[i] / a[i]; a[i + 1] -= f * b[i]; if (i + 2 < n) b[i + 1] -= f * c[i]; b[i] = f; }
    if (i + 2 < n) { const f = c[i] / a[i]; a[i + 2] -= f * c[i]; c[i] = f; }
  }
  return qs.map(q => {
    const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = w[i] * q[i] - (i > 0 ? b[i - 1] * x[i - 1] : 0) - (i > 1 ? c[i - 2] * x[i - 2] : 0);
    for (let i = 0; i < n; i++) x[i] /= a[i];
    for (let i = n - 2; i >= 0; i--) x[i] -= b[i] * x[i + 1] + (i + 2 < n ? c[i] * x[i + 2] : 0);
    return x;
  });
}
// por onde um ator anda: perto do roteiro (q), nos lugares dos toques dele na hora certa, e sem passar do que uma pessoa corre
// (desvios: por onde ele passa para não bater em alguém)
type Ponto = Pick<Toque, "s" | "cx" | "cz">;
function caminho(q: [number, number][], toques: Toque[], n: number, dt: number, E: number, desvios: readonly Ponto[] = []): [Float64Array, Float64Array] {
  const x = Float64Array.from(q, p => p[0]), z = Float64Array.from(q, p => p[1]), w = new Float64Array(n + 1).fill(1);
  // perto de um toque, o roteiro (visto de cima, com a bola longe da camisa) vale pouco: quem manda é a bola
  for (const t of toques) for (let k = 0; k <= n; k++) w[k] = Math.min(w[k], 0.01 + suave((Math.abs(k * dt - t.s) - 0.25) / 0.7));
  for (const t of desvios) { const k = lim(Math.round(t.s / dt), 0, n); x[k] = t.cx; z[k] = t.cz; w[k] = 1500; }
  for (const t of toques) { const k = lim(Math.round(t.s / dt), 0, n); x[k] = t.cx; z[k] = t.cz; w[k] = 1e7; }
  // onde ele correria (ou arrancaria) mais do que pode, o caminho fica mais liso, só naquele trecho
  let px: Float64Array = x, pz: Float64Array = z; const tau = new Float64Array(n + 1).fill(0.17), k = new Float64Array(n + 1), muda = new Uint8Array(n + 1);
  for (let vez = 0; vez < 24; vez++) {
    for (let j = 0; j <= n; j++) k[j] = (tau[j] / dt) ** 4;
    [px, pz] = suaviza([x, z], w, k); muda.fill(0); let passa = false;
    for (let j = 1; j < n; j++) if (Math.hypot(px[j + 1] - px[j - 1], pz[j + 1] - pz[j - 1]) / (2 * dt) >= CORRE * E || Math.hypot(px[j + 1] - 2 * px[j] + px[j - 1], pz[j + 1] - 2 * pz[j] + pz[j - 1]) / (dt * dt) >= ARRANCA * E) { passa = true; const R = Math.round((0.2 + Math.min(1, tau[j]) * 0.6) / dt); for (let i = Math.max(0, j - R); i <= Math.min(n, j + R); i++) muda[i] = 1; }
    if (!passa) break; for (let j = 0; j <= n; j++) if (muda[j]) tau[j] = Math.min(0.8, tau[j] * 1.16);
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
export function prepararElenco(roteiro: Roteiro, escala: number, voo: Voo, altura: readonly number[] = []): Elenco { const p = elencoAosPoucos(roteiro, escala, voo, altura); for (;;) { const r = p.next(); if (r.done) return r.value; } }
/** o mesmo, em pedaços curtos: a cada next(), um deles. Para o campinho, que não pode parar enquanto a cena é preparada */
export function* elencoAosPoucos(roteiro: Roteiro, escala: number, voo: Voo, altura: readonly number[] = []): Generator<undefined, Elenco> {
  const E = escala, rot = fechaBarreira(roteiro, E), dura = rot.dur / 1000, n = Math.ceil(dura * FPS), dt = dura / n, toques = osToques(rot, voo, E, n, dura, altura), lance = lanceDele(rot),
    // o goleiro se firma pouco antes do chute e fica onde está até saltar: o caminho dele no roteiro, dali em diante, é o do salto (goleiro.ts)
    firme = rot.salto ? Math.min(rot.salto.t, voo.chute) - 0.16 / dura : 1, Q = Array.from({length: n + 1}, (_, k) => { const q = quadroEm(rot, k / n).atores; return k / n > firme ? q.map((p, i) => rot.atores[i].papel === "g" ? lugarEm(rot.atores[i].q, firme) as Lugar : p) : q; }), noTempo = (s: number) => lim(Math.round(s / dt), 0, n);
  yield; juntoDaBola(rot, Q, t => voo.bola(t), n, dt, E); yield;
  const faz = (a: Roteiro["atores"][number], i: number): Ator => {
    const e = E * (altura[i] ?? 1), meus = toques.filter(q => q.i === i), [px, pz] = caminho(Q.map(q => q[i]), meus.filter(q => !q.solto), n, dt, E);
    // os toques de quem conduz: um pouco à frente dele, no caminho
    for (const q of meus) if (q.solto) {
      const k = noTempo(q.s), a = Math.max(0, k - 3), b = Math.min(n, k + 3), vx = px[b] - px[a], vz = pz[b] - pz[a], v = Math.hypot(vx, vz) || 1, ux = q.ux = vx / v, uz = q.uz = vz / v, f = FRENTE.toque * e;
      q.cx = px[k]; q.cz = pz[k]; q.x = q.cx + ux * f; q.z = q.cz + uz * f; let cx = ux, cz = uz; if (q.fora) { const l = uz * q.fora < 0 ? -1 : 1; q.x += uz * l * 0.32 * e; q.z -= ux * l * 0.32 * e; cx = uz * l; cz = -ux * l; }
      if (q.contato) Object.assign(q.contato, {x: q.x, z: q.z, ux: cx, uz: cz});
    }
    return {x: px, z: pz, dir: new Float64Array(n + 1), toques: meus, dribles: (rot.dribles ?? []).filter(d => d.k === a.k || (d.de === a.k && a.papel !== "g")).map(d => ({d, s: d.t * dura, ini: d.ini * dura, l: d.lado, marca: d.de === a.k})), quedas: [], passos: criarPassada(a.id ?? i), mem: criarMemoria(), vez: null, feitos: 0, quadros: new Float32Array((n + 1) * LARGO), e};
  };
  const atores: Ator[] = []; for (let i = 0; i < rot.atores.length; i++) { atores.push(faz(rot.atores[i], i)); yield; }
  yield* semBater(rot, atores, n, dt, E, (i, desvios) => { const o = atores[i]; [o.x, o.z] = caminho(Q.map(q => q[i]), o.toques.filter(q => !q.solto), n, dt, E, desvios); });
  const g = atores[rot.atores.findIndex(a => a.papel === "g")], planeja = (): Plano => g ? planoDoGoleiro(rot, voo, t => [em(g.x, t), em(g.z, t)], dura, g.e) : {tipo: "olha"};
  let plano = planeja();
  // na ponte e na defesa em pé, ele sai de onde está quando começa (goleiro.ts), que pode ser um pouco antes do chute. Antes disso, dá um
  // passo para o lado: no gol, a bola não passa por dentro dele
  if (plano.tipo === "ponte" || plano.tipo === "empe") {
    const comeca = (q: {ini: number}) => noTempo(Math.min(voo.chute * dura, lance * dura + q.ini)), para = (k: number) => { for (let j = k + 1; j <= n; j++) { g.x[j] = g.x[k]; g.z[j] = g.z[k]; } }; let k = comeca(plano); para(k);
    const d = passoDoGoleiro(rot, voo, t => [em(g.x, t), em(g.z, t)], g.e); if (d) for (let j = 0; j <= n; j++) g.x[j] += d * suave(((j - k) * dt + 0.95) / 0.9);
    // (ele ainda vinha correndo, e o salto sai mais cedo do que se pensava: é de lá que ele sai)
    plano = planeja(); for (let vez = 0; vez < 4 && "ini" in plano; vez++) { const q = comeca(plano as {ini: number}); if (q >= k) break; k = q; para(k); plano = planeja(); }
  }
  const bola = aBola(toques.map(q => ({...q})), voo, dura);  // (no campinho, os toques mudam de lugar depois)
  // quem vai ao chão
  for (const q of toques) {
    const o = atores[q.i], l = q.pe ? -1 : 1, daqui = Math.abs(q.s - voo.chute * dura) < 0.02 && rot.atores[q.i].papel === "a";
    if (daqui && rot.jogada.includes("x:carr")) o.quedas.push({tipo: "carrinho", s: q.s, ate: q.s + 1.3, l});
    else if (daqui && q.tipo === "cabeca" && rot.jogada.includes("x:peixe")) o.quedas.push({tipo: "peixe", s: q.s, ate: q.s + 1.4, l});
    else if (daqui && rot.cai) o.quedas.push({tipo: "lado", s: q.s + 0.12, ate: q.s + 1.4, l: -l as 1 | -1});
    else if (rot.fim === "linha" && q.tipo === "bote" && Math.abs(q.s - rot.tGol * dura) < 0.02) o.quedas.push({tipo: "carrinho", s: q.s, ate: dura + 9, l});
  }
  // o gol comemorado de joelhos: escorrega quando termina a corrida
  if (rot.festa === "joelhos") { const a = rot.atores.findIndex(a => a.papel === "a"), s = rot.tGol * dura + 1.25; if (a >= 0) atores[a].quedas.push({tipo: "joelhos", s, ate: dura + 9, l: 1}); }
  // no abraço, um olha para o outro
  const abraca = rot.festa === "abraco" ? Math.ceil((rot.tGol * dura + 0.9) / dt) : n + 1, ataca = (i: number) => "abc".includes(rot.atores[i].papel);
  const olhado = (i: number) => (k: number): number[] => { if (k < abraca || !ataca(i)) return bola(k / n); let m = 99, p: number[] | null = null; atores.forEach((q, j) => { if (j === i || !ataca(j)) return; const d = Math.hypot(q.x[k] - atores[i].x[k], q.z[k] - atores[i].z[k]); if (d < m) { m = d; p = [q.x[k], q.z[k]]; } }); return p ?? bola(k / n); };
  for (let i = 0; i < atores.length; i++) { const o = atores[i]; olhar(o, rot.atores[i].papel, olhado(i), n, dt, E); yield; for (const d of o.dribles) d.l = Math.cos(o.dir[noTempo(d.marca ? d.s : d.ini)]) * d.d.lado > 0 ? 1 : -1; for (const d of o.dribles) if (d.marca && d.d.cai) o.quedas.push({tipo: "caido", s: d.s + 0.16, ate: dura + 9, l: -d.l as 1 | -1}); }
  // na bola pelo alto, o adversário mais perto sobe junto
  for (const q of toques) if (q.tipo === "cabeca" && q.jeito !== "alto" && !atores[q.i].quedas.some(d => d.s === q.s)) {
    const k = noTempo(q.s), dele = rot.atores[q.i].papel === "d"; let m = 2.4 * E, o: Ator | null = null;
    atores.forEach((p, i) => { const {papel} = rot.atores[i], d = Math.hypot(p.x[k] - atores[q.i].x[k], p.z[k] - atores[q.i].z[k]); if (papel !== "g" && (papel === "d") !== dele && d < m && !p.toques.some(t => Math.abs(t.s - q.s) < 0.9) && !p.quedas.some(t => Math.abs(t.s - q.s) < 0.9)) { m = d; o = p; } });
    if (o) (o as Ator).toques = [...(o as Ator).toques, {...q, i: atores.indexOf(o), s: q.s + 0.04, y: 1.9 * E, solto: true, contato: null}];
  }
  return {rot, atores, escala, voo, plano, n, dura, toques, bola};
}
// no roteiro, a bola de quem a leva fica longe da camisa, para ser vista de cima; aqui ele vai atrás dela, a um passo
function juntoDaBola(rot: Roteiro, Q: [number, number][][], bola: (t: number) => number[], n: number, dt: number, E: number) {
  const f = FRENTE.toque * E, salto = Math.max(1, Math.round(0.12 / dt));
  rot.atores.forEach((a, i) => {
    if (a.papel === "g") return; const giros = (rot.dribles ?? []).filter(d => d.tipo === "giro" && d.k === a.k), tem = Q.map((q, k): boolean => { if (giros.some(d => k / n > d.ini - 0.05 && k / n < d.t + 0.01)) return false; const [x, y] = lugarEm(a.q, k / n), b = lugarEm(rot.bola, k / n); return b[2] < 0.06 && Math.abs(x - b[0]) < 0.12 && Math.abs(Math.abs(y - b[1]) - NO_PE) < 0.12; });
    let ux = 0, uz = 0; const passa = Math.round(0.9 / dt), D: (Lugar | null)[] = Q.map(() => null); for (let k = 0; k <= n; k++) {
      if (!tem[k] || !(tem[Math.max(0, k - 3)] && tem[Math.min(n, k + 3)])) continue;
      const p = bola(Math.max(0, k - salto) / n), q = bola(Math.min(n, k + salto) / n), dx = q[0] - p[0], dz = q[1] - p[1], v = Math.hypot(dx, dz), w = suave((v / E / (2 * salto * dt) - 0.6) / 1.5); if (!ux && !uz) { ux = 0; uz = Math.sign(bola(k / n)[1] - Q[k][i][1]) || -1; }
      if (v > 1e-6) { ux += (dx / v - ux) * w; uz += (dz / v - uz) * w; const m = Math.hypot(ux, uz) || 1; ux /= m; uz /= m; } const b = bola(k / n); D[k] = [b[0] - ux * f - Q[k][i][0], b[1] - uz * f - Q[k][i][1]];
    }
    // antes de ela chegar e depois de ele a soltar, volta aos poucos para o lugar do roteiro
    const de: number[] = [], ate: number[] = []; for (let k = 0, u = -1e9; k <= n; k++) { if (D[k]) u = k; de[k] = u; } for (let k = n, u = 1e9; k >= 0; k--) { if (D[k]) u = k; ate[k] = u; }
    for (let k = 0; k <= n; k++) { let [x, z] = Q[k][i]; const a = D[de[k]], b = D[ate[k]], wa = a ? 1 - suave((k - de[k]) / passa) : 0, wb = b && ate[k] !== de[k] ? 1 - suave((ate[k] - k) / passa) : 0, m = Math.max(1, wa + wb); if (a) { x += a[0] * wa / m; z += a[1] * wa / m; } if (b && wb) { x += b[0] * wb / m; z += b[1] * wb / m; } Q[k][i] = [x, z]; }
  });
}
// ninguém atravessa ninguém: de dois que passam perto demais, sai do caminho quem não está para tocar na bola
const LARGURA = 0.72;  // m, de um corpo ao outro
function* semBater(rot: Roteiro, atores: Ator[], n: number, dt: number, E: number, refaz: (i: number, desvios: readonly Ponto[]) => void): Generator<undefined, void> {
  const desvios = atores.map((): Ponto[] => []), livre = (o: Ator, k: number) => Math.min(9, ...o.toques.map(q => Math.abs(q.s - k * dt)));
  for (let volta = 0; volta < 6; volta++) for (let i = 0; i < atores.length; i++) for (let j = i + 1; j < atores.length; j++) {
    if (rot.barreira?.includes(rot.atores[i].k) || rot.barreira?.includes(rot.atores[j].k)) continue;
    const a = atores[i], b = atores[j]; let m = LARGURA * E, em = -1; for (let k = 0; k <= n; k += 2) { const dx = a.x[k] - b.x[k], dz = a.z[k] - b.z[k]; if (Math.abs(dx) < m && Math.abs(dz) < m) { const d = Math.hypot(dx, dz); if (d < m) { m = d; em = k; } } }
    if (em < 0) continue;
    // quem sai: o que está mais longe de um toque; o goleiro, nunca
    const preso = (q: number) => rot.atores[q].papel === "g" || atores[q].dribles.some(d => d.marca && d.d.tipo === "caneta"), la = preso(i) ? -1 : livre(a, em), lb = preso(j) ? -1 : livre(b, em), sai = la > lb ? a : b, fica = sai === a ? b : a, w = Math.max(la, lb) < 0.25 ? 0.4 : 1;
    let ux = sai.x[em] - fica.x[em], uz = sai.z[em] - fica.z[em], d = Math.hypot(ux, uz); if (d < 0.15 * E) { const k0 = Math.max(0, em - 2), k1 = Math.min(n, em + 2), vx = fica.x[k1] - fica.x[k0], vz = fica.z[k1] - fica.z[k0], v = Math.hypot(vx, vz) || 1, l = ux * vz - uz * vx < 0 ? -1 : 1; ux = vz / v * l; uz = -vx / v * l; d = 1; }
    const falta = (LARGURA * 1.04 * E - m) * w, q = sai === a ? i : j; desvios[q].push({s: em * dt, cx: sai.x[em] + ux / d * falta, cz: sai.z[em] + uz / d * falta}); refaz(q, desvios[q]); yield;
  }
}
// para onde cada um olha: para onde corre; devagar, para a bola; no toque, para onde ele manda. Sem virar mais depressa do que dá
function olhar(o: Ator, papel: Papel, bola: (k: number) => number[], n: number, dt: number, E: number) {
  const alvo = new Float64Array(n + 1), w = new Float64Array(n + 1).fill(1), goleiro = papel === "g", presos: [number, number][] = []; let era = 0;
  for (let k = 0; k <= n; k++) {
    const a = Math.max(0, k - 2), b = Math.min(n, k + 2), vx = (o.x[b] - o.x[a]) / ((b - a) * dt) / E, vz = (o.z[b] - o.z[a]) / ((b - a) * dt) / E, v = Math.hypot(vx, vz), q = bola(k), paraBola = Math.atan2(q[0] - o.x[k], q[1] - o.z[k]);
    // quem marca recua (ou anda de lado) de frente para a bola que está perto; mais depressa do que isso, vira e corre
    const vai = giro(Math.atan2(vx, vz) - paraBola), marca = papel === "d" ? suave((Math.abs(vai) - 0.6) / 0.7) * (1 - suave((Math.hypot(q[0] - o.x[k], q[1] - o.z[k]) / E - 9) / 5)) : 0;
    let d = goleiro ? paraBola : paraBola + vai * suave((v - 0.9 - 2.5 * marca) / 1.5);
    for (const q of o.toques) { const u = k * dt - q.s; if (Math.abs(u) < dt * 0.75) { d = virado(Math.atan2(q.ux, q.uz), vx, vz); w[k] = 1e5; if (presos[presos.length - 1]?.[0] !== k) presos.push([k, d]); } else if (u > -0.4 && u < 0.12) w[k] = Math.min(w[k], 0.02); }
    if (!k) era = d; era += giro(d - era); alvo[k] = era;
  }
  // de um toque ao outro, ele vira pelo lado mais curto; o que pede para virar pelo outro lado vale pouco
  for (let j = 0; j < presos.length; j++) presos[j][1] = j ? presos[j - 1][1] + giro(presos[j][1] - presos[j - 1][1]) : alvo[presos[0][0]];
  for (let j = 1; j < presos.length; j++) { const [a, p] = presos[j - 1], [b, q] = presos[j]; for (let k = a; k <= b; k++) { const r = p + (q - p) * (k - a) / (b - a || 1), g = giro(alvo[k] - r); alvo[k] = r + g; if (k > a && k < b) w[k] *= 1 - 0.97 * suave((Math.abs(g) - 1.4) / 1.2); } }
  if (presos.length) { const [a, p] = presos[presos.length - 1]; era = p; for (let k = a; k <= n; k++) { era += giro(alvo[k] - era); alvo[k] = era; } }
  for (let tau = 0.12; tau < 2; tau *= 1.2) { [o.dir] = suaviza([alvo], w, (tau / dt) ** 4); let m = 0; for (let k = 1; k <= n; k++) m = Math.max(m, Math.abs(o.dir[k] - o.dir[k - 1]) / dt); if (m < GIRO) break; }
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
    const prox = o.toques.find(q => q.contato && q.s > s), fintas = o.dribles.filter(d => !d.marca), pedala = fintas.flatMap(pedaladas).filter(q => q.t > s).sort((a, b) => a.t - b.t)[0];
    if (pedala && pedala.t - s < 0.6 && !(prox && prox.s < pedala.t - 0.02)) o.passos.marcado = encontroDaPedalada(pedala, apoio(v));
    else if (prox && prox.s - s < 0.95) {
      // quem só empurra a bola usa o pé que vai estar mais perto da hora
      if (prox.tipo === "toque" && !prox.preso && o.vez !== prox) { o.vez = prox; const f = cadencia(v) * (prox.s - s), B = apoio(v), erra = (pe: Pe) => { const d = B + (1 - B) * 0.78 - pontoDo(o.passos, pe) - f; return Math.abs(d - Math.round(d)); }; prox.contato!.pe = prox.pe = erra(0) + (prox.pe ? 0.08 : 0) < erra(1) + (prox.pe ? 0 : 0.08) ? 0 : 1; }
      const l = prox.pe ? -1 : 1, B = apoio(v), firme = prox.tipo === "chute";
      o.passos.marcado = firme ? {t: prox.s, pe: prox.pe ? 0 : 1, fase: B * 0.34, x: prox.x - l * prox.uz * 0.25 * E - prox.ux * 0.13 * E, z: prox.z + l * prox.ux * 0.25 * E - prox.uz * 0.13 * E} : {t: prox.s, pe: prox.pe, fase: B + (1 - B) * 0.78};
      if (firme && prox.y / E > 0.55) { o.passos.marcado.x = prox.cx - l * prox.uz * 0.1 * E; o.passos.marcado.z = prox.cz + l * prox.ux * 0.1 * E; }
    } else o.passos.marcado = null;
    const marca = o.dribles.find(d => d.marca && s > d.ini - 0.6 && s < d.s + 0.5), cerca = marca && !goleiro ? janela(s, marca.ini - 0.6, marca.ini - 0.2, marca.s + 0.2, marca.s + 0.5) : 0;
    andar(o.passos, c, E, dt, s, goleiro ? gol && s - fim > 0.7 ? SOLTO : NA_ESPERA : cerca ? {abre: SOLTO.abre + (marca!.d.tipo === "caneta" ? 0.22 : 0.1) * cerca, baixa: 0.03 * cerca} : SOLTO);
    // na pedalada, o pé por cima da bola
    let guia: Guia | null = null; for (const q of fintas.flatMap(pedaladas)) { const w = (s - q.t) / 0.17; if (Math.abs(w) < 1) { const [a, f, y, k] = porCima(w), [bx, bz] = el.bola(s / dura), l = q.pe ? -1 : 1, S = Math.sin(c.dir), C = Math.cos(c.dir); guia = {pe: q.pe, x: bx + (l * a * C + f * S) * E, y, z: bz + (f * C - l * a * S) * E, k}; } }
    // o gesto em curso: o do toque mais recente que já começou
    let t: Toque | null = null, contato: Contato | null = null; for (const q of o.toques) { const u = s - q.s; if (u > -0.38 && u < 0.55 && q.tipo !== "toque" && q.tipo !== "corpo" && !o.quedas.some(d => d.s === q.s)) t = q; if (q.contato && noContato(u) > 0 && (!contato || Math.abs(u) < Math.abs(s - contato.t))) contato = q.contato; }
    const u = t ? s - t.s : 0, pulo = t?.tipo === "cabeca" ? lim(t.y / E - 1.55, 0, 0.62) : 0, gesto: Gesto | null = t && t.tipo !== "lateral" ? {tipo: t.tipo as Gesto["tipo"], u, direita: t.pe === 1, forca: t.jeito === "passe" ? lim(t.forca * 0.8, 0.9, 1.6) : 1.6, jeito: t.jeito, pulo} : null, lado = o.toques.find(q => q.tipo === "lateral"), depois = s - fim;
    const r = emPe(o.passos, o.mem, c, E, s, gesto, contato, t, p => {
      if (goleiro && depois > 0.55 && gol) return mistura(naEspera(p), mistura(p, [CINTURA, CABISBAIXO, LAMENTA][Math.round(rot.gx) % 3], 0.95), suave((depois - 0.55) / 0.5));
      if (goleiro) return {...naEspera(p), y: 0.07 * Math.max(0, 1 - ((s - chute + 0.1) / 0.13) ** 2)};
      for (const d of o.dribles) if (s > d.ini - 1 && s < d.s + 1.2) p = noDrible(p, d, s);
      if (lado && s < lado.s + 0.4) p = mistura(p, NAS_MAOS, 1 - suave((s - lado.s - 0.05) / 0.35));
      // a emoção depois do lance: quem marcou vibra correndo; na chance perdida, a mão na cabeça
      if (depois > 0.25) {
        const k = suave((depois - 0.3 - (i % 3) * 0.12) / 0.4), ataca = a.papel !== "d", corre = suave((v - 0.35) / 1.1), q = ataca ? gol ? vibra(rot.festa, a.papel === "a", i, depois) : LAMENTA : gol ? [CINTURA, LAMENTA, CABISBAIXO][i % 3] : null;
        if (q) { const m = mistura(p, q, k * (ataca ? 1 : 1 - 0.75 * corre)); p = {...m, y: p.y + (ataca && gol && q === VIBRA ? Math.max(0, Math.sin(depois * 7 + i)) * 0.14 * k * (1 - suave((v - 0.6) / 0.6)) : 0)}; }
      }
      return p;
    }, guia);
    const at = k * LARGO; JUNTAS.forEach((j, m) => { o.quadros[at + m] = r.postura[j]; }); o.quadros[at + LARGO - 1] = r.alt; o.feitos = k + 1;
  }
}
/** o gesto de quem comemora (s: desde o gol): quem marcou, o da cena; os outros, cada um do seu jeito; no abraço, todos se juntam */
function vibra(festa: Roteiro["festa"], marcou: boolean, i: number, s: number): Postura {
  if (festa === "abraco") return mistura(marcou || i % 2 ? VIBRA : soco(s + i), ABRACA, suave((s - 1.1) / 0.5));
  const f = marcou ? festa : i % 2 ? "soco" : "bracos"; return f === "soco" ? soco(s + i) : f === "bracos" && marcou || f === "joelhos" ? ABERTOS : VIBRA;
}
/** alt: a altura do quadril, a da passada; quadril: a do salto do goleiro, e quanto vale; maos: o que as mãos procuram */
export interface Instante {x: number; y: number; dir: number; postura: Postura; alt: number; quadril?: [number, number]; maos?: Maos; /** no chão (chao.ts): quanto, e quanto ainda está no ar */ solo?: [number, number]}
/** onde está e o que faz o ator i no instante t (0 a 1) */
export function instante(el: Elenco, i: number, t: number): Instante {
  const {rot, n, dura} = el, o = el.atores[i], p = lim(t) * n, k = Math.min(n - 1, Math.floor(p)), f = p - k; if (o.feitos < k + 2) ate(el, i, k + 1);
  const A = k * LARGO, B = A + LARGO, postura = {} as Postura; JUNTAS.forEach((j, m) => { postura[j] = o.quadros[A + m] + (o.quadros[B + m] - o.quadros[A + m]) * f; });
  const alt = o.quadros[A + LARGO - 1] + (o.quadros[B + LARGO - 1] - o.quadros[A + LARGO - 1]) * f, x = em(o.x, t), y = em(o.z, t), dir = em(o.dir, t);
  if (rot.atores[i].papel === "g") {
    // no lance, o que está em goleiro.ts
    const u = (t - lanceDele(rot)) * dura, [bx, bz, bh] = el.bola(t), l = goleiroEm(el.plano, u, postura, [bx, bh, bz], o.e); if (!l) return {x, y, dir, postura, alt};
    // levou o gol: fica um pouco no chão e se ajoelha, de cabeça baixa
    const cai = l.quadril ? suave((t - rot.tGol) * dura - 1.15) : 0; if (cai > 0 && (!rot.fim || rot.fim === "gol")) return {x: l.x === l.x ? l.x : x, y: l.z === l.z ? l.z : y, dir: dir + giro(0 - dir) * l.frente, postura: mistura(l.postura, DERROTA, cai), alt, quadril: [l.quadril![0] + (0.4 - l.quadril![0]) * cai, 1], solo: [Math.min(1, cai * 6), 0], maos: l.maos && {...l.maos, E: [l.maos.E[0], l.maos.E[1] * Math.max(0, 1 - cai * 4)], D: [l.maos.D[0], l.maos.D[1] * Math.max(0, 1 - cai * 4)]}};
    const so = alturaDe(l.postura), sai = "ini" in el.plano ? suave((u - el.plano.ini) / 0.2) : 1;
    return {x: l.x === l.x ? l.x : x, y: l.z === l.z ? l.z : y, dir: dir + giro(0 - dir) * l.frente, postura: l.postura, alt: alt + (so - alt) * sai, quadril: l.quadril, maos: l.maos};
  }
  // quem está no chão
  for (const q of o.quedas) {
    // no carrinho, o tornozelo vai até a bola
    const b = q.tipo === "carrinho" ? o.toques.find(b => b.contato && Math.abs(b.s - q.s) < 0.02)?.contato : null, S = Math.sin(dir), C = Math.cos(dir), local = (p: [number, number, number]): [number, number, number] => { const dx = (p[0] - x) / o.e, dz = (p[2] - y) / o.e; return [dx * C - dz * S, p[1], dx * S + dz * C]; };
    const c = noChao(q, t * dura, b ? local(peNaBola(b, o.e, dir)) : null); if (c) return {x, y, dir, postura: mistura(postura, c.postura, c.k), alt, quadril: [c.alt, c.k], solo: [c.k, c.livre]};
  }
  const lado = o.toques.find(q => q.tipo === "lateral"); if (!lado) return {x, y, dir, postura, alt};
  // no lateral, as mãos levam a bola até a hora de soltar
  const w = 1 - suave((t * dura - lado.s) / 0.12), [bx, bz, bh] = w > 0 ? el.bola(Math.min(t, lado.s / dura)) : [0, 0, 0]; return {x, y, dir, postura, alt, maos: w > 0 ? {E: [[bx, bh, bz], w], D: [[bx, bh, bz], w], bola: 1} : undefined};
}
/** o ator i continua de onde o corpo dele está: a passada e a última postura são as de quem já vinha se mexendo (no mundo da cena, e no
 *  instante 0 dela) */
export function continua(el: Elenco, i: number, passos: Passada, mem: Memoria) {
  const o = el.atores[i]; if (o.feitos || !mem.ultima) return; o.passos = passos; o.mem = {...mem, falta: null, t: 0, chave: o, quando: 0}; JUNTAS.forEach((j, m) => { o.quadros[m] = mem.ultima![j]; }); o.quadros[LARGO - 1] = mem.alt; o.feitos = 1;
}
/** onde o ator i está no instante t, sem o corpo: para quem só precisa do lugar dele */
export const lugarDe = (el: Elenco, i: number, t: number): [x: number, z: number, dir: number] => { const o = el.atores[i]; return [em(o.x, t), em(o.z, t), em(o.dir, t)]; };
