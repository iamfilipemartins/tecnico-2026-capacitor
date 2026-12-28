// Os movimentos dos jogadores: a partir do roteiro (por onde cada um passa e quando a bola é tocada), a postura de cada
// um em cada instante. Correr, andar de lado, chutar, cabecear, defender e comemorar são posturas (ângulos das juntas) que
// se misturam. A mesma cena dá sempre os mesmos movimentos, em qualquer ordem de instantes.
import {Quaternion, Vector3} from "three";
import {quadroEm, type AtorCena, type Roteiro} from "@jogo/motor/replay";
import {PERNA, type Jogador} from "./corpo.ts";
import {goleiroEm, planoDoGoleiro, type Maos, type Plano} from "./goleiro.ts";
import {base, com, espelho, giro, janela, lim, mistura, sequencia, suave, type Postura} from "./postura.ts";
import type {Voo} from "./voo.ts";

// a corrida: fase de 0 a 2π por volta (dois passos); f: quão rápido, de 0 (andando) a 1 (no pique)
function corrida(fase: number, f: number): Postura {
  const perna = (a: number) => { const s = Math.sin(a), c = Math.cos(a); return {q: 0.12 + 0.12 * f + (0.34 + 0.46 * f) * s, j: 0.16 + (0.65 + 1 * f) * Math.max(0, Math.cos(a + 0.35)) ** 1.5 + 0.12 * Math.max(0, -s), t: -0.05 - 0.45 * f * Math.max(0, -s) * Math.max(0, c + 0.5) + 0.12 * Math.max(0, s)}; };
  const e = perna(fase), d = perna(fase + Math.PI), s = Math.sin(fase), br = 0.3 + 0.5 * f;
  return {...base, tronco: 0.07 + 0.17 * f, torce: 0.16 * s * (0.5 + 0.5 * f), tomba: 0.03 * Math.cos(fase), cabeca: -0.05 - 0.1 * f, olha: -0.12 * s, omE: -0.05 - br * s, omD: -0.05 + br * s, omEa: 0.17, omDa: 0.17, coE: 0.8 + 0.75 * f - 0.25 * s, coD: 0.8 + 0.75 * f + 0.25 * s,
    qE: e.q, jE: e.j, tE: e.t, qD: d.q, jD: d.j, tD: d.t, qEa: 0.03, qDa: 0.03, y: 0.045 * f * Math.abs(Math.sin(fase + 0.6))};
}
// o chute com a perna direita (o espelho para a esquerda): arma, bate e acompanha
const ARMA = com({tronco: 0.02, torce: -0.45, tomba: 0.1, cabeca: 0.25, omE: 0.65, omEa: 1.05, coE: 0.4, omD: -0.5, omDa: 0.55, coD: 0.7, qE: 0.32, qEa: 0.02, jE: 0.42, qD: -0.68, qDa: 0.2, jD: 1.65, tD: -0.6});
const BATE = com({tronco: 0.16, torce: 0.1, tomba: 0.16, cabeca: 0.3, omE: 0.1, omEa: 1.1, coE: 0.35, omD: 0.05, omDa: 0.65, coD: 0.5, qE: 0.1, qEa: -0.02, jE: 0.3, qD: 0.5, qDa: 0.12, jD: 0.3, tD: -0.6});
const SEGUE = com({tronco: 0.05, torce: 0.45, tomba: 0.1, cabeca: 0.05, omE: -0.45, omEa: 0.75, coE: 0.45, omD: 0.7, omDa: 0.45, coD: 0.5, qE: -0.05, qEa: 0, jE: 0.16, tE: -0.35, qD: 1.35, qDa: -0.08, jD: 0.28, tD: -0.4, y: 0.04});
const SOBE = com({tronco: -0.3, cabeca: -0.3, omE: 0.5, omEa: 0.95, coE: 1, omD: 0.5, omDa: 0.95, coD: 1, qE: -0.2, jE: 0.95, tE: -0.5, qD: 0.1, jD: 0.75, tD: -0.5});
const CABECEIA = com({tronco: 0.42, cabeca: 0.25, omE: -0.5, omEa: 0.8, coE: 1.1, omD: -0.5, omDa: 0.8, coD: 1.1, qE: 0.35, jE: 0.4, tE: -0.5, qD: 0.2, jD: 0.55, tD: -0.5});
// o goleiro na espera, com os joelhos dobrados e as mãos na frente (o lance dele está em goleiro.ts)
export const ESPERA = com({tronco: 0.42, cabeca: -0.32, omE: 0.35, omEa: 0.5, coE: 1.05, omD: 0.35, omDa: 0.5, coD: 1.05, qE: 0.62, qEa: 0.24, jE: 0.98, tE: 0.36, qD: 0.62, qDa: 0.24, jD: 0.98, tD: 0.36});
const VIBRA = com({tronco: -0.12, cabeca: -0.22, omE: 2.55, omEa: 0.5, coE: 0.4, omD: 2.55, omDa: 0.5, coD: 0.4});
const LAMENTA = com({tronco: 0.12, cabeca: 0.42, omE: 2.15, omEa: 0.75, coE: 2.25, omD: 2.15, omDa: 0.75, coD: 2.25});
const CINTURA = com({tronco: 0.12, cabeca: 0.42, omE: -0.42, omEa: 0.72, coE: 1.5, omD: -0.42, omDa: 0.72, coD: 1.5});

