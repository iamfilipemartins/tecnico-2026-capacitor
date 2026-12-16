// Estado da partida ao vivo na tela: o do motor (AoVivo: pausa, painel de trocas aberto, jogador selecionado, festa do
// gol, intervalo esperando a festa). Fica fora do jogo salvo. As regras estão em @jogo/motor/aovivo; aqui, só como as
// telas mudam esse estado e quando o jogo é salvo e redesenhado.
import {G} from "@jogo/motor/estado";
import {novoAoVivo, type AoVivo} from "@jogo/motor/aovivo";
import type {Jogo} from "@jogo/motor/tipos";
import {avisar, salvar} from "../../jogo";

export const vv: AoVivo = novoAoVivo();
vv.semReplay = true;  // a cena do gol (replay) ainda só existe na versão web: aqui, a comemoração é a de sempre
/** muda só o estado da tela (abrir ou fechar o painel de trocas, escolher quem sai) e redesenha */
export function mudarVivo(f: (vv: AoVivo) => void) { f(vv); avisar(); }
/** um toque do técnico que pode mudar o jogo (substituir, goleiro do banco, seguir com um a menos…): as funções do
 * motor devolvem true quando o jogo mudou, e aí ele é salvo; a tela sempre redesenha */
export function agirVivo(f: (G: Jogo, vv: AoVivo) => boolean | void) { if (!G) return; if (f(G, vv)) salvar(); avisar(); }
