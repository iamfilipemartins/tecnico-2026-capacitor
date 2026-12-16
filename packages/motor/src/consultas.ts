// Consultas e formatos que as telas (web e app) usam: a agenda do clube, a competição do próximo jogo, números e nomes
// curtos, notas, potencial, capitão, negociação aberta. Só leem o jogo; nenhuma muda nada.
import {FINAL_COPA, NOMES} from "@dados";
import {ANO0, CLUBES, UNIFORMES} from "./data/base.ts";
import type {Id, Jogador, Jogo, JogoFeito, Negociacao, Setor, Sigla, TipoNeg} from "./tipos.ts";
import {MOT, idadeEm} from "./engine/nucleo.ts";
import {calendario} from "./engine/tabela.ts";
import {divDe, envolvidoPlayoff, naSerieC} from "./engine/temporada.ts";
import {nomeC} from "./texto.ts";
import {COPA, diaCopa, diaRodada} from "./engine/copa.ts";
import {anoBase} from "./engine/mercado.ts";
import {capitaoAuto} from "./engine/partida.ts";
import {reais, virg1} from "./engine/propostas.ts";

// ---------- números e textos ----------
/** "1 jogo", "3 jogos" */
export const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** nome curto para o campinho e listas apertadas: "J. Silva", ou só o sobrenome se for longo */
export const nomeCurto = (n: string) => { const w = n.split(" ").filter(Boolean), u = w[w.length - 1]; return n.length <= 9 || w.length < 2 ? n : u.length <= 7 ? `${w[0][0]}. ${u}` : u; };
/** número com vírgula decimal */
export const virg = (x: number | string) => String(x).replace(".", ",");
/** dinheiro em milhões ("R$ 1,2 mi"); "–" quando não há valor */
export const mi = (x: number) => isFinite(x) ? reais(x) : "–";
/** salário em milhares por mês ("80 mil", "1,2 mi") */
export const salCurto = (x: number) => x >= 1000 ? `${virg1(x / 1000)} mi` : `${x} mil`;
/** para a busca por nome: sem acentos e em minúsculas */
export const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const temporadas = (n: number) => n === 1 ? "1 temporada" : `${n} temporadas`;
/** faixa do selo de força: até 54, 55–64, 65–74, 75–84 e 85 ou mais */
export const nivel = (f: number) => f >= 85 ? "n5" : f >= 75 ? "n4" : f >= 65 ? "n3" : f >= 55 ? "n2" : "n1";
export type Nivel = ReturnType<typeof nivel>;
export const pct = (x: number) => Math.round(x * 100) + "%";
/** três chances em porcentagens inteiras que somam 100: arredonda para baixo e dá os pontos que faltam aos maiores restos */
export const pct100 = (xs: number[]) => {
  const t = xs.reduce((a, b) => a + b, 0) || 1, r = xs.map(x => x / t * 100), b = r.map(Math.floor); let f = 100 - b.reduce((a, c) => a + c, 0);
  r.map((x, i) => [x - b[i], i]).sort((a, c) => c[0] - a[0]).forEach(([, i]) => { if (f > 0) { b[i]++; f--; } });
  return b;
};
export const SETORES: [Setor, string][] = [["G", "Goleiros"], ["D", "Defensores"], ["M", "Meio-campo"], ["A", "Atacantes"]];
export const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const MESES_L = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