const PARADO = com({tronco: 0.12, qE: 0.2, jE: 0.36, tE: 0.16, qD: 0.2, jD: 0.36, tD: 0.16, qEa: 0.12, qDa: 0.12, coE: 0.6, coD: 0.6, omEa: 0.24, omDa: 0.24, y: 0});
/** parado, andando ou correndo a v m/s, na fase da corrida */
export const emPe = (v: number, fase: number): Postura => mistura(PARADO, corrida(fase, lim((v - 1) / 6)), suave((v - 0.35) / 1.1));
/** o goleiro na espera, de frente para a bola, mexendo os pés de lado */
export const naEspera = (v: number, fase: number): Postura => { const passo = lim(v / 3) * 0.3, s = Math.sin(fase * 2); return {...ESPERA, qEa: 0.24 + passo * (1 + s), qDa: 0.24 + passo * (1 - s), jE: 0.98 + passo * s, jD: 0.98 - passo * s}; };
/** a postura p com o chute, u segundos depois do toque (antes dele, arma), com a perna direita ou a esquerda */
export function chutando(p: Postura, u: number, forca: number, direita: boolean): Postura {
  if (u < -0.4 || u > 0.55) return p;
  const mov = sequencia([[-0.14, ARMA], [0, BATE], [0.17, SEGUE]], u);
  return mistura(p, direita ? mov : espelho(mov), noChute(u, forca));
}
// os gestos do campinho ao vivo (campo.ts), com a perna direita (o espelho para a esquerda)
const DOMINA = com({tronco: 0.1, torce: -0.12, cabeca: 0.38, omE: 0.2, omEa: 0.75, coE: 0.5, omD: -0.1, omDa: 0.6, coD: 0.6, qE: 0.2, qEa: 0.02, jE: 0.42, tE: 0.18, qD: 0.62, qDa: 0.16, jD: 0.5, tD: 0.15});
const ESTICA = com({tronco: 0.34, torce: 0.2, tomba: 0.12, cabeca: 0.1, omE: 0.9, omEa: 0.85, coE: 0.5, omD: -0.7, omDa: 0.7, coD: 0.5, qE: 0.55, qEa: 0.12, jE: 1.35, tE: 0.3, qD: 1.12, qDa: 0.06, jD: 0.2, tD: -0.1});
const SEGURA = com({tronco: 0.12, cabeca: 0.12, omE: 0.75, omEa: 0.12, coE: 1.35, omD: 0.75, omDa: 0.12, coD: 1.35, qE: 0.14, jE: 0.24, qD: 0.14, jD: 0.24});
const ERGUE = com({tronco: -0.04, cabeca: -0.08, omE: 2.75, omEa: 0.16, coE: 0.35, omD: 2.75, omDa: 0.16, coD: 0.35, qEa: 0.12, qDa: 0.12});
const daPerna = (p: Postura, direita: boolean) => direita ? p : espelho(p);
/** amortece a bola que chega em u = 0, com o lado de dentro do pé */
export const dominando = (p: Postura, u: number, direita: boolean) => mistura(p, daPerna(DOMINA, direita), janela(u, -0.24, -0.03, 0.06, 0.3) * 0.85);
/** estica a perna para tomar a bola em u = 0 */
export const dividindo = (p: Postura, u: number, direita: boolean) => mistura(p, daPerna(ESTICA, direita), janela(u, -0.2, -0.02, 0.12, 0.45));
/** sobe e cabeceia em u = 0 */
export function cabeceando(p: Postura, u: number): Postura {
  const q = mistura(p, sequencia([[-0.12, SOBE], [0.01, CABECEIA]], u), janela(u, -0.34, -0.14, 0.12, 0.42)); return {...q, y: q.y + 0.34 * Math.max(0, 1 - (u / 0.32) ** 2)};
}
/** com a bola nas mãos (o goleiro); k: quanto (0 a 1) */
export const segurando = (p: Postura, k: number) => { const q = mistura(p, SEGURA, k); return {...q, qE: p.qE, jE: p.jE, tE: p.tE, qD: p.qD, jD: p.jD, tD: p.tD}; };
/** andando e batendo palmas para a torcida, com as mãos na altura do rosto */
export const aplaudindo = (p: Postura, t: number, k: number): Postura => { const a = 0.07 + 0.2 * Math.abs(Math.sin(t * 9)), b = {...p, omE: 1.55, omEa: a - 0.3, coE: 1.15, omD: 1.55, omDa: a - 0.3, coD: 1.15}; return mistura(p, b, k); };
/** de pé, com a placa erguida acima da cabeça */
export const erguendo = (k: number) => mistura(PARADO, ERGUE, k);
/** o quanto o corpo está no chute (0 a 1) */
export const noChute = (u: number, forca: number) => janela(u, -0.36, -0.17, 0.2, 0.5) * lim(forca / 1.6, 0.25, 1);
/** quantos metros anda numa volta da corrida (dois passos): mais comprida quanto mais rápido, e nunca mais de 2 por segundo */
export const voltaDaCorrida = (v: number) => Math.max(1.1 + 0.42 * v, v / 2);

