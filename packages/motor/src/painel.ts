// O que o cabeçalho e o botão principal mostram fora do jogo ao vivo: as mesmas linhas na interface web
// (apps/web/src/ui/render.js) e no app. Saíram de topo() com o mesmo texto.
import {NOMES} from "@dados";
import {classificacao} from "./engine/tabela.ts";
import {divDe, envolvidoPlayoff} from "./engine/temporada.ts";
import {reais} from "./engine/propostas.ts";
import {copaPendente, naCopa, pernaCopa} from "./engine/copa.ts";
import type {JogadorBase, Jogo, Setor, Sigla} from "./tipos.ts";

/** pré-temporada (janela de transferências), sem jogo em andamento */
export const naPreTemporada = (G: Jogo) => G.fase === "mercado" && !G.partida;
/** fase da Copa sem o seu time: dá para assistir antes de jogar a rodada (se não, ela é simulada com a rodada) */
export const podeVerCopa = (G: Jogo) => !G.partida && G.modo !== "jogo" && G.fase === "liga" && copaPendente(G) && !naCopa(G);
/** texto do segundo botão da barra (assistir à Copa ou pular a pré-temporada); null quando ele não aparece */
export const textoSegundoBotao = (G: Jogo): string | null => podeVerCopa(G) ? "Ver a Copa" : naPreTemporada(G) ? "Começar já" : null;

/** as linhas embaixo do nome do clube, uma informação por linha (sem as vazias); fora do jogo ao vivo */
export function linhasPainel(G: Jogo): string[] {
  const s = G.clube, d = divDe(G, s), caixa = `caixa de ${reais(G.cx?.[s] ?? 0)}`;
  if (naPreTemporada(G)) return [`Pré-temporada ${G.temp + 1}`, `Série ${d} · ${caixa}`, `Janela de transferências: dia ${G.merc!.dia} de ${G.merc!.dias}`];
  const t = classificacao(G, d), pos = t.findIndex(x => x.s === s) + 1, tb = G.tab[s], acabou = G.modo === "jogo" && G.ult && G.fase !== "fim";
  // o playoff de acesso é só da Série B (3º × 6º e 4º × 5º): quem não está nele vê que as 38 rodadas acabaram
  const env = G.fase === "playoff" && envolvidoPlayoff(G);
  const fase = acabou ? `${G.ult!.rot} encerrada` : G.fase === "liga" ? (copaPendente(G) && naCopa(G) ? `${NOMES.copa} · ${pernaCopa(G.copa!)}` : `Rodada ${Math.min(G.rod + 1, 38)} de 38`)
    : G.fase === "playoff" ? (env ? `Playoff de acesso · jogo de ${G.po!.perna === 0 ? "ida" : "volta"}` : "38 rodadas encerradas")
    : G.fase === "final" ? (naCopa(G) ? `Final da ${NOMES.copa}` : `Falta a final da ${NOMES.copa}`) : "Temporada encerrada";
  return [`Temporada ${G.temp}`, `Série ${d} · ${caixa}`, fase, G.fase === "playoff" && !env && !acabou ? "Falta o playoff da Série B" : "",
    tb.j ? `${pos}º lugar com ${tb.p} ponto${tb.p === 1 ? "" : "s"}` : ""].filter(Boolean);
}

/** texto do botão principal fora do jogo ao vivo (no jogo, ele é "Pular para o fim") */
export function textoBotao(G: Jogo): string {
  if (naPreTemporada(G)) return G.merc!.dia < G.merc!.dias ? `Próximo dia (${G.merc!.dia + 1}/${G.merc!.dias})` : `Começar a temporada ${G.temp + 1}`;
  if (G.modo === "jogo") return G.fase === "fim" ? "Siga para a próxima temporada" : G.fase === "final" ? "Siga para a final da Copa" : G.fase === "playoff" && !envolvidoPlayoff(G) && G.po!.perna === 1 ? "Ver o jogo de volta" : "Siga para a próxima rodada";
  return G.fase === "liga" ? (copaPendente(G) && naCopa(G) ? "Jogar a Copa" : `Jogar rodada ${G.rod + 1}`) : G.fase === "playoff" ? (G.po!.conf.some(x => x.includes(G.clube)) ? `Jogar playoff (${G.po!.perna === 0 ? "ida" : "volta"})` : `Ver o playoff da Série B (${G.po!.perna === 0 ? "ida" : "volta"})`)
    : G.fase === "final" ? (naCopa(G) ? "Jogar a final da Copa" : "Ver a final da Copa") : `Ir para a pré-temporada ${G.temp + 1}`;
}

/** força de um clube na escolha de clube: média das forças do melhor time possível (1 goleiro, 4 defensores, 4 meias e
 * 2 atacantes) */
export function forcaXI(base: JogadorBase[], s: Sigla): number {
  const el = base.filter(p => p.c === s).sort((a, b) => b.f - a.f), q: Record<Setor, number> = {G: 1, D: 4, M: 4, A: 2}, xi: number[] = [];
  for (const p of el) if (q[p.s] > 0) { xi.push(p.f); q[p.s]--; }
  return xi.length ? Math.round(xi.reduce((a, b) => a + b, 0) / xi.length) : 0;
}
