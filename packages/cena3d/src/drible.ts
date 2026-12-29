// Os dribles: o corpo de quem dribla e o do marcador, em cima da passada de cada um. Quem dribla baixa o ombro para um lado (o do
// engano) e sai pelo outro; na pedalada, o pé passa por cima da bola; no elástico, ela vai e volta no mesmo pé; no corte seco, ele
// senta o corpo e a puxa. O marcador espera agachado, de frente para a bola, vai para o lado errado e só então vira.
// As posturas são as de quem sai pela esquerda (+x de quem olha para +z); as do outro lado são o espelho delas.
import type {Drible} from "@jogo/motor/replay";
import {com, espelho, janela, mistura, type Postura} from "./postura.ts";
import type {Encontro, Pe} from "./passada.ts";

/** o drible para um dos dois: quando sai com a bola (s) e quando começou a fintar; l: 1, a saída é pela esquerda do corpo dele */
export interface NoDrible {d: Drible; s: number; ini: number; l: 1 | -1; marca: boolean}
/** o tempo entre uma passada de pé e outra na pedalada (s) */
const PASSO = 0.34;

const soTronco = (p: Postura, q: Postura, k: number): Postura => { const r = mistura(p, q, k); return {...r, qE: p.qE, qEa: p.qEa, jE: p.jE, tE: p.tE, qD: p.qD, qDa: p.qDa, jD: p.jD, tD: p.tD}; };
const lado = (q: Postura, l: number) => l > 0 ? q : espelho(q);
// o engano: o ombro cai para a direita, o peso vai junto e os braços abrem; e a saída para a esquerda, com o corpo baixo
const GINGA = com({tronco: 0.36, torce: -0.32, tomba: -0.4, cabeca: 0.22, olha: -0.1, omE: 0.35, omEa: 1.05, coE: 0.5, omD: -0.25, omDa: 0.8, coD: 0.75, y: -0.075});
const SAI = com({tronco: 0.46, torce: 0.26, tomba: 0.3, cabeca: -0.08, olha: 0.1, omE: -0.65, omEa: 0.5, coE: 1.15, omD: 0.85, omDa: 0.5, coD: 1.15, y: -0.05});
// o corte seco: senta o corpo na perna de fora, com o tronco para trás e os braços abertos
const FREIA = com({tronco: 0.02, torce: -0.28, tomba: -0.24, cabeca: 0.34, omE: 0.3, omEa: 1.2, coE: 0.4, omD: 0.1, omDa: 1.05, coD: 0.45, y: -0.13});
// finge que vai chutar: arma a perna direita
const FINGE = com({tronco: 0.06, torce: -0.45, tomba: 0.06, cabeca: 0.12, omE: 0.75, omEa: 1.05, coE: 0.4, omD: -0.55, omDa: 0.6, coD: 0.7, qE: 0.3, jE: 0.44, qD: -0.6, qDa: 0.18, jD: 1.45, tD: -0.5, y: -0.03});
// protege a bola, de costas para o marcador
const PROTEGE = com({tronco: 0.4, tomba: -0.12, cabeca: 0.15, omE: 0.15, omEa: 1, coE: 0.6, omD: -0.35, omDa: 0.95, coD: 0.7, y: -0.1});
// o marcador: agachado, com os braços abertos; e o corpo indo para a direita dele, com as pernas atrasadas
const ESPERA = com({tronco: 0.42, cabeca: -0.12, omE: 0.3, omEa: 0.75, coE: 0.75, omD: 0.3, omDa: 0.75, coD: 0.75, y: -0.12});
const CAI = com({tronco: 0.42, torce: -0.35, tomba: -0.46, cabeca: 0.05, olha: 0.25, omE: 0.2, omEa: 1.3, coE: 0.35, omD: -0.1, omDa: 1.05, coD: 0.55, y: -0.17});
const OLHA_ALTO = com({tronco: -0.12, cabeca: -0.5, omE: 0.4, omEa: 0.75, coE: 0.7, omD: 0.4, omDa: 0.75, coD: 0.7, y: -0.03});

