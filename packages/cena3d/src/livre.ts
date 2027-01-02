// Antes de um lance, o time joga, e a jogada nasce de onde todos estão: a cada vez que alguém que pode começá-la vai tocar na bola, o escritor
// (escrever.ts, no motor) procura uma que caiba dali. Aqui fica a procura, aos poucos, para não pesar num quadro só.
import type {Escrita, Escritor, Vivo} from "@jogo/motor/escrever";
import type {Id} from "@jogo/motor/tipos";
import type {Lance} from "./lance.ts";

/** quem vai ter a bola no pé, e quando: é para esse toque que se procura a jogada */
export interface Toque {id: Id; em: number}
/** a procura. escritor: quem escreve o lance; faz: monta a cena de um roteiro; toque: para qual ela é; achou: a jogada que cabe nele */
export interface Livre {
  readonly escritor: Escritor; faz(e: Escrita): Lance;
  toque: Toque | null; busca: Generator<void, Escrita | null> | null; achou: {e: Escrita; p: Lance; pronta: boolean} | null;
  /** quem está com a bola, e quantos toques já deu nela */
  com: Id | null; toques: number;
}
export const novaProcura = (escritor: Escritor, faz: Livre["faz"]): Livre => ({escritor, faz, toque: null, busca: null, achou: null, com: null, toques: 0});
/** o quanto uma jogada pode ser forçada, u segundos depois do aviso do motor: no começo, só as que saem naturais; com o tempo, as outras também */
const ACEITA: readonly (readonly [u: number, nota: number])[] = [[0, 0.5], [3, 0.75], [5, 1.3], [7, 2.2], [9, 4], [11, 9]];
export const aceita = (u: number): number => { let i = 1; while (i < ACEITA.length - 1 && u > ACEITA[i][0]) i++; const [a, b] = [ACEITA[i - 1], ACEITA[i]], k = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k; };
/** segue a procura por até ms: para o toque k (null: ninguém que possa começar vai ter a bola), com todos onde estarão nele */
export function buscaJogada(L: Livre, k: Toque | null, vivo: (k: Toque) => Vivo, ms: number): void {
  if (!k) { L.toque = L.busca = L.achou = null; return; }
  if (!L.toque || L.toque.id !== k.id || Math.abs(L.toque.em - k.em) > 0.1) { L.toque = k; L.achou = null; L.busca = L.escritor.escreve(vivo(k)); }
  const fim = performance.now() + ms;
  while (L.busca && performance.now() < fim) { const r = L.busca.next(); if (!r.done) continue; L.busca = null; if (r.value) L.achou = {e: r.value, p: L.faz(r.value), pronta: false}; }
  if (L.achou && !L.achou.pronta && performance.now() < fim) L.achou.pronta = L.achou.p.prepara(Math.max(0.5, fim - performance.now()));
}
