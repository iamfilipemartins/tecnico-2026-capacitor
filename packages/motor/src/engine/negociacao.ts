// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES} from "../data/base.ts";
import {idadeEm, mudouElenco, semFaixaQueda} from "./nucleo.ts";
import {forcaTime, serieDe} from "./temporada.ts";
import {clamp} from "./entressafra.ts";
import {ECO, LIVRE, anoBase, anosContrato, insatisfeito, porte, r1, r5, salMercado, salRenovacao, valorDe} from "./mercado.ts";
import {salClube, semEspaco} from "./financas.ts";
import type {Id, Jogador, Jogo, PorClube, Sigla} from "../tipos.ts";

// ---------- negociação: elencos, preços, pedidas e propostas (enviadas e recebidas) ----------
// mapa de cada jogador no próprio elenco: posição entre os mais fortes, titular, destaque (3 mais fortes), quantos há no setor
// e se é negociável (no seu time: os que você listou; na IA: quem sobra no elenco ou é veterano reserva)
/** lugar do jogador no próprio elenco (mapaElencos) */
export interface LugarElenco {
  /** posição entre os mais fortes do elenco (0: o mais forte) */
  i: number;
  /** titular, destaque (um dos 3 mais fortes) e negociável */
  tit: boolean;
  chave: boolean;
  neg: boolean;
  /** quantos há no setor dele */
  setor: number;
}
/** lugar de cada jogador (de clube da base) no próprio elenco, por id */
export type MapaElencos = Map<Id, LugarElenco>;
export function mapaElencos(G: Jogo): MapaElencos {
  const por: PorClube<Jogador[]> = {}, M: MapaElencos = new Map(), lst = new Set(G.lst || []);
  for (const p of G.P) if (p.c !== LIVRE && CLUBES[p.c]) (por[p.c] ||= []).push(p);
  for (const [c, el] of Object.entries(por)) {
    el.sort((a, b) => b.ce - a.ce); const sr = {G: 0, D: 0, M: 0, A: 0}, cont = {G: 0, D: 0, M: 0, A: 0};
    for (const p of el) cont[p.s]++;
    el.forEach((p, i) => {
      const r = sr[p.s]++, idade = idadeEm(p, anoBase(G)) ?? 27, tit = r < {G: 1, D: 5, M: 5, A: 3}[p.s], promessa = idade <= 21 && p.pot >= p.ce + 6;
      const neg = c === G.clube ? lst.has(p.id) : !tit && !promessa && (i >= 24 || idade >= 33);
      M.set(p.id, {i, tit, chave: i < 3, neg, setor: cont[p.s]});
    });
  }
  return M;
}
// o mínimo que o clube aceita: destaque 2 vezes o valor; titular 1,4; reserva 1,1; negociável 0,85; caixa negativo, 15% menos.
// Na Série C (fora das competições), qualquer um sai por 60% do valor. Ninguém vende quem deixaria o setor abaixo do mínimo
export const VENDA_C = 0.6;
export function minimoVenda(G: Jogo, p: Jogador, M: MapaElencos = mapaElencos(G)): number {
  if (p.c === LIVRE) return 0;
  if (p.ep) return Infinity;  // emprestado: não pode ser vendido
  const e = M.get(p.id); if (!e || e.setor <= ECO.minSetor[p.s]) return Infinity;
  return r1(valorDe(G, p) * (G.div.C?.includes(p.c) ? VENDA_C : e.neg ? 0.85 : e.chave ? 2 : e.tit ? 1.4 : 1.1) * (G.cx[p.c] < 0 ? 0.85 : 1));
}
export const pedidoDe = (G: Jogo, p: Jogador): number => minimoVenda(G, p);
// salário que o jogador pede para mudar de clube: o de mercado (ou 5% acima do que ganha); clube maior, da Série A ou mais
// forte atrai e ele aceita menos; o contrário, pede mais (subir de série atrai; descer, não). Sem clube, pede o de mercado
export function pedidaJogador(G: Jogo, p: Jogador, dest: Sigla): number {
  const sm = salMercado(G, p);
  if (p.c === LIVRE || !CLUBES[p.c]) return r5(sm * (1 - (porte(dest) - 3) * 0.03));
  const o = p.c, dd = serieDe(G, dest), dO = serieDe(G, o);
  const atr = (porte(dest) - porte(o)) * 0.04 + (dd !== dO ? (dd < dO ? 0.12 : -0.15) : 0) + (forcaTime(G, dest) - forcaTime(G, o)) * 0.008;
  return r5(Math.max(sm * 0.8, Math.max(sm, (p.sal || 0) * 1.05) * clamp(1 - atr, 0.8, 1.3)));
}
// renovação: o salário de mercado (quem ganha acima aceita até 20% a menos); destaque, titular, insatisfeito e quem joga pouco
// pedem um pouco mais
export function pedidaRenovacao(G: Jogo, p: Jogador, M: MapaElencos = mapaElencos(G)): number {
  const e = M.get(p.id); return r5(salRenovacao(G, p) * (e?.chave ? 1.1 : e?.tit ? 1.05 : 1) * (insatisfeito(G, p) ? 1.08 : 1) * (semEspaco(G, p) ? 1.15 : 1));
}
// janelas em sequência: a pré-temporada do ano (2·ano) e a do meio do ano (2·ano + 1). Uma transferência feita fora de janela
// (quem estava sem clube) conta para a janela anterior, para que a seguinte já libere a venda
export const janelaN = (ano: number, rod: number): number => 2 * ano + (rod >= ECO.janela[0] ? 1 : 0);
export const rodTransf = (G: Jogo): number => G.fase === "mercado" || G.fase === "fim" ? 0 : G.rod;
// quem chegou a um clube nesta janela: não pode ser vendido de novo antes da próxima
export const movidos = (G: Jogo): Set<Id> => { const j = janelaN(anoBase(G), rodTransf(G)); return new Set((G.transf || []).filter(x => x[4] !== LIVRE && !x[6] && janelaN(x[0], x[1]) === j).map(x => x[2])); };
export const janelaAberta = (G: Jogo): boolean => G.fase === "mercado" || (G.fase === "liga" && G.rod >= ECO.janela[0] && G.rod <= ECO.janela[1]);
// transferência: o comprador paga o vendedor; o jogador assina com o salário e a duração combinados (IA: os de mercado)
export function transferir(G: Jogo, p: Jogador, para: Sigla, preco: number, sal?: number, anos?: number): void {
  const de = p.c;
  if (de !== LIVRE && G.cx[de] != null) G.cx[de] = r1(G.cx[de] + preco);
  G.cx[para] = r1((G.cx[para] ?? 0) - preco);
  if (de === G.clube) { G.bal.vend = r1(G.bal.vend + preco); G.esc = G.esc.filter(id => id !== p.id); }
  if (para === G.clube) G.bal.comp = r1(G.bal.comp + preco);
  p.c = para; mudouElenco(); p.ct = anoBase(G) - 1 + (anos || anosContrato(G, p)); p.sal = sal || (para === G.clube ? salMercado(G, p) : salClube(G, para, p)); p.am = 0; p.kac = 0;
  semFaixaQueda(p, G.temp);
  // registro: [temporada, rodada (0 na pré-temporada), jogador, de, para, valor]
  G.transf.push([anoBase(G), rodTransf(G), p.id, de, para, preco]);
  G.ofertas = G.ofertas.filter(o => o.id !== p.id);
  G.neg = (G.neg || []).filter(x => x.id !== p.id || x.st === "ok" || (x.st === "env" && x.t === "compra" && para !== G.clube));
  if (G.lst) G.lst = G.lst.filter(id => id !== p.id);
  if (de === G.clube && G.cob) for (const k of ["pen", "fal"] as const) if (G.cob[k] === p.id) G.cob[k] = null;
}
export function liberar(G: Jogo, p: Jogador): void {
  if (p.c === G.clube) { G.esc = G.esc.filter(id => id !== p.id); if (G.cob) for (const k of ["pen", "fal"] as const) if (G.cob[k] === p.id) G.cob[k] = null; }
  if (p.c === G.clube) G.transf.push([anoBase(G), rodTransf(G), p.id, p.c, LIVRE, 0]);  // só as dispensas do seu time ficam no registro
  G.ofertas = G.ofertas.filter(o => o.id !== p.id); G.neg = (G.neg || []).filter(x => x.id !== p.id || x.t === "compra");
  if (G.lst) G.lst = G.lst.filter(id => id !== p.id);
  p.c = LIVRE; mudouElenco(); p.ct = null; semFaixaQueda(p, G.temp);
}
