// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FINAL_COPA} from "@dados";
import {rng} from "./nucleo.ts";
import {classificacao} from "./tabela.ts";
import {divDe, naSerieC} from "./temporada.ts";
import {clamp} from "./entressafra.ts";
import {ECO, capEstadio, cotaTV, folhaMes, porte, r1} from "./mercado.ts";
import {custoClube} from "./financas.ts";
import type {Div, Jogo, LinhaClassificacao, Partida, Rodada, Sigla} from "../tipos.ts";

/** o que ainda está em jogo para o clube no campeonato: briga (título, vaga ou fuga da queda), nada (fim de temporada sem
 *  objetivo) ou normal */
export type Motivacao = "normal" | "briga" | "nada";

// ---------- público e bilheteria ----------
// o público acompanha o momento do time (últimos 5 jogos) e o que ainda está em jogo: quem briga por título, vaga ou
// para não cair enche o estádio mesmo em má fase; quem não briga por mais nada esvazia
// o que ainda está em jogo para o clube: título, os 4 primeiros (na B, a zona de acesso e playoff) ou a fuga do rebaixamento
export function motivacao(G: Jogo, s: Sigla, t: LinhaClassificacao[]): Motivacao {
  const d = divDe(G, s), i = t.findIndex(x => x.s === s), pts = t[i].p, r = G.rod, resta = 3 * (38 - r);
  if (r < 6) return "normal";
  const folga = r < 20 ? 6 : r < 30 ? 5 : 4, alcanca = (alvo: number) => pts + resta >= alvo && alvo - pts <= folga;
  const titulo = i === 0 || alcanca(t[0].p), vaga = d === "A" ? i < 4 || alcanca(t[3].p) : i < 6 || alcanca(t[5].p);
  const queda = i >= 16 ? pts + resta >= t[15].p : pts - t[16].p < folga;
  return titulo || vaga || queda ? "briga" : r >= 19 ? "nada" : "normal";
}
export function definirPublico(G: Jogo, P: Partida, tipo: Rodada["tipo"], tabs: Record<Div, LinhaClassificacao[]>): void {
  const s = P.h, t = P.neutro ? Math.max(porte(P.h), porte(P.a)) : porte(s), serieB = !P.neutro && divDe(G, s) === "B";
  const cap = P.neutro ? FINAL_COPA[1] : capEstadio(s, G), dem = P.neutro ? FINAL_COPA[1] : ECO.estadio[t], preco = ECO.ingresso[t] * (serieB ? 0.7 : 1);
  const sq = (G.seq?.[s] || "").slice(-5), forma = sq.length ? [...sq].reduce((a, c) => a + (c === "V" ? 3 : c === "E" ? 1 : 0), 0) / (3 * sq.length) : 0.5;
  let f = 0.6 + 0.8 * forma, mot: Motivacao | Rodada["tipo"] = tipo;
  if (tipo === "liga") { mot = motivacao(G, s, tabs[divDe(G, s)]); if (mot === "briga") f = Math.max(f, 1) * 1.15; else if (mot === "nada") f *= 0.8; }
  else if (tipo === "copa") f = P.neutro ? 1.75 : Math.max(f, 0.95) * (1 + 0.08 * (G.copa?.fase || 0));
  else if (tipo === "playoff") f = Math.max(f, 1) * 1.35;
  if (!P.neutro) f *= 1 + 0.05 * (porte(P.a) - 3);
  // a procura (pelo tamanho da torcida, o momento e o adversário) varia bastante de jogo para jogo e esbarra na capacidade
  // real do estádio; clássico lota quase sempre (de 87% a 100%), em qualquer momento do time
  const occ = clamp(0.55 * f * (0.55 + 0.9 * rng()), 0.08, 1.4);
  let pub = Math.min(cap, dem * occ);
  if (P.cl && !P.neutro) pub = Math.max(pub, cap * (0.87 + 0.13 * rng()));
  if (P.neutro) pub = cap * (0.88 + 0.12 * rng());
  P.pub = Math.round(pub / 10) * 10; P.cap = cap; P.renda = Math.round(P.pub * preco / 1e4) / 100; P.mot = mot;
}
export function publicoRodada(G: Jogo, partidas: Partida[], tipo: Rodada["tipo"]): void { const tabs = {A: classificacao(G, "A"), B: classificacao(G, "B")}; for (const P of partidas) definirPublico(G, P, tipo, tabs); }
// receita da bilheteria (no fim do jogo): campo neutro divide entre os dois
export function receberBilheteria(G: Jogo, P: Partida): void {
  if (!P.renda) return;
  const div: [Sigla, number][] = P.neutro ? [[P.h, P.renda / 2], [P.a, P.renda / 2]] : [[P.h, P.renda]];
  for (const [s, v] of div) { G.cx[s] = r1((G.cx[s] ?? 0) + v); if (s === G.clube) G.bal.bil = r1(G.bal.bil + v); }
}
// a cada rodada do campeonato: cota de TV, patrocínio, folha salarial (12 meses divididos pelas 38 rodadas) e custos do clube
// (os clubes na Série C também: sem jogos, mas com salários)
export function financasRodada(G: Jogo): void {
  for (const s of G.div.A.concat(G.div.B, naSerieC(G))) {
    const tv = cotaTV(G, s) / 38, pat = (G.pv?.[s] ?? 0) / 38, sal = folhaMes(G, s) * 12 / 38 / 1000, cus = custoClube(G, s) / 38;
    G.cx[s] = r1((G.cx[s] ?? 0) + tv + pat - sal - cus);
    if (s === G.clube) { G.bal.tv = r1(G.bal.tv + tv); G.bal.pat = r1((G.bal.pat || 0) + pat); G.bal.sal = r1(G.bal.sal + sal); G.bal.cus = r1((G.bal.cus || 0) + cus); }
  }
}
