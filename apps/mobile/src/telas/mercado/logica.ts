// Contas da aba Mercado que a versão web faz nas telas (mercado.js, negociacoes.js e ficha.js), com o mesmo resultado:
// janela, balanço, previsão do caixa, overall com faixa e potencial, colunas das linhas, opções das propostas, a busca de
// jogadores e os dados da ficha. Só leem o jogo.
import {CLUBES} from "@jogo/motor/data/base";
import {MOT, faixaDe, faixaSobe, idadeEm} from "@jogo/motor/engine/nucleo";
import {calendario, classificacao} from "@jogo/motor/engine/tabela";
import {divDe} from "@jogo/motor/engine/temporada";
import {ultimaTemp} from "@jogo/motor/engine/entressafra";
import {ECO, LIVRE, anoBase, anosContrato, cotaTV, folhaMes, insatisfeito, r1, r5, salMercado, ultimoAno, valorDe} from "@jogo/motor/engine/mercado";
import {janelaAberta, mapaElencos, type MapaElencos} from "@jogo/motor/engine/negociacao";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {ESTRUT, bilheteriaEst, custoClube, custoManut, estrutDoAno, jogosTemp, participacao, quaseNaoJoga, semEspaco} from "@jogo/motor/engine/financas";
import {pelo} from "@jogo/motor/engine/emprestimos";
import {mediaNota, salCurto, semAcento, temporadas} from "@jogo/motor/consultas";
import type {Balanco, Garoto, Jogador, Jogo, Oferta, Negociacao, Setor, Sigla} from "@jogo/motor/tipos";
import type {Opcao} from "../../componentes";
import type {FiltroBusca, OrdemBusca} from "./estado";

/** número inteiro com ponto de milhar ("12.345"), como toLocaleString("pt-BR") */
export const milhar = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// ---------- caixa ----------
export function janelaTxt(G: Jogo) {
  if (G.fase === "mercado" && G.merc) return `Janela aberta · pré-temporada, dia ${G.merc.dia} de ${G.merc.dias}`;
  if (janelaAberta(G)) return `Janela aberta até a rodada ${ECO.janela[1] + 1}`;
  if (G.fase === "liga" && G.rod < ECO.janela[0]) return `Janela fechada · abre depois da rodada ${ECO.janela[0]}`;
  return "Janela fechada · abre na pré-temporada";
}
/** receitas, despesas e saldo do balanço */
export function totais(b: Balanco) {
  const rec = r1(b.tv + (b.pat || 0) + b.bil + b.prem + b.vend), des = r1(b.sal + b.comp + (b.cus || 0) + (b.man || 0) + (b.inv || 0));
  return {rec, des, sal: r1(rec - des)};
}
/** manutenção das estruturas nas próximas três temporadas */
export function proxManut(G: Jogo) {
  const s = G.clube, t0 = G.temp + 1;
  return [0, 1, 2].map(n => { const k = estrutDoAno(s, t0 + n); return {t: t0 + n, nome: ESTRUT[k][1], v: custoManut(G, s, k)}; });
}
/** previsão do caixa no fim da temporada: salários, TV e patrocínio das rodadas que faltam, bilheteria dos jogos em casa
 * (pela média até aqui) e a premiação pela posição atual. null fora da liga e do playoff */
export function previsao(G: Jogo) {
  const s = G.clube, d = divDe(G, s);
  if (G.fase !== "liga" && G.fase !== "playoff") return null;
  const n = G.fase === "liga" ? 38 - G.rod : 0, cal = calendario(G)[d], casa = cal.slice(G.rod).filter(r => r.some(([h]) => h === s)).length;
  const porRodada = (cotaTV(G, s) + (G.pv?.[s] ?? 0) - folhaMes(G, s) * 12 / 1000 - custoClube(G, s)) / 38, jc = G.camp.filter(c => c.casa && c.r).length;
  const renda = jc ? (G.bal?.bil || 0) / jc : bilheteriaEst(G, s) / 19;
  const pos = classificacao(G, d).findIndex(x => x.s === s), premio = (d === "A" ? ECO.premioA : ECO.premioB)[pos];
  return {prev: r1((G.cx[s] ?? 0) + n * porRodada + casa * renda + premio), n, casa, premio, pos};
}