// ---------- o que cada um faz na cena ----------
/** a altura (em unidades do campo) de uma bola em h = 1; um chute no ângulo (h = 0,8) passa logo abaixo do travessão */
export const ALTO = 4.4;
interface Toque {i: number; t: number; x: number; y: number; h: number; dir: number; forca: number}
interface Trilha {x: Float32Array; y: Float32Array; dir: Float32Array; vel: Float32Array; fase: Float32Array; toques: Toque[]}
export interface Elenco {rot: Roteiro; dur: number; trilhas: Trilha[]; escala: number; voo: Voo; plano: Plano}
const N = 240;
// quem dá cada toque na bola: o mais perto dela
function quemToca(rot: Roteiro, dur: number, escala: number): Toque[] {
  const l: Toque[] = [];
  for (const t of rot.toques) {
    const q = quadroEm(rot, t), d = quadroEm(rot, Math.min(1, t + 160 / dur)).bola, forca = Math.hypot(d[0] - q.bola[0], d[1] - q.bola[1]) / escala;
    let m = -1, md = 9; rot.atores.forEach((a, i) => { const e = Math.hypot(q.atores[i][0] - q.bola[0], q.atores[i][1] - q.bola[1]) + (a.papel === "g" ? 1.5 : 0); if (e < md) { md = e; m = i; } });
    if (m >= 0 && (t < rot.tGol || rot.fim === "linha") && rot.atores[m].papel !== "g") l.push({i: m, t, x: q.bola[0], y: q.bola[1], h: q.bola[2], dir: Math.atan2(d[0] - q.bola[0], d[1] - q.bola[1]), forca});
  }
  return l;
}
/** prepara a cena: a direção, a velocidade e o passo de cada um ao longo dela, e quem dá cada toque na bola. dur: a duração
 *  em ms; escala: quantas unidades do campo vale 1 m do corpo; voo: por onde a bola vai (voo.ts) */
