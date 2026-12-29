// O corpo fora dos pés: o carrinho, o peixinho, quem cai depois de bater (ou numa falta, ou machucado), o marcador que fica no chão e
// quem comemora de joelhos no gramado. A passada (passada.ts) não vale aqui: o quadril tem a altura dele e as pernas, os ângulos delas. Cada movimento começa
// na postura em que o corpo está e volta a ela, passando por um joelho no chão.
import {com, espelho, lim, mistura, sequencia, suave, type Postura} from "./postura.ts";
import {pernaAte, type Pe} from "./passada.ts";

export type TipoChao = "caido" | "dor" | "carrinho" | "peixe" | "lado" | "joelhos";
/** o goleiro que levou o gol: de joelhos, sentado nos calcanhares, de cabeça baixa */
export const DERROTA = com({rola: 0.04, tronco: 0.42, cabeca: 0.6, omE: 0.45, omEa: 0.16, coE: 0.5, omD: 0.45, omDa: 0.16, coD: 0.5, qE: 1.1, qEa: 0.2, jE: 2.5, tE: -1, qD: 1.1, qDa: 0.2, jD: 2.5, tD: -1});
/** quem vai ao chão: em que instante (s; no carrinho e no peixinho, o do toque na bola), até quando fica e para que lado do corpo dele
 *  (1: o esquerdo) */
export interface Queda {tipo: TipoChao; s: number; ate: number; l: 1 | -1}
/** a postura no chão, a altura do quadril (m) e quanto isso vale sobre a de quem está em pé; livre: o quadril fica nessa altura (no ar);
 *  sem isso, o corpo se assenta no gramado */
export interface NoChao {postura: Postura; alt: number; k: number; livre: number}

// o carrinho: deslizando sentado na perna de trás, com a outra esticada para a bola e um braço no chão (aqui, a direita na bola)
const DESLIZA = com({rola: -0.95, tronco: 0.62, torce: 0.1, cabeca: 0.1, omE: -0.95, omEa: 0.55, coE: 0.35, omD: 0.55, omDa: 1.05, coD: 0.45, qE: 0.5, qEa: 0.4, jE: 2.5, tE: -0.75, qD: 0.56, qDa: 0.04, jD: 0.1, tD: 0.05});
const SENTADO = com({rola: -0.55, tronco: 0.75, cabeca: -0.1, omE: -0.8, omEa: 0.5, coE: 0.3, omD: 0.2, omDa: 0.7, coD: 0.5, qE: 0.9, qEa: 0.4, jE: 2.45, tE: -0.7, qD: 0.92, qDa: 0.15, jD: 0.24, tD: 0});
// o peixinho: na horizontal, com os braços para a frente, e depois de peito no gramado
const VOA = com({rola: 1.28, tronco: -0.1, cabeca: -0.85, omE: 0.9, omEa: 1.15, coE: 0.55, omD: 0.9, omDa: 1.15, coD: 0.55, qE: -0.12, qEa: 0.08, jE: 0.35, tE: -0.75, qD: 0.12, qDa: 0.1, jD: 0.85, tD: -0.75});
const DE_PEITO = com({rola: 1.52, tronco: -0.42, cabeca: -0.75, omE: 1.9, omEa: 0.7, coE: 1.05, omD: 1.9, omDa: 0.7, coD: 1.05, qE: -0.02, qEa: 0.1, jE: 0.7, tE: -0.75, qD: -0.02, qDa: 0.12, jD: 0.25, tD: -0.75});
// de lado, para a esquerda: apoiado no braço
const DEITA = 1.46, DE_LADO = com({deita: DEITA, tronco: 0.22, tomba: -0.42, cabeca: -0.05, omE: 0.12, omEa: 1.0, coE: 1.5, omD: 0.35, omDa: 0.25, coD: 0.75, qE: 0.28, qEa: 0.02, jE: 0.5, tE: -0.55, qD: 0.72, qDa: 0.16, jD: 0.95, tD: -0.45});
// machucado: encolhido, com as mãos na perna
const DOR = com({deita: 1.4, tronco: 0.75, tomba: -0.3, cabeca: 0.35, omE: 1.15, omEa: 0.1, coE: 0.55, omD: 1.3, omDa: 0.05, coD: 0.6, qE: 0.75, qEa: 0.02, jE: 1.25, tE: -0.4, qD: 1.35, qDa: 0.1, jD: 1.75, tD: -0.4});
const PERDE = com({tronco: 0.2, tomba: 0.5, omE: 0.4, omEa: 1.2, coE: 0.4, omD: 0.5, omDa: 1.5, coD: 0.4, qE: 0.2, qEa: 0.35, jE: 1.1, tE: -0.2, qD: 0.75, qDa: 0.3, jD: 0.9, tD: 0.1});
// de joelhos, deslizando, com o peito aberto
const DE_JOELHOS = com({rola: -0.3, tronco: -0.12, cabeca: -0.3, omE: 0.5, omEa: 1.55, coE: 0.35, omD: 0.5, omDa: 1.55, coD: 0.35, qE: 0.32, qEa: 0.2, jE: 2.05, tE: -1, qD: 0.32, qDa: 0.2, jD: 2.05, tD: -1});
const PUNHOS = com({rola: -0.05, tronco: 0.05, cabeca: -0.35, omE: 1.1, omEa: 0.35, coE: 1.9, omD: 1.1, omDa: 0.35, coD: 1.9, qE: 0.05, qEa: 0.2, jE: 1.85, tE: -1, qD: 0.05, qDa: 0.2, jD: 1.85, tD: -1});
// para levantar: um joelho no chão, a mão no outro
const LEVANTA = com({tronco: 0.62, cabeca: -0.2, omE: 0.9, omEa: 0.2, coE: 0.6, omD: 0.25, omDa: 0.35, coD: 0.7, qE: 1.45, qEa: 0.12, jE: 1.6, tE: 0.1, qD: 0.05, qDa: 0.08, jD: 1.55, tD: -0.9});