// ---------- overall e potencial ----------
/** o que o potencial precisa de um jogador (também serve para os jovens da base, que ainda não são jogadores) */
export type ParaPot = Pick<Jogador, "ce" | "pot" | "i"> & {mx?: number; qd?: number | null};
/** cresceAinda e potCarreira do motor (consultas), para qualquer um com idade, força e potencial */
export const cresce = (G: Jogo, p: Pick<Jogador, "i">) => { const i = idadeEm(p, anoBase(G)); return i != null && i <= MOT.cresceAte; };
export const potDe = (G: Jogo, p: ParaPot) => Math.max(Math.round(p.ce), Math.round(p.mx ?? p.ce), cresce(G, p) ? p.pot : 0);
/** overall, a faixa que pode atingir na temporada (pela forma) e o potencial da carreira */
export function ovPot(G: Jogo, p: ParaPot) {
  const fx = faixaDe(p, anoBase(G)), ov = Math.round(p.ce), pt = potDe(G, p), cr = cresce(G, p);
  return {ov, lo: Math.max(1, Math.round(p.ce - fx)), hi: Math.min(99, Math.round(p.ce + faixaSobe(p, anoBase(G)))), pt, cresce: cr, sobe: pt > ov && cr};
}
export type Jovem = ParaPot & Pick<Jogador, "n" | "pos" | "s" | "hab">;
/** o jovem da base como aparece na lista: o jogador que renasceu, ou o prospecto com a força no lugar do overall */
export function garoto(G: Jogo, b: Garoto): {v: Jovem; r: Jogador | null; joia: boolean} {
  if (b.rid != null) { const r = G.P[b.rid]; return {v: r, r, joia: !!r.joia}; }
  return {v: {...b, ce: b.f, mx: b.f}, r: null, joia: !!b.joia};
}

// ---------- linhas do mercado ----------
export type Cls = "" | "x-dn" | "x-am" | "x-up";
/** coluna embaixo da linha: o número, o rótulo e a cor */
export interface Col { v: string; r: string; cls?: Cls }
/** clube, idade e situação, embaixo do nome */
export function infoLinha(G: Jogo, p: Jogador) {
  const idade = idadeEm(p, anoBase(G)), outro = p.c !== G.clube;
  const clube = !outro ? "" : p.c === LIVRE ? "sem clube" : CLUBES[p.c]?.n ?? p.c;
  return [clube, idade != null ? idade + " anos" : "", ultimaTemp(G, p) ? "última temporada" : "", p.ep ? `emprestado ${pelo(p.ep)}` : "",
    !outro && (G.lst || []).includes(p.id) ? "negociável" : "", !outro && !p.ep && semEspaco(G, p) ? "pouco espaço" : ""].filter(Boolean).join(" · ");
}
/** linha do seu elenco: contrato, salário e valor */
export function colsMeu(G: Jogo, p: Jogador): Col[] {
  const ja = ultimoAno(G, p) && ["fim", "mercado"].includes(G.fase) && (p.ct ?? 0) <= G.temp;
  if (p.ep) return [{v: "fim da temp.", r: "empréstimo"}, {v: salCurto(p.sal || 0), r: "salário/mês"}, {v: "–", r: "emprestado"}];
  const ins = insatisfeito(G, p);
  return [{v: `até ${p.ct ?? "–"}`, r: ja ? "termina já" : ultimoAno(G, p) ? "último ano" : "contrato", cls: ultimoAno(G, p) ? "x-dn" : ""},
    {v: salCurto(p.sal || 0), r: ins ? "insatisfeito" : "salário/mês", cls: ins ? "x-am" : ""}, {v: virg1(valorDe(G, p)), r: "valor (mi)"}];
}
/** situação do jogador no clube dele (para quem quer comprar) */
export function situacao(p: Jogador, M: MapaElencos): Col {
  if (p.c === LIVRE) return {v: "livre", r: "sem clube", cls: "x-up"};
  const e = M.get(p.id);
  return e?.neg ? {v: "negociável", r: "no clube", cls: "x-up"} : e?.chave ? {v: "destaque", r: "no clube", cls: "x-dn"} : e?.tit ? {v: "titular", r: "no clube"} : {v: "reserva", r: "no clube"};
}
/** tempo de jogo na temporada e o efeito na renovação (null antes de 8 jogos) */
export function espaco(G: Jogo, p: Jogador) {
  const x = participacao(G, p), n = (G.camp?.length || 0) + (G.kj?.[p.c] || 0); if (x == null) return null;
  const j = jogosTemp(p);
  return {txt: `Jogou ${j} ${j === 1 ? "jogo" : "jogos"} de ${n} na temporada${G.kj?.[p.c] ? " (campeonato e Copa)" : ""}${G.fase === "mercado" ? ", a passada" : ""}`,
    tipo: quaseNaoJoga(G, p) ? "quase" as const : semEspaco(G, p) ? "pouco" as const : null};
}

