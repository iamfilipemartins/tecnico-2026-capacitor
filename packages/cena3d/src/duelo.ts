// O drible no meio do jogo: qual, para que lado e por onde a bola passa. Os movimentos do corpo são os dos gols (drible.ts); quem decide
// a hora e move os dois é jogadas.ts. O marcador vai para o lado errado e fica para trás: a posse só muda num desarme, quando o motor manda.
import type {Drible, TipoDrible} from "@jogo/motor/replay";
import type {NoDrible} from "./drible.ts";
import {lim} from "./postura.ts";

/** a que distância do marcador se começa a fintar (unidades), quanto ele fica batido depois da saída (s) e até quando o corpo mostra o drible (s) */
export const DUELO = {perto: 1.4, longe: 5.4, batido: 0.55, some: 1.2, /* a chance de uma dividida, a cada decisão com alguém em cima */ divide: 1, /* e a de uma falta comum */ falta: 0.9} as const;
/** os dribles que cabem no jogo corrido, quanto dura a finta (s) e quantas vezes saem; os mais difíceis são de quem joga mais */
const FINTAS: readonly [tipo: TipoDrible, dura: number, peso: number, craque: number][] = [["finta", 0.44, 1, 0], ["corte", 0.4, 0.8, 0], ["elastico", 0.42, 0.12, 0.35], ["pedalada", 0.56, 0.3, 0.45]];
export function finta(sorte: () => number, nivel: number): {tipo: TipoDrible; dura: number} {
  const l = FINTAS.map(([tipo, dura, peso, craque]) => ({tipo, dura, p: Math.max(0.02, peso + craque * nivel)})); let r = sorte() * l.reduce((t, f) => t + f.p, 0);
  return l.find(f => (r -= f.p) < 0) ?? l[0];
}
/** o desenho do drible de quem está em (x, z) sobre o marcador em (mx, mz). lado: 1 para a esquerda de quem dribla, -1 para a direita;
 *  (ux, uz): para onde ele vai; espaco: o quanto há de campo livre num ponto. Devolve o lado e por onde a bola sai (em relação a ela) */
export function saida(x: number, z: number, mx: number, mz: number, espaco: (x: number, z: number) => number): {lado: 1 | -1; ux: number; uz: number; dx: number; dz: number} {
  const d = Math.hypot(mx - x, mz - z) || 1, ux = (mx - x) / d, uz = (mz - z) / d, por = (l: number): [number, number] => [ux * 3.1 + uz * l * 1.9, uz * 3.1 - ux * l * 1.9], vale = (l: number) => { const [a, b] = por(l); return espaco(x + a * 1.6, z + b * 1.6); };
  const lado = vale(1) >= vale(-1) ? 1 : -1, [dx, dz] = por(lado); return {lado, ux, uz, dx, dz};
}
/** as duas partes do drible, uma para cada corpo; dir: para onde o marcador olha */
export function partes(tipo: TipoDrible, ini: number, s: number, s1: {lado: 1 | -1; ux: number; uz: number}, dir: number): {dele: NoDrible; marca: NoDrible} {
  const d: Drible = {k: "", de: "", tipo, ini, t: s, lado: s1.lado}, ex = s1.uz * s1.lado, ez = -s1.ux * s1.lado;
  return {dele: {d, s, ini, l: s1.lado, marca: false}, marca: {d, s, ini, l: ex * Math.cos(dir) - ez * Math.sin(dir) > 0 ? 1 : -1, marca: true}};
}
/** a chance de tentar: a do estilo do time, mais para quem joga mais, e quase nenhuma perto do próprio gol (u: a que distância dele) */
export const arrisca = (estilo: number, nivel: number, u: number): number => lim(estilo * (1 + 0.6 * nivel) * lim((u - 18) / 16), 0, 0.9);
