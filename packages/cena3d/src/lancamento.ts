// A bola pelo alto no campinho: o passe por cima, o lançamento, o cruzamento e o tiro de meta. A altura e o tempo saem só da distância, com a
// gravidade e o ar: ela sai forte, perde velocidade no caminho, cai mais inclinada do que subiu, quica cada vez mais baixo e rola. Se quem
// recebe ainda não chegou, ela não espera no ar: cai antes, e chega a ele quicando ou rolando.
import {lim} from "./postura.ts";

/** quanto tempo ela fica no ar até cair a n unidades: isto vezes a raiz de n. Com a gravidade, dá o ângulo da saída, o mesmo a qualquer
 *  distância: uns 20° na bola mais tensa, 25° na natural e 29° na mais alta; no cruzamento, que cai na cabeça, até 35° */
export const TENSA = 0.28, NATURAL = 0.32, ALTA = 0.345, CRUZADA = 0.36;
/** o mais longe que uma bola vai pelo ar, sem quicar */
export const ALCANCE = 62;
/** o que o ar tira da velocidade dela por segundo; o quanto sobra dela no quique; e o que a grama tira depois */
const AR = 0.24, QUIQUE = 0.72, GRAMA = 0.55;
const raiz = (n: number) => Math.sqrt(Math.max(1, n));
/** a velocidade dela, pelo campo, ao cair a n1 unidades depois de t1 segundos no ar; e quanto ela leva para andar d no chão, saindo com v */
const naQueda = (n1: number, t1: number) => n1 * AR * Math.exp(-AR * t1) / (1 - Math.exp(-AR * t1));
const noChao = (d: number, v: number) => -Math.log(1 - Math.min(0.97, d * GRAMA / v)) / GRAMA;
/** cai a n1 unidades, com a força k, e vai pelo chão até n: o tempo todo */
const caiEm = (n1: number, n: number, k: number) => { const t1 = k * raiz(n1); return t1 + (n > n1 ? noChao(n - n1, naQueda(n1, t1) * QUIQUE) : 0); };
/** quanto ela leva, no mínimo, até n unidades daqui: pelo ar e, se for longe demais, o resto quicando */
export const minimo = (n: number, k = TENSA): number => caiEm(Math.min(n, ALCANCE), n, k);
/** e quanto ela pode levar, no máximo: cai no meio do caminho e rola o resto */
export const maximo = (n: number): number => minimo(n, NATURAL) * 1.65;
/** o tempo de uma bola pelo alto a n unidades para quem precisa de tanto para chegar lá; k: a mais tensa que serve */
export const tempoDaBola = (n: number, precisa: number, k = NATURAL): number => lim(precisa, minimo(n, k), Math.max(minimo(n, k), maximo(n)));
/** ela chega direto, pelo ar (ou cai antes e vai pelo chão)? cabeca: para a cabeça de alguém, e aí pode ir mais alta */
export const direto = (n: number, T: number, cabeca = false): boolean => n <= ALCANCE && T <= (cabeca ? CRUZADA : ALTA) * raiz(n) + 1e-6;

/** o caminho de uma bola: n, a distância; T, o tempo todo; n1 e t1, onde e quando ela cai; y0 e y1, as alturas da saída e da queda */
export interface Arco {n: number; T: number; n1: number; t1: number; y0: number; y1: number; chao: number; g: number; pulos: [ini: number, dur: number][]}
/** o caminho de uma bola pelo alto que tem de chegar a n unidades em T segundos. y0: de que altura sai; y1: em que altura chega, se for direto;
 *  chao: o raio dela; g: a gravidade, em unidades do campo */
export function arcoDe(n: number, T: number, y0: number, y1: number, chao: number, g: number): Arco {
  let n1 = n, t1 = T; const reto = y1 > chao + 0.01 || direto(n, T);
  if (!reto) {
    // onde ela cai, para chegar na hora com a força que sobra do quique
    const teto = Math.min(n, ALCANCE), acha = (a: number, b: number, f: (m: number) => number) => { for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (f(m) > T) a = m; else b = m; } return (a + b) / 2; };
    // (longe demais para ir pelo ar e com pressa: o mais longe que dá, e mais tensa; senão, a bola natural, que cai quanto antes for preciso)
    let k = NATURAL; if (n > teto && T < caiEm(teto, n, k)) { n1 = teto; k = acha(NATURAL, TENSA, k => caiEm(teto, n, k)); } else n1 = acha(teto * 0.35, teto, m => caiEm(m, n, NATURAL));
    t1 = Math.min(k * raiz(n1), T * 0.95);
  }
  // os quiques: cada um dura a metade do tempo do de antes, e o último acaba com ela no chão
  const pulos: [number, number][] = []; for (let u = t1, d = t1 * 0.5; u < T - 0.06 && d > 0.1 && pulos.length < 3; d *= 0.5) { const e = Math.min(d, T - u); pulos.push([u, e]); u += e; }
  return {n, T, n1, t1, y0, y1: reto ? y1 : chao, chao, g, pulos};
}
/** onde ela está u segundos depois da saída: que parte do caminho já fez, e a altura */
export function noArco(a: Arco, u: number): [parte: number, y: number] {
  u = lim(u, 0, a.T);
  if (u <= a.t1) { const k = u / a.t1; return [(1 - Math.exp(-AR * u)) / (1 - Math.exp(-AR * a.t1)) * a.n1 / a.n, Math.max(a.chao, a.y0 + (a.y1 - a.y0) * k + a.g / 2 * u * (a.t1 - u))]; }
  const s = (1 - Math.exp(-GRAMA * (u - a.t1))) / (1 - Math.exp(-GRAMA * (a.T - a.t1))); let y = a.chao; for (const [ini, dur] of a.pulos) if (u >= ini && u < ini + dur) y += a.g / 2 * (u - ini) * (ini + dur - u); return [(a.n1 + (a.n - a.n1) * s) / a.n, y];
}
/** a velocidade dela na chegada, pelo campo */
export const velDoArco = (a: Arco): number => (1 - noArco(a, a.T - 0.02)[0]) * a.n / 0.02;
/** a altura máxima dela acima de onde saiu */
export const alturaDe = (a: Arco): number => { let m = 0; for (let u = 0; u <= a.t1; u += a.t1 / 24) m = Math.max(m, noArco(a, u)[1]); return m; };
/** o ângulo da saída (graus) */
export const anguloDe = (a: Arco): number => { const [s, y] = noArco(a, 0.02); return Math.atan2(y - a.y0, s * a.n) * 180 / Math.PI; };
