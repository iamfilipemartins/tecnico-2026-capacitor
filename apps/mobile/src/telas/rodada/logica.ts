// Contas da tela do fim da rodada que a versão web faz junto com o HTML (resumos.js, render.js, painel.js, mercado.js).
// Puras e tipadas, com a mesma regra da versão web.
import {nomeCurto} from "@jogo/motor/consultas";
import {r1} from "@jogo/motor/engine/mercado";
import type {Balanco, Evento, Fora, Id, Jogador, Jogo, Lado, PorId, Sigla} from "@jogo/motor/tipos";

/** nome nos lances e nas escalações: o curto quando passa de 11 letras */
export const nomeLance = (p: Pick<Jogador, "n">) => p.n.length > 11 ? nomeCurto(p.n) : p.n;
/** milhar com ponto (toLocaleString("pt-BR") da versão web, sem depender do Intl do aparelho) */
export const mil = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
/** desfaz os escapes de HTML do registro do narrador (os textos foram gravados prontos para o innerHTML) */
export const desEsc = (t: string) => t.replace(/&(amp|lt|gt|quot|#39);/g, (_, k: string) => ({amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'"} as Record<string, string>)[k]);

// ---------- placar, lances e escalações ----------
/** o mínimo de um jogo para o placar, os lances e as escalações: serve ao jogo terminado (JogoFeito) e, na fase 4, ao
 * jogo ao vivo (Partida). As notas vêm à parte (no JogoFeito, nt; na Partida, só no fim e em outro formato) */
export interface JogoBase {
  h: Sigla; a: Sigla; gh: number; ga: number; ev: Evento[];
  L?: Record<Lado, {ini: Id[]; fora?: Fora[]; on?: Id[]; en?: PorId<number>}>;
}
/** de que lado jogou (titular ou quem entrou) */
export const ladoDe = (j: JogoBase, id: Id): Lado => j.L?.h.ini.includes(id) || j.ev.some(e => e[1] === "sub" && e[3] === "h" && e[2] === id) ? "h" : "a";
/** craque do jogo: a maior nota (no empate, quem venceu) */
export function craqueDe(j: JogoBase, nt?: PorId<number>): [Id, number] | null {
  if (!nt) return null;
  const sg = Math.sign(j.gh - j.ga), peso = (id: Id) => ladoDe(j, id) === "h" ? sg : -sg;
  return Object.entries(nt).map(([id, n]): [Id, number] => [+id, n]).sort((x, y) => y[1] - x[1] || peso(y[0]) - peso(x[0]))[0] || null;
}
/** o que o craque fez na partida: [ícone, texto] */
export function feitosCraque(G: Jogo, j: JogoBase & {df?: PorId<number>}, id: Id): [string, string][] {
  const p = G.P[id], ev = j.ev, pl = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
  const gols = ev.filter(e => e[1] === "gol" && e[2] === id), pen = gols.filter(e => e[5] === "pen").length, fal = gols.filter(e => e[5] === "fal").length;
  const ast = ev.filter(e => e[1] === "gol" && e[4] === id).length, defs = j.df?.[id] || 0, penDef = ev.filter(e => e[1] === "pp" && e[4] === id && e[5] === "def").length;
  const sofreu = ladoDe(j, id) === "h" ? j.ga : j.gh, entrou = ev.find(e => e[1] === "sub" && e[2] === id);
  const saiu = ev.find(e => (e[1] === "sub" && e[4] === id) || ((e[1] === "vm" || e[1] === "les") && e[2] === id));
  const itens: [string, string][] = [];
  if (gols.length) itens.push(["⚽", pl(gols.length, "gol", "gols") + (pen || fal ? ` (${[pen ? `${pen} de pênalti` : "", fal ? `${fal} de falta` : ""].filter(Boolean).join(", ")})` : "")]);
  if (ast) itens.push(["👟", pl(ast, "assistência", "assistências")]);
  if (penDef) itens.push(["🧤", pl(penDef, "pênalti defendido", "pênaltis defendidos")]);
  if (defs) itens.push(["🧤", pl(defs, "defesa difícil", "defesas difíceis")]);
  if (!sofreu && (p.s === "G" || p.s === "D")) itens.push(["", "sem sofrer gol"]);
  if (entrou) itens.push(["", `entrou aos ${entrou[0]}'`]); else if (saiu) itens.push(["", `saiu aos ${saiu[0]}'`]);
  return itens;
}

// ---------- resultados ----------
/** uma linha da lista de resultados: jogo da rodada, da Copa (com ida e volta) ou ao vivo */
export interface LinhaRes {
  h: Sigla; a: Sigla; gh: number | null; ga: number | null;
  legs?: [number, number][]; pi?: number[]; agr?: number[]; pen?: {h: number; a: number} | null; ev?: Evento[];
}
/** embaixo do placar: no confronto da Copa, a ida e a volta; no jogo da volta, o agregado; e os pênaltis */
export const notasRes = (j: LinhaRes) => [
  ...(j.legs ? [`ida ${j.legs[0][0]}-${j.legs[0][1]}`, `volta ${j.legs[1][0]}-${j.legs[1][1]}`]
    : j.pi && j.gh != null && j.ga != null ? [`agr. ${j.pi[0] + j.gh}-${j.pi[1] + j.ga}`] : j.agr ? [`agr. ${j.agr[0]}-${j.agr[1]}`] : []),
  ...(j.pen ? [`pên. ${j.pen.h}-${j.pen.a}`] : [])];

// ---------- público ----------
/** por que o público foi esse (painel.js) */
export const MOT_PUB: Record<string, string> = {briga: "time brigando na tabela", nada: "time sem nada em jogo na tabela", copa: "jogo de Copa", playoff: "playoff de acesso"};

// ---------- fim da temporada ----------
/** posições do playoff da Série B em cada confronto */
export const POS_PO: [number, number][] = [[3, 6], [4, 5]];
/** linhas do balanço da temporada (balancoHTML em mercado.js): [rótulo, valor, total?, sinal do saldo] */
export type LinhaBal = [rot: string, v: number, tot?: boolean, sinal?: "pos" | "neg"];
export function linhasBalanco(b: Balanco, cx?: number | null): LinhaBal[] {
  const rec = r1(b.tv + (b.pat || 0) + b.bil + b.prem + b.vend), des = r1(b.sal + b.comp + (b.cus || 0) + (b.man || 0) + (b.inv || 0)), sal = r1(rec - des);
  return [["Cota de TV", b.tv], ["Patrocínio", b.pat || 0], ["Bilheteria", b.bil], ["Premiação", b.prem], ["Vendas", b.vend], ["Receitas", rec, true],
    ["Salários e multas", b.sal], ["Custos do clube", b.cus || 0], ["Manutenção", b.man || 0], ...(b.inv ? [["Investimentos", b.inv] as LinhaBal] : []),
    ["Compras", b.comp], ["Despesas", des, true], ["Saldo", sal, true, sal < 0 ? "neg" : "pos"], ...(cx != null ? [["Caixa no fim", cx, true] as LinhaBal] : [])];
}
