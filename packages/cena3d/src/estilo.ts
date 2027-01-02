// O jeito de jogar de cada time no campinho: a estratégia escolhida no jogo vira o tamanho do passe, a paciência com a bola, onde o
// time marca e o que faz quando a rouba. São só pesos: quem os usa é jogadas.ts. Nada daqui muda o resultado da partida.
import type {Estrategia, Setor} from "@jogo/motor/tipos";
import type {TipoDeIdeia} from "./ideia.ts";
import {lim} from "./postura.ts";

export interface Estilo {
  /** o passe que o time procura: a distância (unidades), quanto pesa sair dela, o lançamento (some à nota) e ir para a frente */
  passe: number; reto: number; alto: number; frente: number;
  /** com uma finalização para mostrar, a partir de onde (a distância do próprio gol) o time deixa de construir e vai direto para o gol */
  pressa: number;
  /** com alguém em cima, o quanto o toque para trás ou para o lado vale a pena */
  volta: number;
  /** com a bola, a que distância os companheiros se oferecem (1: a de sempre) */
  apoio: number;
  /** quanto tempo quem domina livre fica com ela (s), e a chance de tocar de primeira, livre e marcado */
  calma: readonly [number, number]; prima: readonly [number, number];
  /** a chance de o goleiro sair jogando com um defensor, em vez de lançar */
  saida: number;
  /** com a bola: até onde a última linha sobe (a tantas unidades da bola) e com que frequência alguém corre para as costas da defesa */
  sobe: number; arranca: number;
  /** a chance de tentar o drible, com o marcador na frente */
  dribla: number;
  /** sem a bola: a que distância dela a última linha fica e até onde ela sobe, até onde o time aperta quem a tem (tudo a partir do próprio
   *  gol) e quantos fecham em volta dela */
  linha: readonly [number, number]; aperta: number; fecham: number;
  /** depois de roubar a bola, por quanto tempo sai em velocidade (s) */
  contra: number;
  /** no ataque, a chance de cruzar em vez de continuar tocando, sem um chute para mostrar */
  cruza: number;
  /** o quanto ele tenta cada jogada combinada (ideia.ts; 1: como os outros) */
  ideias: Readonly<Record<TipoDeIdeia, number>>;
}
export const ESTILOS: Record<Estrategia, Estilo> = {
  equilibrado: {passe: 12, reto: 0.05, alto: -0.9, frente: 0.065, pressa: 42, volta: 0.5, apoio: 1, calma: [0.2, 0.8], prima: [0.2, 0.4], saida: 0.7, sobe: 17, arranca: 0.016, dribla: 0.85, linha: [14, 50], aperta: 82, fecham: 4, contra: 1.6, cruza: 0.35, ideias: {saida: 1, tabela: 1, ultrapassagem: 1, virada: 0.9, pivo: 1, costas: 0.8}},
  posse: {passe: 9, reto: 0.085, alto: -2.1, frente: 0.034, pressa: 60, volta: 0.7, apoio: 0.68, calma: [0.15, 0.6], prima: [0.34, 0.52], saida: 0.95, sobe: 14, arranca: 0.01, dribla: 0.6, linha: [13, 53], aperta: 84, fecham: 4, contra: 0, cruza: 0.12, ideias: {saida: 1.3, tabela: 1.4, ultrapassagem: 0.8, virada: 1.3, pivo: 0.9, costas: 0.35}},
  retranca: {passe: 15, reto: 0.035, alto: -0.25, frente: 0.1, pressa: 32, volta: 0.2, apoio: 1.12, calma: [0.25, 0.95], prima: [0.18, 0.38], saida: 0.4, sobe: 24, arranca: 0.03, dribla: 0.75, linha: [19, 32], aperta: 50, fecham: 3, contra: 4.5, cruza: 0.3, ideias: {saida: 0.5, tabela: 0.6, ultrapassagem: 0.5, virada: 0.5, pivo: 1.1, costas: 1.6}},
  ataque: {passe: 13, reto: 0.045, alto: -0.6, frente: 0.095, pressa: 38, volta: 0.25, apoio: 1, calma: [0.2, 0.75], prima: [0.24, 0.44], saida: 0.65, sobe: 14, arranca: 0.028, dribla: 1, linha: [12, 58], aperta: 100, fecham: 4, contra: 2.4, cruza: 0.75, ideias: {saida: 0.8, tabela: 1, ultrapassagem: 1.5, virada: 0.8, pivo: 1, costas: 1.3}}};
export const estiloDe = (e: Estrategia | undefined): Estilo => ESTILOS[e ?? "equilibrado"] ?? ESTILOS.equilibrado;

/** a quem a bola procura, pelo lugar dela no campo: atrás, a defesa e o meio; no meio, o meio; na frente, o ataque */
const PROCURA: Record<Setor, readonly [number, number, number]> = {G: [-0.9, -1.6, -3], D: [2, 1.6, 0.1], M: [0.4, 0.35, 0.35], A: [-1.8, -1.2, 0.3]};
/** o quanto vale passar para alguém do setor s, com a bola a u da própria linha de fundo (0 a 100) */
export const procura = (s: Setor, u: number): number => { const p = PROCURA[s], a = lim((u - 28) / 20), b = lim((u - 58) / 18); return p[0] + (p[1] - p[0]) * a + (p[2] - p[1]) * b; };

/** as linhas de um time sem a bola, juntas: quanto o meio e o ataque ficam, no máximo, à frente da defesa (unidades) */
const JUNTAS = {M: 8, A: 16} as const;
/** e na largura: quanto cada um chega para dentro */
export const ESTREITA = 0.84;
/** onde alguém do setor s fica, com a linha da defesa em d e o lugar dele em u: ninguém longe demais dela */
export const junta = (s: "M" | "A", u: number, d: number): number => { const m = d + JUNTAS[s]; return u > m ? m + (u - m) * 0.18 : u; };
/** com a bola, o time também vai junto: quanto o meio e o ataque ficam, no máximo, à frente da defesa (unidades), e o lugar de alguém deles com
 *  a defesa em d. Com a bola lá atrás, o ataque recua para dar opção */
const COM_ELA = {M: 20, A: 28} as const;
export const juntaCom = (s: "M" | "A", u: number, d: number): number => Math.min(u, d + COM_ELA[s]);
/** o time está esticado demais? 0: não; 1: muito. tam: do último ao primeiro, sem o goleiro (unidades) */
export const esticado = (tam: number): number => lim((tam - 31) / 11);
/** a altura da última linha, com a bola a u do próprio gol: a do time (d), ou mais à frente, para não deixar a bola longe demais */
export const naLinha = (e: Estilo, u: number, d: number): number => Math.min(Math.max(naEntrada(u), u > 34 ? d : 0, u - e.linha[0]), e.linha[1]);
/** na frente da própria área, a linha para na entrada dela: só recua para dentro com a bola já perto */
const ENTRADA = 18.5, naEntrada = (u: number): number => u > 27 ? ENTRADA : Math.max(6, ENTRADA - (27 - u) * 0.85);