// ---------- seletores da proposta ----------
// o valor escolhido; o primeiro da lista quando ele não está nela (como o <select> da versão web)
const escolha = (vs: number[], sel: number) => vs.includes(sel) ? sel : vs[0];
/** valor da compra: a partir do valor de mercado (e o que o clube pede, na contraproposta) */
export function opsValor(G: Jogo, p: Jogador, pre?: number) {
  const v = valorDe(G, p), base = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.5, 1.75, 2, 2.5].map(k => r1(v * k));
  const vals = [...new Set(base.concat(pre != null ? [pre] : []))].filter(x => x > 0).sort((a, b) => a - b);
  return {ops: vals.map((x): Opcao<number> => ({v: x, rot: `${reais(x)}${x === pre ? " (pedem)" : x === r1(v) ? " (valor)" : ""}`})), sel: escolha(vals, pre ?? r1(v))};
}
/** salário: a partir do de mercado (o atual e o que ele pede também entram) */
export function opsSal(G: Jogo, p: Jogador, pre?: number) {
  const sm = salMercado(G, p), cur = p.c !== LIVRE ? p.sal || 0 : 0, base = [0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5, 1.75].map(k => r5(sm * k));
  const vals = [...new Set(base.concat(cur ? [cur] : [], pre != null ? [pre] : []))].sort((a, b) => a - b);
  return {ops: vals.map((x): Opcao<number> => ({v: x, rot: `R$ ${salCurto(x)}${x === pre ? " (pede)" : x === cur ? " (atual)" : x === sm ? " (merc.)" : ""}`})), sel: escolha(vals, pre ?? Math.max(sm, cur))};
}
/** duração: até cinco temporadas (na renovação, também "só o salário") */
export function opsAnos(G: Jogo, p: Jogador, renova: boolean) {
  const ab = anoBase(G), ini = renova ? Math.max(p.ct ?? 0, ab - 1) : ab - 1, pad = renova ? 2 : anosContrato(G, p);
  const vals = (renova ? [0] : []).concat([1, 2, 3, 4, 5]).filter(n => ini + n <= ab + 4 && (n || renova));
  return {ops: vals.map((n): Opcao<number> => ({v: n, rot: !n ? "Só o salário" : renova ? `Até ${ini + n} (+${n})` : `Até ${ini + n} (${temporadas(n)})`})), sel: escolha(vals, pad)};
}

// ---------- negociações ----------
/** as negociações à mostra: acordos e contrapropostas primeiro, depois as respondidas agora e as enviadas */
export function negsVisiveis(G: Jogo): Negociacao[] {
  const ordem = (x: Negociacao) => x.st === "acordo" ? 0 : x.st === "contra" ? 1 : x.st === "env" ? 3 : 2;
  return (G.neg || []).filter(x => x.st === "env" || x.st === "contra" || x.st === "acordo" || (x.tk === G.tick && (x.st === "rec" || x.st === "ok"))).sort((a, b) => ordem(a) - ordem(b));
}
/** propostas recebidas com o índice delas: as aceitas primeiro, as de compra antes das de empréstimo */
export function ofertasOrdem(G: Jogo): [Oferta, number][] {
  return (G.ofertas || []).map((o, k): [Oferta, number] => [o, k])
    .sort((a, b) => +(b[0].st === "aceita") - +(a[0].st === "aceita") || +(a[0].t === "emp") - +(b[0].t === "emp") || a[0].id - b[0].id);
}
/** fim do contrato que a proposta deixa */
export const fimContrato = (G: Jogo, p: Jogador, x: Negociacao) => x.t === "renova" ? Math.max(p.ct ?? 0, anoBase(G) - 1) + x.an : anoBase(G) - 1 + x.an;