/** a postura p com o drible, no instante s */
export function noDrible(p: Postura, n: NoDrible, s: number): Postura {
  const {d, l} = n, u = s - n.s, tf = n.s - n.ini;
  if (n.marca) {
    if (d.tipo === "chapeu") return soTronco(p, OLHA_ALTO, janela(u, 0.05, 0.3, 0.6, 1));
    const k = janela(u, -tf - 0.75, -tf - 0.3, 0.05, 0.4); p = soTronco(p, ESPERA, k * (d.tipo === "giro" ? 0.7 : 1));
    return d.tipo === "caneta" ? soTronco(p, com({...ESPERA, cabeca: 0.6}), janela(u, 0, 0.16, 0.3, 0.7)) : soTronco(p, lado(CAI, l), janela(u, -0.2, 0.1, 0.24, 0.62));
  }
  const sai = janela(u, -0.05, 0.13, 0.24, 0.6);
  if (d.tipo === "pedalada") for (let j = 0; j < (d.vezes ?? 1); j++) p = soTronco(p, lado(GINGA, j % 2 ? -l : l), janela(u + PASSO * j, -PASSO - 0.2, -PASSO, -0.12, 0.06));
  else if (d.tipo === "corte") p = soTronco(p, lado(FREIA, l), janela(u, -tf, -0.1, 0.02, 0.2));
  else if (d.tipo === "goleiro") p = soTronco(p, lado(FINGE, l), janela(u, -tf, -0.2, -0.14, 0.02));
  else if (d.tipo === "giro") return soTronco(p, lado(PROTEGE, l), janela(u, -tf - 0.2, -tf + 0.12, 0.05, 0.4));
  else if (d.tipo === "chapeu") return p;
  else if (d.tipo !== "caneta") p = soTronco(p, lado(GINGA, l), janela(u, -tf, -0.16, -0.08, 0.08));
  return soTronco(p, lado(SAI, l), sai * (d.tipo === "caneta" ? 0.6 : 1));
}
/** com que pé ele toca na bola, u segundos depois da hora em que sai com ela; null: não importa. Quem sai pela esquerda empurra com
 *  o lado de fora do pé esquerdo; no corte, no elástico e no chapéu é o direito, que a puxa */
export function peDoDrible({d, l}: NoDrible): Pe | null {
  const dentro: Pe = l > 0 ? 1 : 0; return d.tipo === "giro" ? null : d.tipo === "corte" || d.tipo === "elastico" || d.tipo === "caneta" || d.tipo === "chapeu" ? dentro : 1 - dentro as Pe;
}
/** na pedalada, as vezes em que um pé passa por cima da bola: quando e qual */
export const pedaladas = ({d, s, l}: NoDrible): {t: number; pe: Pe}[] => d.tipo !== "pedalada" ? [] : Array.from({length: d.vezes ?? 1}, (_, j) => ({t: s - PASSO * (j + 1), pe: ((l > 0 ? 1 : 0) ^ (j & 1)) as Pe}));
/** o encontro do pé com a pedalada: no meio do passo, no ar */
export const encontroDaPedalada = (q: {t: number; pe: Pe}, B: number): Encontro => ({t: q.t, pe: q.pe, fase: B + (1 - B) * 0.5});
/** por onde vai o tornozelo na pedalada, w de -1 a 1: por fora e por cima da bola, de dentro para fora. Devolve para o lado do pé e
 *  para a frente, a partir da bola, a altura (m) e o quanto vale */
export const porCima = (w: number): [number, number, number, number] => { const m = 1 - w * w; return [-0.08 + 0.26 * w, -0.1 + 0.26 * m, 0.1 + 0.29 * m, janela(w, -1, -0.45, 0.45, 1)]; };
