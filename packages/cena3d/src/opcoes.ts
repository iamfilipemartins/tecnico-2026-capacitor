// As opções da cena a partir do roteiro: as camisas (a 1, com as listras e faixas do clube; a trocada, lisa), o calção, as meias, a
// gola e a cor dos números; e a aparência de cada jogador. A mesma escolha na versão web e no app
import {aparenciaDaBase, corPeito, desenhoCamisa, escurecer} from "@jogo/motor/consultas";
import {CALCOES} from "@jogo/motor/data/base";
import {coresDaCena, type Roteiro} from "@jogo/motor/replay";
import {lum} from "@jogo/motor/texto";
import type {Id, Jogador, Partida} from "@jogo/motor/tipos";
import {distCor} from "@jogo/motor/uniformes";
import {aparenciaCom, type Aparencia} from "./aparencia.ts";
import type {OpcoesCampo} from "./campo.ts";
import type {OpcoesCena} from "./cena.ts";
import type {Camisa} from "./camisa.ts";

/** o que um time (ou o goleiro dele) veste */
export interface Veste {camisa: Camisa; calcao: string; /** a lista do lado do calção */ lista: string; meia: string; /** a barra e as listras do meião */ punho: string; gola: string}
export interface Vestes {at: Veste; def: Veste; gol: Veste}
const tintaEm = (cor: string) => lum(cor) > 0.45 ? "#111" : "#fff", BRANCO = "#f4f4f1", ESCURO = "#23272c";
/** abaixo disso (em Lab), dois meiões se confundem; e um detalhe some na cor em que está */
const PERTO = 30;
const outra = (base: string, ...l: string[]) => l.find(c => distCor(base, c) >= PERTO) ?? tintaEm(base);
/** o que veste o time que ataca (at), o que defende (def) e o goleiro dele (gol). fora: qual dos dois é o visitante: com os meiões
 *  parecidos, é ele quem troca */
export function uniformes(c: Roteiro["cores"], fora: "at" | "def" = "def"): Vestes {
  const time = (l: "at" | "def"): Veste => {
    const um = c.um[l], d = um ? desenhoCamisa(um) : null, [corpo, mangas] = c[l], gola = d?.gola ?? mangas, [calcao, meia] = (um && CALCOES[um]) || [mangas, corpo];
    // com a camisa 1, a gola em V ou redonda é de cada clube, sempre a mesma
    const golaV = !um || [...um].reduce((t, k) => t + k.charCodeAt(0), 0) % 2 === 0, tinta = tintaEm(um && d ? corPeito(um) : corpo);
    return {camisa: {corpo, mangas, desenho: d, tinta, gola, golaV, escudo: [mangas, corpo]}, calcao, lista: outra(calcao, corpo, mangas), meia, punho: outra(meia, calcao, mangas, corpo), gola};
  };
  const v = {at: time("at"), def: time("def")}, casa = v[fora === "at" ? "def" : "at"], visita = v[fora], [corpo, mangas] = c[fora];
  if (distCor(casa.meia, visita.meia) < PERTO) { visita.meia = [mangas, corpo, visita.calcao, BRANCO, ESCURO].find(k => distCor(k, casa.meia) >= PERTO)!; visita.punho = outra(visita.meia, visita.calcao, mangas, corpo); }
  const gk = c.gol, manga = escurecer(gk, 0.72), calcao = escurecer(gk, 0.22), gola = escurecer(gk, 0.4);
  return {...v, gol: {camisa: {corpo: gk, mangas: manga, tinta: tintaEm(gk), gola, escudo: [manga, gk]}, calcao, lista: gk, meia: gk, punho: calcao, gola}};
}
/** a aparência de cada jogador do jogo: a que a base diz e, no resto, a sorteada pelo id */
export const aparencias = (P: readonly Jogador[]) => (id: Id): Aparencia => aparenciaCom(id, P[id] && aparenciaDaBase(P[id]));
/** G: o jogo, para a aparência de cada um */
export const opcoesDaCena = (G: {P: readonly Jogador[]}, rot: Roteiro, op: Pick<OpcoesCena, "dur" | "proporcao" | "numeros" | "sombra">): OpcoesCena => ({...op, vestes: uniformes(rot.cores, rot.l === "h" ? "def" : "at"), aparencia: aparencias(G.P)});
/** as opções do campinho ao vivo: os uniformes dos dois times, com os dois goleiros, e as cores da torcida de cada um */
export function opcoesDoCampo(G: {P: readonly Jogador[]}, P: Pick<Partida, "h" | "a">, op: Pick<OpcoesCampo, "proporcao" | "sombra" | "numero">): OpcoesCampo {
  const c = coresDaCena(P, "h"), u = uniformes(c), v = uniformes(coresDaCena(P, "a"), "at");
  return {...op, vestes: {h: u.at, a: u.def, gh: v.gol, ga: u.gol}, torcida: {h: [...c.at], a: [...c.def]}, aparencia: aparencias(G.P)};
}
