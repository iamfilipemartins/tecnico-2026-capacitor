// Lista de jogos salvos no aparelho (versão web: apps/web/src/save/jogos-salvos.js). Em construção: por enquanto só
// grava o jogo aberto.
import {salvar} from "./jogo";

/** guarda o jogo aberto na lista de jogos salvos; devolve o recado para o jogador */
export async function salvarNaLista(): Promise<string> { salvar(); return "Jogo salvo."; }
