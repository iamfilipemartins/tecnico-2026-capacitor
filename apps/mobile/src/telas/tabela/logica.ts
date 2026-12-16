// Contas da aba Tabela, sem desenho (versão web: pTab em painel.js; copaHTML, notasRes, poResumo e finHTML em
// resumos.js). Copiam a regra da versão web sem mudar o resultado.
import type {Div, Jogador, Jogo, LinhaClassificacao, Penaltis, Resumo, Sigla} from "@jogo/motor/tipos";
import {classificacao} from "@jogo/motor/engine/tabela";
import {divDe} from "@jogo/motor/engine/temporada";
import {COPA, finalCopa} from "@jogo/motor/engine/copa";
import {elencoDe, r1, ultimoAno} from "@jogo/motor/engine/mercado";
import {artC} from "@jogo/motor/engine/pretemporada";
import {agendaClube, mediaNota, type JogoAgenda} from "@jogo/motor/consultas";

/** a série aberta: A, B ou a Copa (C) */
export type Serie = "A" | "B" | "C";
export type Resultado = "V" | "E" | "D";

// ---------- classificação ----------
/** zona da posição i (0 é o primeiro): na A os 4 últimos caem; na B 2 sobem direto, do 3º ao 6º vão ao playoff e os 4
 * últimos caem */
export type Zona = "up" | "po" | "dn" | null;
export const zona = (d: Div, i: number): Zona => d === "A" ? (i >= 16 ? "dn" : null) : i < 2 ? "up" : i < 6 ? "po" : i >= 16 ? "dn" : null;
/** a classificação mostrada: a final (guardada na pré-temporada) ou a de agora */
export const tabelaDe = (G: Jogo, d: Div): LinhaClassificacao[] => G.fase === "mercado" && G.final ? G.final[d] : classificacao(G, d);
/** o que diz o canto do título: rodadas jogadas, playoff ou classificação final */
export function estadoTabela(G: Jogo, t: LinhaClassificacao[]): string {
  const fim = G.fase === "mercado" && G.final, jog = t[0]?.j || 0;
  return fim ? `classificação final de ${G.temp}` : G.fase === "playoff" ? "fase de pontos encerrada · playoff de acesso"
    : G.fase === "fim" || G.fase === "final" || jog >= 38 ? "classificação final" : jog ? `${jog} de 38 rodadas` : "antes da 1ª rodada";
}
/** próximo jogo do seu time no campeonato (só na série dele e na fase de pontos); o adversário fica destacado */
export function proxLiga(G: Jogo, d: Div): JogoAgenda | null {
  if (d !== divDe(G, G.clube) || G.fase !== "liga") return null;
  return agendaClube(G).find(x => x.tipo === "liga" && !x.res && !x.passado) ?? null;
}
/** os últimos 5 resultados do clube, do mais antigo ao mais recente */
export const ultimos = (G: Jogo, s: Sigla): Resultado[] => [...(G.seq?.[s] || "").slice(-5)].filter((r): r is Resultado => r === "V" || r === "E" || r === "D");
export const NOME_RES: Record<Resultado, string> = {V: "vitória", E: "empate", D: "derrota"};

// ---------- listas da série ----------
/** artilharia, assistências, cartões e melhores notas dos clubes da tabela (10 de cada) */
export function listasSerie(G: Jogo, t: LinhaClassificacao[]) {
  const daTab = new Set(t.map(x => x.s)), P = G.P.filter(p => daTab.has(p.c)), nota = (p: Jogador) => mediaNota(G, p) ?? 0;
  return {
    art: P.filter(p => p.g > 0).sort((a, b) => b.g - a.g || a.j - b.j).slice(0, 10),
    gar: P.filter(p => p.as > 0).sort((a, b) => b.as - a.as || a.j - b.j).slice(0, 10),
    car: P.filter(p => p.ca || p.cv).sort((a, b) => (b.cv || 0) - (a.cv || 0) || (b.ca || 0) - (a.ca || 0)).slice(0, 10),
    // notas: quem jogou pelo menos um terço das rodadas (no mínimo 3 jogos)
    med: P.filter(p => (G.nt?.[p.id]?.[1] || 0) >= Math.max(3, Math.floor(G.rod / 3))).sort((a, b) => nota(b) - nota(a)).slice(0, 10)
  };
}

