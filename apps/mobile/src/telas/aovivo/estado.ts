// Estado da partida ao vivo na tela: o do motor (AoVivo: pausa, painel de trocas aberto, jogador selecionado, festa do
// gol, intervalo esperando a festa). Fica fora do jogo salvo. As regras estão em @jogo/motor/aovivo; aqui, só como as
// telas mudam esse estado e quando o jogo é salvo e redesenhado.
import {G} from "@jogo/motor/estado";
import {novoAoVivo, type AoVivo} from "@jogo/motor/aovivo";
import type {Jogo} from "@jogo/motor/tipos";
import {avisar, salvar} from "../../jogo";

// chances: esta tela mostra as cenas das grandes chances (com a opção de replay que as inclui); trocas: e as substituições
// no campinho; casos: e os cartões e as lesões; saidas: e a saída de bola (o relógio espera por ela); deixas: e, antes da cena de um
// lance, o campinho leva a bola até quem a começa (Campo3D.tsx diz em vv.onde onde cada um está e, em vv.noMeio, se a bola ainda
// está no meio-campo)
export const vv: AoVivo = Object.assign(novoAoVivo(), {chances: true, trocas: true, deixas: true, casos: true, saidas: true});
/** muda só o estado da tela (abrir ou fechar o painel de trocas, escolher quem sai) e redesenha */
export function mudarVivo(f: (vv: AoVivo) => void) { f(vv); avisar(); }
/** um toque do técnico que pode mudar o jogo (substituir, goleiro do banco, seguir com um a menos…): as funções do
 * motor devolvem true quando o jogo mudou, e aí ele é salvo; a tela sempre redesenha */
export function agirVivo(f: (G: Jogo, vv: AoVivo) => boolean | void) { if (!G) return; if (f(G, vv)) salvar(); avisar(); }