export function prepararElenco(rot: Roteiro, dur: number, escala: number, voo: Voo): Elenco {
  const Q = Array.from({length: N + 1}, (_, i) => { const q = quadroEm(rot, i / N), [bx, bz] = voo.bola(i / N); return {atores: q.atores, bola: [bx, bz]}; }), dt = dur / 1000 / N, toques = quemToca(rot, dur, escala);
  // no roteiro, a bola anda a uns passos de quem está com ela (para não ficar embaixo da camisa, vista de cima). Aqui, quem
  // toca chega nela: do instante antes do toque até depois, e de um toque ao outro quando é o mesmo que leva
  const perto = 0.5 * escala;
  rot.atores.forEach((_, i) => {
    const ts = toques.filter(q => q.i === i); if (!ts.length) return;
    for (let k = 0; k <= N; k++) {
      const s = k * dt; let w = 0, dir = 0;
      ts.forEach((q, j) => { const T = q.t * dur / 1000, prox = ts[j + 1], leva = prox && toques[toques.indexOf(q) + 1] === prox && q.forca < 2.6 ? prox.t * dur / 1000 : T, e = janela(s, T - 0.6, T - 0.06, leva + 0.05, leva + 0.6); if (e > w) { w = e; dir = q.dir; } });
      if (!w) continue;
      const a = Q[k].atores[i], b = quadroEm(rot, ts.reduce((m, q) => Math.abs(q.t - k / N) < Math.abs(m.t - k / N) ? q : m).t).bola, viva = Q[k].bola, d = Math.hypot(viva[0] - a[0], viva[1] - a[1]), alvo = d < 6 && w > 0.98 ? viva : b;
      a[0] += (alvo[0] - Math.sin(dir) * perto - a[0]) * w; a[1] += (alvo[1] - Math.cos(dir) * perto - a[1]) * w;
    }
  });
  const trilhas = rot.atores.map((a, i): Trilha => {
    const x = new Float32Array(N + 1), y = new Float32Array(N + 1), dir = new Float32Array(N + 1), vel = new Float32Array(N + 1), fase = new Float32Array(N + 1);
    // o caminho do roteiro muda de direção de repente: a média de um pedacinho de tempo arredonda as curvas e a arrancada
    const R = Math.max(2, Math.round(0.11 / dt));
    for (let k = 0; k <= N; k++) { let sx = 0, sy = 0, p = 0; for (let j = -R; j <= R; j++) { const q = Q[lim(k + j, 0, N)].atores[i], w = R + 1 - Math.abs(j); sx += q[0] * w; sy += q[1] * w; p += w; } x[k] = sx / p; y[k] = sy / p; }
    let d = 0;
    for (let k = 0; k <= N; k++) {
      const p = Math.max(0, k - 1), n = Math.min(N, k + 1), dx = x[n] - x[p], dy = y[n] - y[p], v = Math.hypot(dx, dy) / ((n - p) * dt) / escala; vel[k] = v;
      const b = Q[k].bola, bola = Math.atan2(b[0] - x[k], b[1] - y[k]), goleiro = a.papel === "g", corre = goleiro ? 0 : suave((v - 0.5) / 1.4), anda = Math.atan2(dx, dy);
      // de frente para onde corre; parado, para a bola. Vira aos poucos
      const alvo = corre ? bola + giro(anda - bola) * corre : bola; d = k ? d + giro(alvo - d) * Math.min(1, dt * 11) : alvo; dir[k] = d;
      fase[k] = k ? fase[k - 1] + v * dt / voltaDaCorrida(v) * Math.PI * 2 : i * 1.9;
    }
    return {x, y, dir, vel, fase, toques: []};
  });
  for (const q of toques) trilhas[q.i].toques.push(q);
  const g = trilhas[rot.atores.findIndex(a => a.papel === "g")], plano: Plano = g ? planoDoGoleiro(rot, voo, t => [em(g.x, t), em(g.y, t)], dur / 1000, escala) : {tipo: "olha"};
  return {rot, dur, trilhas, escala, voo, plano};
}
const em = (v: Float32Array, t: number) => { const p = lim(t) * N, i = Math.min(N - 1, Math.floor(p)); return v[i] + (v[i + 1] - v[i]) * (p - i); };
/** quadril: a altura dele fora do chão (m) e quanto vale; maos: o que as mãos procuram */
export interface Instante {x: number; y: number; dir: number; postura: Postura; quadril?: [number, number]; maos?: Maos}
/** onde está e o que faz o ator i no instante t (0 a 1) */
export function instante(el: Elenco, i: number, t: number): Instante {
  const {rot, dur} = el, tr = el.trilhas[i], a: AtorCena = rot.atores[i], s = dur / 1000, seg = (u: number) => (t - u) * s, gol = !rot.fim || rot.fim === "gol";
  let x = em(tr.x, t), y = em(tr.y, t), dir = em(tr.dir, t); const v = em(tr.vel, t), fase = em(tr.fase, t), depois = seg(rot.tGol);
  if (a.papel === "g") {
    // de frente para a bola, mexendo os pés de lado, com um pulinho na hora do chute; no lance, o que está em goleiro.ts
    const c = seg(el.voo.chute), salto = 0.07 * Math.max(0, 1 - ((c + 0.1) / 0.13) ** 2), p = {...naEspera(v, fase), y: salto}, l = goleiroEm(el.plano, depois, p, el.voo.bola(t), el.escala);
    // antes do lance ele está onde o roteiro diz; na ponte, sai de onde estava na hora do chute
    if (el.plano.tipo === "ponte" || el.plano.tipo === "empe") { x = em(tr.x, Math.min(t, el.voo.chute)); y = em(tr.y, Math.min(t, el.voo.chute)); }
    if (!l) return {x, y, dir, postura: p};
    return {x: l.x === l.x ? l.x : x, y: l.z === l.z ? l.z : y, dir: dir + giro(0 - dir) * l.frente, postura: l.postura, quadril: l.quadril, maos: l.maos};
  }
  const corre = suave((v - 0.35) / 1.1); let p = emPe(v, fase);
  // a emoção depois do lance: quem marcou vibra correndo; na chance perdida, a mão na cabeça
  if (depois > 0.25) {
    const k = suave((depois - 0.3 - (i % 3) * 0.12) / 0.4), ataca = a.papel !== "d", q = ataca ? gol ? VIBRA : LAMENTA : gol ? CINTURA : null;
    if (q) { const pulo = ataca && gol && corre < 0.5 ? Math.max(0, Math.sin(depois * 7 + i)) * 0.14 * k : 0, m = mistura(p, q, k * (ataca || corre < 0.5 ? 1 : 0.3)); p = {...m, qE: p.qE, qEa: p.qEa, jE: p.jE, tE: p.tE, qD: p.qD, qDa: p.qDa, jD: p.jD, tD: p.tD, y: p.y + pulo}; }
  }
  for (const q of tr.toques) {
    const u = seg(q.t); if (u < -0.4 || u > 0.55) continue;
    const alto = q.h > 0.27;
    if (alto) { // de cabeça: sobe e bate no ponto mais alto
      const k = janela(u, -0.34, -0.14, 0.12, 0.42), pulo = Math.max(0, Math.min(0.62, q.h * ALTO / el.escala - 1.55)) * Math.max(0, 1 - (u / 0.32) ** 2);
      p = mistura(p, sequencia([[-0.12, SOBE], [0.01, CABECEIA]], u), k); p = {...p, y: p.y + pulo}; dir += giro(q.dir - dir) * k; continue;
    }
    // bate com a perna do lado em que a bola está
    const bx = q.x - em(tr.x, q.t), by = q.y - em(tr.y, q.t), direita = bx * -Math.cos(q.dir) + by * Math.sin(q.dir) >= -0.05;
    p = chutando(p, u, q.forca, direita); dir += giro(q.dir - dir) * noChute(u, q.forca);
  }
  return {x, y, dir, postura: p};
}
/** põe o corpo na postura, com o pé de apoio no chão (ou o quadril na altura dada) */
export function posar(j: Jogador, p: Postura, quadril?: [number, number]) {
  const o = j.ossos, alt = (q: number, a: number, joelho: number) => Math.cos(a) * (PERNA.coxa * Math.cos(q) + PERNA.canela * Math.cos(q - joelho)) + PERNA.pe;
  const pe = Math.max(alt(p.qE, p.qEa, p.jE), alt(p.qD, p.qDa, p.jD)) + PERNA.encaixe, d = Math.min(1, Math.abs(p.deita) / 1.5);
  // de pé, o quadril fica na altura da perna de apoio; deitado, na largura do corpo
  o.quadril.position.y = pe * Math.cos(d * Math.PI / 2) + 0.17 * Math.sin(d * Math.PI / 2) + p.y;
  // fora do chão, na altura dada; os pés nunca entram na grama
  if (quadril) o.quadril.position.y = Math.max(o.quadril.position.y + (quadril[0] - o.quadril.position.y) * quadril[1], (pe + 0.05) * Math.cos(Math.min(1.5, Math.abs(p.deita))));
  o.quadril.rotation.set(p.tronco * 0.25 + p.rola, p.torce * -0.3, -p.deita);
  o.coluna.rotation.set(p.tronco * 0.45, p.torce * 0.6, -p.tomba * 0.5); o.peito.rotation.set(p.tronco * 0.3, p.torce * 0.7, -p.tomba * 0.5);
  o.pescoco.rotation.set(p.cabeca * 0.4, p.olha * 0.5, 0); o.cabeca.rotation.set(p.cabeca * 0.6, p.olha * 0.5, 0);
  for (const [s, E] of [[1, "E"], [-1, "D"]] as const) {
    const q = E === "E" ? [p.omE, p.omEa, p.coE, p.qE, p.qEa, p.jE, p.tE] : [p.omD, p.omDa, p.coD, p.qD, p.qDa, p.jD, p.tD];
    o[`ombro${E}`].rotation.set(-q[0], 0, s * q[1]); o[`cotovelo${E}`].rotation.set(-q[2], 0, 0); o[`punho${E}`].rotation.set(-0.08, 0, 0);
    // o quadril inclinado com o tronco não leva a perna junto
    o[`coxa${E}`].rotation.set(-q[3] - p.tronco * 0.25, 0, s * q[4]); o[`joelho${E}`].rotation.set(q[5], 0, 0); o[`pe${E}`].rotation.set(-q[6], 0, 0);
  }
}
const S = new Vector3(), A = new Vector3(), H0 = new Vector3(), QP = new Quaternion(), QM = new Quaternion(), ES = new Vector3();
/** leva as mãos até o alvo (no mundo): dobra o cotovelo o quanto a distância pede e vira o ombro, a partir da postura em que
 *  o braço já está. Depois de posar e de pôr o corpo no lugar */