const vira = (p: Postura, l: number) => l > 0 ? p : espelho(p), SOBE = 0.62;
/** o que o corpo faz no chão no instante s; null: está em pé. bola: onde o tornozelo toca nela no carrinho, a partir do corpo (m: para a
 *  esquerda, altura e para a frente) */
export function noChao(q: Queda, s: number, bola: [number, number, number] | null = null): NoChao | null {
  const u = s - q.s, sai = suave((s - (q.ate - SOBE)) / 0.34), k = 1 - suave((s - (q.ate - 0.36)) / 0.36); if (k <= 0) return null;
  const levanta = (p: Postura): Postura => mistura(p, vira(LEVANTA, q.l), sai);
  if (q.tipo === "carrinho") {
    if (u < -0.34) return null;
    // l: 1, a perna esquerda na bola
    const pe: Pe = q.l > 0 ? 0 : 1, desce = suave((u + 0.34) / 0.26), alt = 0.62 - 0.25 * desce, p = {...vira(mistura(DESLIZA, SENTADO, suave((u - 0.45) / 0.4)), -q.l)};
    if (bola) { const w = suave((u + 0.16) / 0.14) * (1 - suave((u - 0.03) / 0.2)); if (w > 0) { const [a, b, c] = pernaAte(p, alt, pe, bola); if (pe) { p.qD += (a - p.qD) * w; p.qDa += (b - p.qDa) * w; p.jD += (c - p.jD) * w; } else { p.qE += (a - p.qE) * w; p.qEa += (b - p.qEa) * w; p.jE += (c - p.jE) * w; } } }
    return {postura: levanta(p), alt, k: Math.min(k, desce), livre: 1 - suave((u - 0.25) / 0.2)};
  }
  if (q.tipo === "peixe") {
    if (u < -0.3) return null;
    // sai do chão, chega à bola quase na horizontal e cai de peito, escorregando
    const CAIU = 0.34, w = lim((u + 0.3) / 0.3), alt = u < 0 ? 0.9 + 0.1 * Math.sin(w * Math.PI * 0.75) : 0.9 + 0.07 - 0.35 * u - 5.2 * u * u, bate = suave((u - CAIU + 0.1) / 0.14);
    return {postura: levanta(sequencia([[0.02, {...VOA, rola: 1.28 * (0.25 + 0.75 * suave(w))}], [CAIU, DE_PEITO]], u)), alt: Math.max(0.14, alt), k: Math.min(k, suave((u + 0.3) / 0.22)), livre: 1 - bate};
  }
  if (u <= 0) return null;
  if (q.tipo === "joelhos") {
    const t = suave((u - 0.7) / 0.5); return {postura: levanta(mistura(DE_JOELHOS, PUNHOS, t)), alt: 0.5, k: Math.min(k, suave(u / 0.26)), livre: 0};
  }
  // perde o pé e cai de lado
  const c = suave((u - 0.06) / 0.36), dor = q.tipo === "dor", p = {...sequencia(dor ? [[0.1, PERDE], [0.44, DE_LADO], [1, DOR]] : [[0.1, PERDE], [0.44, DE_LADO]], u)}; if (dor) p.tronco += 0.09 * Math.sin(u * 3.1) * suave((u - 1) / 0.5);
  return {postura: levanta(vira({...p, deita: DEITA * c}, q.l)), alt: 0.2, k: Math.min(k, suave(u / 0.2)), livre: 0};
}