// ---------- busca ----------
export interface FiltrosBusca { nome: string; set: Setor; fil: FiltroBusca; pot: number; ord: OrdemBusca; lim: number }
/** jogadores de outros clubes e sem clube: pelo nome (em todos os setores) ou pelo setor, com filtro, potencial e ordem */
export function buscaLista(G: Jogo, f: FiltrosBusca) {
  const nome = semAcento(f.nome.trim()), cx = G.cx[G.clube] ?? 0, M = mapaElencos(G);
  let ps = G.P.filter(p => p.c !== G.clube && (p.c === LIVRE || CLUBES[p.c]) && (nome ? semAcento(p.n).includes(nome) : p.s === f.set));
  if (f.fil === "livres") ps = ps.filter(p => p.c === LIVRE);
  if (f.fil === "neg") ps = ps.filter(p => M.get(p.id)?.neg);
  if (f.fil === "caixa") ps = ps.filter(p => p.c === LIVRE || valorDe(G, p) <= cx);
  if (f.pot) ps = ps.filter(p => potDe(G, p) >= f.pot);
  const ida = (p: Jogador) => idadeEm(p, anoBase(G)) ?? 99;
  ps.sort(f.ord === "pot" ? (a, b) => potDe(G, b) - potDe(G, a) || b.ce - a.ce
    : f.ord === "novos" ? (a, b) => ida(a) - ida(b) || potDe(G, b) - potDe(G, a)
    : f.ord === "velhos" ? (a, b) => (ida(b) % 99) - (ida(a) % 99) || b.ce - a.ce
    : (a, b) => b.ce - a.ce);
  const n = ps.length, lim = Math.max(50, f.lim || 50);
  return {ps: ps.slice(0, lim), n, lim, M, nome};
}
export const ORD_TXT: Record<OrdemBusca, string> = {forca: "pelo overall", pot: "pelo potencial", novos: "dos mais novos para os mais velhos", velhos: "dos mais velhos para os mais novos"};

// ---------- ficha ----------
export const HAB_N: Record<string, string> = {Ref: "reflexos", Col: "colocação", Cab: "cabeceio", Pas: "passe", Dri: "drible", Fin: "finalização"};
const emJogo = (G: Jogo) => G.fase === "liga" || G.fase === "playoff" || G.fase === "final";
export interface Temporada { t: number; c: Sigla; j: number; g: number; a: number; n: number | null; atual?: boolean }
/** temporadas no campeonato: as guardadas e a atual (que só entra no histórico no fim da temporada) */
export function temporadasDe(G: Jogo, p: Jogador): Temporada[] {
  const xs: Temporada[] = (p.h || "").split("|").filter(Boolean).map(l => { const [t, c, j, g, a, n] = l.split(","); return {t: 2000 + +t, c, j: +j, g: +g, a: +a, n: +n ? +n / 10 : null}; });
  if (emJogo(G) && (p.j || 0) > 0) xs.unshift({t: G.temp, c: p.c, j: p.j, g: p.g || 0, a: p.as || 0, n: mediaNota(G, p), atual: true});
  return xs;
}
/** desde o começo do jogo: temporadas, jogos, gols e assistências no campeonato (com a temporada em andamento) */
export const carreiraDe = (G: Jogo, p: Jogador): number[] => { const t = p.t || [0, 0, 0, 0]; return emJogo(G) && (p.j || 0) > 0 ? [t[0] + 1, t[1] + p.j, t[2] + (p.g || 0), t[3] + (p.as || 0)] : t; };
export function dadosFicha(G: Jogo, p: Jogador) {
  const i = idadeEm(p, anoBase(G)), o = ovPot(G, p), M = mapaElencos(G), e = M.get(p.id), livre = p.c === LIVRE;
  const papel = livre ? "sem clube" : p.ep ? `emprestado ${pelo(p.ep)}` : e?.chave ? "destaque do elenco" : e?.tit ? "titular" : "reserva";
  return {i, ov: o.ov, lo: o.lo, hi: o.hi, pot: o.pt, cresce: o.cresce, papel, ct: livre ? null : p.ct, sal: livre ? null : p.sal || 0,
    val: livre || p.ep ? null : valorDe(G, p), sm: salMercado(G, p), j: p.j || 0, g: p.g || 0, a: p.as || 0, n: mediaNota(G, p), cr: carreiraDe(G, p)};
}