// ---------- cores ----------
/** camisa de goleiro: amarela, vermelha ou verde, a que mais se distingue das duas cores do time (distância de cor em Lab) */
export const GOL_CORES = ["#f2c200", "#d32f2f", "#1f9d55"];
export function corLab(h: string): [number, number, number] {
  const n = parseInt((h || "#000000").slice(1), 16), [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const f = (t: number) => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const distCor = (a: string, b: string) => { const p = corLab(a), q = corLab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export const corGoleiro = (s: Sigla) => { const c = CLUBES[s]; return GOL_CORES.map(k => [k, Math.min(distCor(k, c.c1), distCor(k, c.c2))] as const).sort((x, y) => y[1] - x[1])[0][0]; };
/** cor mais escura (f < 1) */
export const escurecer = (h: string, f: number) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");

/** um retângulo do desenho da camisa, no viewBox 0 0 24 24 */
export interface PecaCamisa { x: number; y: number; w: number; h: number; cor: string }
/** desenho da camisa 1 do clube (UNIFORMES da base), já em formas, para a versão web e o app desenharem igual: o
 * fundo, as listras ou faixas (retângulos), a faixa diagonal (um traço) e as cores das mangas e da gola. Tudo é
 * recortado no formato da camisa; as mangas vão por cima (sem cor de mangas, as listras seguem por elas). null: a
 * camisa é lisa */
export function desenhoCamisa(s: Sigla): {fundo?: string; pecas: PecaCamisa[]; faixa?: {d: string; cor: string; larg: number}; mangas?: string; gola: string} | null {
  const u = UNIFORMES[s], c = CLUBES[s];
  if (!u || !c) return null;
  const pecas: PecaCamisa[] = [], arred = (v: number) => Math.round(v * 1000) / 1000, sq = u.s || [];
  if ((u.t === "v" || u.t === "h") && sq.length) {
    // listras do começo ao fim do corpo (v: de x 6,7 a 17,3; h: de y 2,5 a 21,5), um pouco sobrepostas para não abrir fresta
    const [ini, fim] = u.t === "v" ? [6.7, 17.3] : [2.5, 21.5];
    for (let p = ini, i = 0; p < fim; i++) { const [cor, w] = sq[i % sq.length]; pecas.push(u.t === "v" ? {x: arred(p), y: 2, w: arred(w + .02), h: 20, cor} : {x: 1, y: arred(p), w: 22, h: arred(w + .02), cor}); p += w; }
  } else if (u.t === "p") {
    let y = u.y ?? 9.6;
    for (const [cor, a] of sq) { pecas.push({x: 1, y: arred(y), w: 22, h: arred(a + .02), cor}); y += a; }
  }
  return {fundo: u.t === "f" || u.t === "p" ? u.b || c.c1 : undefined, pecas, faixa: u.t === "f" ? {d: "M18.4 2.2 5.6 21.8", cor: u.k || c.c2, larg: 3.3} : undefined,
    mangas: u.m, gola: u.g || c.c2};
}
/** cor no centro do peito da camisa 1, onde fica o número na prancheta (para escolher a cor do número) */
export function corPeito(s: Sigla): string {
  const u = UNIFORMES[s], c = CLUBES[s];
  if (!c) return "#9aa3ad";
  if (!u) return c.c1;
  if (u.t === "f") return u.k || c.c2;
  const sq = u.s || [], alvo = u.t === "v" ? 12 : 13.6;
  if (u.t === "p") { let y = u.y ?? 9.6; for (const [cor, a] of sq) { if (alvo >= y && alvo < y + a) return cor; y += a; } return u.b || c.c1; }
  if (!sq.length) return c.c1;
  for (let p = u.t === "v" ? 6.7 : 2.5, i = 0; ; i++) { const [cor, w] = sq[i % sq.length]; if (alvo < p + w) return cor; p += w; }
}

// ---------- jogadores ----------
/** "4-4-2" (com o número de goleiros quando não é um) */
export function formacaoDe(G: Jogo, ids: Id[]) {
  const c: Record<Setor, number> = {G: 0, D: 0, M: 0, A: 0};
  ids.forEach(id => c[G.P[id].s]++);
  return `${c.D}-${c.M}-${c.A}` + (c.G !== 1 ? ` (${c.G} goleiro${c.G === 1 ? "" : "s"})` : "");
}
/** média das notas na temporada (null sem jogos) */
export const mediaNota = (G: Jogo, p: {id: Id}) => { const x = G.nt?.[p.id]; return x && x[1] ? x[0] / x[1] : null; };
/** faixa de cor da nota: 1 (8 ou mais) a 6 (abaixo de 5) */
export const faixaNota = (n: number) => n >= 8 ? 1 : n >= 7 ? 2 : n >= 6.5 ? 3 : n >= 6 ? 4 : n >= 5 ? 5 : 6;
/** ainda na idade de crescer */
export const cresceAinda = (G: Jogo, p: Jogador) => { const i = idadeEm(p, anoBase(G)); return i != null && i <= MOT.cresceAte; };
/** potencial: o maior overall da carreira. Até os 23 anos, o teto que pode alcançar crescendo; depois, o maior que já teve */
export const potCarreira = (G: Jogo, p: Jogador) => Math.max(Math.round(p.ce), Math.round(p.mx ?? p.ce), cresceAinda(G, p) ? p.pot : 0);
/** o capitão do jogo: o escolhido, se está escalado; senão o automático */
export const capEsc = (G: Jogo): Id | null => { const xi = G.esc.filter(id => G.P[id]); return G.cap != null && xi.includes(G.cap) ? G.cap : xi.length ? capitaoAuto(G, xi) : null; };
/** a negociação em andamento (ou recém-terminada) de um tipo com o jogador */
export const negDe = (G: Jogo, id: Id, t: TipoNeg): Negociacao | undefined =>
  (G.neg || []).find(x => x.id === id && x.t === t && (x.st === "env" || x.st === "contra" || x.st === "acordo" || x.fim));
/** o jogo do seu clube na última rodada */
export const meuJogo = (G: Jogo): JogoFeito | undefined => G.ult ? G.ult.A.concat(G.ult.B).find(j => j.h === G.clube || j.a === G.clube) : undefined;

// ---------- calendário: campeonato nos fins de semana, Copa no meio da semana ----------
export interface ResultadoAgenda { gp: number; gc: number; r: "V" | "E" | "D"; pen?: string | null }
export interface JogoAgenda {
  dt: Date; tipo: "liga" | "copa"; rot: string; h: Sigla; a: Sigla;
  /** rodada do campeonato (só na liga) */
  r?: number;
  res?: ResultadoAgenda | null;
  passado?: boolean;
  /** fase da Copa que o clube ainda pode jogar ("se avançar"), sem adversário */
  futuro?: boolean;
  /** campo neutro (final da Copa) */
  neutro?: boolean;
  /** semana com Copa e campeonato */
  dupla?: boolean;
}
/** a temporada das telas (tabela, carreira, calendário): a do jogo; na pré-temporada do começo da carreira (sem temporada
 * jogada), já a que vai começar, com a tabela, a Copa e o calendário dela */
export const temporadaTela = (G: Jogo): number => G.fase === "mercado" && !G.hist.length ? G.temp + 1 : G.temp;
/** os jogos do seu clube na temporada, em ordem de data; semana com Copa e campeonato fica marcada */
export function agendaClube(G: Jogo): JogoAgenda[] {
  const s = G.clube, d = divDe(G, s), cal = calendario(G)[d], ano = temporadaTela(G), xs: JogoAgenda[] = [], C = G.copa;
  cal.forEach((jogos, r) => {
    const par = jogos.find(([h, a]) => h === s || a === s); if (!par) return;
    const c = r < G.rod ? G.camp[r] : null;
    xs.push({dt: diaRodada(ano, r, par[0], par[1]), tipo: "liga", rot: `Série ${d} · ${r + 1}ª rodada`, h: par[0], a: par[1], r, res: c?.r ? {gp: c.gp!, gc: c.gc!, r: c.r} : null, passado: r < G.rod});
  });
  if (C) COPA.slots.forEach((sls, k) => sls.forEach((sl, perna) => {
    const neutro = sls.length === 1, dt = diaCopa(ano, sl), rot = `${NOMES.copa} · ${COPA.nomes[k]}${neutro ? "" : perna ? " · volta" : " · ida"}`;
    const feito = C.res.find(x => x.fase === k)?.jogos.find(j => j.h === s || j.a === s), atual = k === C.fase ? C.jogos.findIndex(j => j.includes(s)) : -1;
    // resultado do ponto de vista do seu time; com pênaltis, o r diz quem passou
    const res = (gh: number, ga: number, casa: boolean, pen: string | null, passou?: boolean): ResultadoAgenda => {
      const gp = casa ? gh : ga, gc = casa ? ga : gh;
      return {gp, gc, r: pen ? (passou ? "V" : "D") : gp > gc ? "V" : gp < gc ? "D" : "E", pen};
    };
    let e: JogoAgenda | null = null;
    if (feito && (feito.legs || !perna)) {
      const passou = feito.gh > feito.ga || (feito.gh === feito.ga && feito.pen?.v === "h") ? feito.h === s : feito.a === s;
      const penTxt = feito.pen ? (feito.h === s ? `${feito.pen.h}-${feito.pen.a}` : `${feito.pen.a}-${feito.pen.h}`) : null;
      if (!feito.legs) e = {dt, tipo: "copa", rot, h: feito.h, a: feito.a, neutro, res: res(feito.gh, feito.ga, feito.h === s, penTxt, passou)};
      else {
        const [h, a] = perna ? [feito.a, feito.h] : [feito.h, feito.a], l = feito.legs[perna];
        e = {dt, tipo: "copa", rot, h, a, res: res(perna ? l[1] : l[0], perna ? l[0] : l[1], h === s, perna ? penTxt : null, passou)};
      }
    } else if (atual >= 0) {
      const [h0, a0] = C.jogos[atual], [h, a] = perna && !neutro ? [a0, h0] : [h0, a0];
      if (!neutro && perna === 0 && C.perna === 1 && C.ida) e = {dt, tipo: "copa", rot, h, a, res: res(C.ida[atual][0], C.ida[atual][1], h === s, null)};
      else e = {dt, tipo: "copa", rot, h, a, neutro};
    } else if (k > C.fase && (C.fase === 0 ? C.diretos.includes(s) || C.jogos.some(j => j.includes(s)) : C.vivos.includes(s))) e = {dt, tipo: "copa", rot: rot + " (se avançar)", h: "", a: "", futuro: true, neutro};
    if (!e) return;
    xs.push(e);
    const mesma = xs.filter(x => x.tipo === "liga" && (x.r === sl - 1 || x.r === sl));
    for (const x of mesma) x.dupla = true;
    if (mesma.length) e.dupla = true;
  }));
  return xs.sort((a, b) => +a.dt - +b.dt);
}
/** estádio da final da Copa (campo neutro) */
export const estadioFinal = () => FINAL_COPA[0];
/** competição do próximo jogo do seu time: "C" (Copa), "B" (playoff da Série B) ou a divisão */
export function compProx(G: Jogo): "A" | "B" | "C" {
  const d = divDe(G, G.clube) as "A" | "B";
  if (G.fase === "playoff") return envolvidoPlayoff(G) ? "B" : d;
  if (G.fase !== "liga" && G.fase !== "final") return d;
  const x = agendaClube(G).find(x => !x.res && !x.futuro && !x.passado);
  return x?.tipo === "copa" ? "C" : d;
}
// quem está na Série C (fora das competições) na temporada, embaixo da tabela da Série B; "" sem clubes na Série C. Na
// pré-temporada, já os que caíram (a temporada que vai começar)
export function textoSerieC(G: Jogo): string {
  const C = naSerieC(G); if (!C.length) return "";
  const ano = G.fase === "mercado" ? G.temp + 1 : G.temp;
  return `Na Série C em ${ano}, fora das competições (voltam para a B em ${ano + 1}): ${C.map(nomeC).join(", ")}.`;
}
// na escolha do clube: quem começa na Série C (não dá para escolher); "" sem clubes na Série C
export function textoSerieCInicio(): string {
  const C = Object.values(CLUBES).filter(c => c.d === "C"); if (!C.length) return "";
  return `Na Série C em ${ANO0}, fora das competições (voltam para a B em ${ANO0 + 1}): ${C.map(c => c.n).join(", ")}.`;
}