// ---------- Copa ----------
/** a Copa em andamento do ponto de vista do seu clube: o próximo confronto (já na ordem do mando da volta), se ainda
 * está vivo, se é a final e se a ida já foi jogada */
export function situacaoCopa(G: Jogo) {
  const C = G.copa, eu = C.jogos.find(x => x.includes(G.clube)), vivo = C.fase === 0 ? C.diretos.includes(G.clube) || !!eu : C.vivos.includes(G.clube);
  const fin = finalCopa(C), sl = COPA.slots[C.fase], volta = !fin && C.perna === 1 && !!C.ida, ve = volta && eu ? [eu[1], eu[0]] : eu;
  return {eu, vivo, fin, sl, volta, ve};
}
/** embaixo do placar: ida e volta do confronto, o agregado e os pênaltis */
export interface PlacarCopa { h: Sigla; a: Sigla; gh: number; ga: number; pen?: Penaltis; pi?: number[]; legs?: [number, number][]; agr?: number[] }
export const notasRes = (j: PlacarCopa): string[] => [
  ...(j.legs ? [`ida ${j.legs[0][0]}-${j.legs[0][1]}`, `volta ${j.legs[1][0]}-${j.legs[1][1]}`] : j.pi && j.gh != null ? [`agr. ${j.pi[0] + j.gh}-${j.pi[1] + j.ga}`] : j.agr ? [`agr. ${j.agr[0]}-${j.agr[1]}`] : []),
  ...(j.pen ? [`pên. ${j.pen.h}-${j.pen.a}`] : [])];
/** artilharia da Copa (5) */
export const artilhariaCopa = (G: Jogo): [Jogador, number][] =>
  Object.entries(G.copa.art).map(([id, g]): [Jogador | undefined, number] => [G.P[+id], g]).filter((x): x is [Jogador, number] => !!x[0]).sort((a, b) => b[1] - a[1]).slice(0, 5);

// ---------- resumo da temporada ----------
/** posições do playoff da B: o 3º contra o 6º e o 4º contra o 5º */
export const POS_PO = [[3, 6], [4, 5]];
/** como foi o playoff do seu clube (null se não jogou, ou logo depois do playoff, quando o quadro já está na tela) */
export function playoffResumo(G: Jogo, R: Resumo) {
  const po = R.po, rc = R.clube ?? G.clube; if (!po || (G.ult && /^Playoff/.test(G.ult.rot))) return null;
  const k = po.conf.findIndex(c => c.includes(rc)); if (k < 0) return null;
  const [hi, lo] = po.conf[k], [aH, aL] = po.ag[k], [ph, pl] = POS_PO[k];
  return {hi, lo, aH, aL, subiu: po.venc[k] === rc, txt: aH === aL ? `Empate: subiu ${artC(hi)}, mais bem colocado (${ph}º contra ${pl}º).` : `Subiu ${artC(po.venc[k])}.`};
}
/** receitas, despesas e saldo do balanço (como balancoHTML em mercado.js) */
export function totaisBalanco(b: NonNullable<Resumo["fin"]>) {
  const rec = r1(b.tv + (b.pat || 0) + b.bil + b.prem + b.vend), des = r1(b.sal + b.comp + (b.cus || 0) + (b.man || 0) + (b.inv || 0));
  return {rec, des, sal: r1(rec - des)};
}
/** contratos que terminam agora (no fim da temporada), dos melhores para os piores */
export const contratosVencendo = (G: Jogo): Jogador[] => G.fase === "fim" ? elencoDe(G, G.clube).filter(p => ultimoAno(G, p)).sort((a, b) => b.ce - a.ce) : [];