export function alcancar(j: Jogador, m: Maos) {
  j.raiz.updateMatrixWorld(true);
  for (const [[alvo, k], lado, E] of [[m.E, 1, "E"], [m.D, -1, "D"]] as const) {
    if (k <= 0.001) continue;
    const o = j.ossos, om = o[`ombro${E}`], co = o[`cotovelo${E}`], pu = o[`punho${E}`]; om.getWorldPosition(S); om.parent!.getWorldQuaternion(QP); om.getWorldScale(ES);
    // cada mão de um lado da bola, um pouco atrás dela
    A.set(...alvo).sub(S).divideScalar(ES.x).applyQuaternion(QP.invert()); if (m.bola) { A.x += lado * 0.075 * m.bola; A.z -= 0.1 * m.bola; }
    const L1 = co.position.length(), L2 = pu.position.length() + 0.085, d = Math.min(A.length(), (L1 + L2) * 0.992), dobra = Math.PI - Math.acos(lim((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    H0.set(0, -Math.cos(dobra) * L2, Math.sin(dobra) * L2).add(co.position).normalize().applyQuaternion(om.quaternion); A.normalize();
    QM.setFromUnitVectors(H0, A).multiply(om.quaternion); om.quaternion.slerp(QM, k); co.rotation.x += (-dobra - co.rotation.x) * k;
  }
}
