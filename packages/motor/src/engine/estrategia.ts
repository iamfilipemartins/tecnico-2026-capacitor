// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import type {Escalacao, Estrategia, Id, Indices, Jogo, Lado, Partida, PorId, Setor, SetorLinha} from "../tipos.ts";
import {MOT, fe, indices, lambdas, mandoDe, tetoGols} from "./nucleo.ts";
import {idxLado} from "./goleiro.ts";
import {fGasto} from "./financas.ts";

// ---------- estratégias ----------
/** um time como a prévia do jogo (tela) o monta: só a escalação e, depois, a estratégia e o fôlego previsto */
export interface TimePrevia {
  on: Id[];
  est?: Estrategia;
  en?: PorId<number>;
  gol?: undefined;
  fora?: undefined;
}
/** um time nas contas de estratégia e de força: o de uma partida em andamento ou o da prévia */
export type TimeEmCampo = Escalacao | TimePrevia;
/** uma estratégia: nome, quanto multiplica os gols feitos (gf) e sofridos (gc) e o fôlego gasto */
export interface InfoEst {
  n: string;
  gf: number;
  gc: number;
  gasto: number;
}
// Cada uma multiplica os gols que o time faz e os que ele sofre:
// ataque total = mais gols a favor e contra; retranca = menos gols dos dois lados (segura um resultado, ou ajuda o mais
// fraco a buscar o empate); posse de bola = jogo mais lento, que favorece quem tem o meio-campo melhor e castiga quem
// tem o pior; equilibrado = sem ajuste.
// gasto: quanto mais rápido o time perde fôlego; GASTO_POS: o meio-campo corre mais, a defesa menos
export const GASTO_POS: Record<SetorLinha, number> = {D: 0.9, M: 1.12, A: 1};
export const EST: Record<Estrategia, InfoEst> = {equilibrado: {n: "Equilibrado", gf: 1, gc: 1, gasto: 1},
  ataque: {n: "Ataque total", gf: 1.3, gc: 1.2, gasto: 1.2},
  retranca: {n: "Retranca", gf: 0.65, gc: 0.76, gasto: 0.85},
  posse: {n: "Posse de bola", gf: 0.92, gc: 0.92, gasto: 0.8}};
// (L.est!: sem estratégia, EST[undefined] é falso e vale "equilibrado")
export const estDe = (L: {est?: Estrategia}): Estrategia => EST[L.est!] ? L.est! : "equilibrado";
// força média do meio-campo em campo (decide quem fica com a bola na posse de bola)
// (as contas destas funções rodam a cada minuto de cada jogo: somam num laço, na mesma ordem de antes, sem montar listas;
// "id !== L.gol && G.P[id].s === s" é papel(G, L, id) === s, para s diferente de "G", sem a chamada)
export function meioDe(G: Jogo, L: TimeEmCampo): number { let t = 0, n = 0; for (const id of L.on) if (id !== L.gol && G.P[id].s === "M") { t += fe(G.P[id]); n++; } return n ? t / n : 50; }
// quantos meio-campistas em campo
export function nMeias(G: Jogo, L: TimeEmCampo): number { let n = 0; for (const id of L.on) if (id !== L.gol && G.P[id].s === "M") n++; return n; }
// gf multiplica os gols que o time faz, gc os que ele sofre; na posse de bola, o meio-campo melhor ou pior que o do
// adversário (até 8 pontos de diferença) muda os dois
// fôlego médio de um setor em campo (sem o goleiro; 100 enquanto ninguém cansou)
export function folegoSetor(G: Jogo, L: TimeEmCampo, s: Setor): number | null {
  let t = 0, n = 0;
  for (const id of L.on) if (id !== L.gol && G.P[id].s === s) { t += L.en?.[id] ?? 100; n++; }
  return n ? t / n : null;
}
// duelo de fôlego entre um setor de um time e um setor do outro (sem atacantes em campo, conta o meio-campo): -0,4 a 0,4
export function duelo(G: Jogo, L: TimeEmCampo, sa: Setor, Lo: TimeEmCampo, so: Setor): number {
  const a = folegoSetor(G, L, sa) ?? folegoSetor(G, L, "M"), b = folegoSetor(G, Lo, so) ?? folegoSetor(G, Lo, "M");
  return a == null || b == null ? 0 : Math.max(-0.4, Math.min(0.4, (a - b) / 100));
}
// peso do duelo: a vantagem de fôlego conta bastante; a desvantagem, só um pouco (o cansaço já pesa por conta própria)
export const pesoDuelo = (d: number): number => d * (d > 0 ? MOT.duelo : MOT.dueloContra);
// força do momento de um lado (média de ataque e defesa, com cansaço e expulsões)
const forcaDe = (i: Indices): number => (i.att + i.def) / 2;
export const forcaLado = (G: Jogo, L: TimeEmCampo): number => forcaDe(L.fora ? idxLado(G, L) : indices(G, L.on));  // na prévia, só a escalação
// fL e fLo: forcaLado de L e de Lo, quando quem chama já tem os índices dos dois (na partida, a cada minuto); senão, calcula
export function fatoresEst(G: Jogo, L: TimeEmCampo, Lo: TimeEmCampo, fL?: number, fLo?: number): {gf: number; gc: number; gasto?: number} {
  const k = estDe(L), e = EST[k];
  if (k === "ataque") {
    // vai para cima: sempre marca mais. Contra um time mais forte a defesa fica mais exposta (com 10 pontos ou mais de
    // diferença, 1,5x gols sofridos). O fôlego pesa: atacantes descansados contra defensores cansados marcam ainda mais
    // (até 40% a mais); atacantes cansados contra defensores inteiros, um pouco menos. Com jogador a mais, sobra alguém
    // na cobertura e o contra-ataque adversário assusta menos
    const x = Math.max(0, Math.min(1, ((fLo ?? forcaLado(G, Lo)) - (fL ?? forcaLado(G, L))) / 10)), mais = Math.max(0, L.on.length - Lo.on.length);
    return {gf: e.gf * (1 + pesoDuelo(duelo(G, L, "A", Lo, "D"))), gc: Math.max(1, e.gc + 0.3 * x - 0.1 * mais), gasto: e.gasto};
  }
  if (k === "retranca") {
    // fechado: defensores com mais fôlego que os atacantes adversários seguram um pouco mais (até 20% menos gols);
    // atacantes descansados furam a retranca. Com jogador a menos, a retranca protege menos (8% a mais por jogador)
    const d = duelo(G, L, "D", Lo, "A"), menos = Math.max(0, Lo.on.length - L.on.length);
    // e, com um a menos e todo mundo atrás, sobra menos gente para o contra-ataque
    return {gf: e.gf * (1 - 0.15 * menos), gc: (e.gc + 0.08 * menos) * (1 - (d > 0 ? 0.5 * d : MOT.dueloContra * d)), gasto: e.gasto};
  }
  if (k !== "posse") return e;
  // fica com a bola quem tem o meio-campo melhor, mais meias em campo (0.2 por meia a mais) e o jogador a mais (0,6)
  const d = Math.max(-1, Math.min(1, (meioDe(G, L) - meioDe(G, Lo)) / 8 + 0.2 * (nMeias(G, L) - nMeias(G, Lo)) + 0.6 * (L.on.length - Lo.on.length)));
  return {gf: e.gf + 0.08 * d, gc: e.gc - 0.16 * d};
}
// multiplicadores das médias de gols do mandante e do visitante (aplicados depois do teto de gols, para valer igual
// para times fortes e fracos)
export function tetoJogo(lh: number, la: number): [number, number] { const t = lh + la, lim = t <= MOT.tc ? t : MOT.tc + (t - MOT.tc) / (1 + (t - MOT.tc) / MOT.ts); return t > 0 ? [lh * lim / t, la * lim / t] : [lh, la]; }
// a estratégia entra depois do teto de cada time: assim o ataque total também rende para o favorito, que já está perto do teto
// (antes o teto engolia o ganho no ataque e sobrava só o risco atrás); o teto do jogo e o freio dos placares altos continuam
export function mediasGols(ih: Indices, ia: Indices, mult: [number, number], neutro: boolean, mando = 1): [number, number] { const [lh, la] = lambdas(ih, ia, neutro, mando); return tetoJogo(tetoGols(lh) * mult[0], tetoGols(la) * mult[1]); }
// ih e ia: idxLado de Lh e de La, já calculados por quem chama (só para times de uma partida em andamento: na prévia a força é outra conta)
export function multEst(G: Jogo, Lh: TimeEmCampo, La: TimeEmCampo, ih?: Indices, ia?: Indices): [number, number] {
  const fh = ih && forcaDe(ih), fa = ia && forcaDe(ia), h = fatoresEst(G, Lh, La, fh, fa), a = fatoresEst(G, La, Lh, fa, fh);
  return [h.gf * a.gc, a.gf * h.gc];
}
// estratégia inicial da IA: o mais fraco se fecha (mais ainda fora de casa), o bem mais forte em casa vai para cima e
// quem tem o meio-campo bem melhor toca a bola
export function estInicialIA(G: Jogo, L: TimeEmCampo, Lo: TimeEmCampo, casa: boolean): Estrategia {
  const i = indices(G, L.on), o = indices(G, Lo.on), d = (i.att + i.def) / 2 - (o.att + o.def) / 2;
  if (d < (casa ? -12 : -8)) return "retranca";
  if (casa && d > 10) return "ataque";
  if (meioDe(G, L) - meioDe(G, Lo) > 5) return "posse";
  return "equilibrado";
}
// a IA reavalia a estratégia sempre que o jogo muda: gol, expulsão, troca (de qualquer lado), mudança de estratégia do
// adversário, e também aos 60', 75' e 85'. Escolhe a que dá mais pontos esperados no tempo que falta, pelo placar, pela força
// do momento (cansaço e jogadores a mais ou a menos) e pelo fôlego que cada estratégia ainda vai gastar; só muda se o ganho
// for claro (mais de 0.04 ponto), para não ficar trocando à toa
// chances de 0 a 8 gols com média l (distribuição de Poisson), escritas em o; PA e PB são reaproveitadas a cada conta
const PA: number[] = [], PB: number[] = [];
function poisson9(l: number, o: number[]): number[] { let t = Math.exp(-l); for (let k = 0; k < 9; k++) { o[k] = t; t = t * l / (k + 1); } return o; }
export function pontosRestantes(a: number, b: number, d: number): number {  // a, b: gols esperados de cada lado no tempo que falta; d: saldo atual
  const pa = poisson9(a, PA), pb = poisson9(b, PB); let v = 0;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = d + i - j; v += pa[i] * pb[j] * (x > 0 ? 3 : x === 0 ? 1 : 0); }
  return v;
}
// fôlego médio que um lado ainda terá nos R minutos que faltam, jogando com a estratégia "est"
// (G.P[id].s as SetorLinha: quem não tem papel de goleiro é jogador de linha)
function projetar(G: Jogo, P: Partida, L: Escalacao, est: Estrategia, R: number): Escalacao {
  const en: PorId<number> = {}, fg = fGasto(G, L === P.L.h ? P.h : P.a);
  for (const id of L.on) if (id !== L.gol && G.P[id].s !== "G") en[id] = Math.max(0, (L.en?.[id] ?? 100) - MOT.gasto * EST[est].gasto * GASTO_POS[G.P[id].s as SetorLinha] * fg * R / 2);
  return {...L, est, en};
}
/** o adversário projetado (com a estratégia que ele usa agora) e a força dele: é o mesmo para todas as opções avaliadas */
interface Rival { L: Escalacao; i: Indices }
function rival(G: Jogo, P: Partida, l: Lado, R: number): Rival { const Lo = P.L[l === "h" ? "a" : "h"], L = projetar(G, P, Lo, estDe(Lo), R); return {L, i: idxLado(G, L)}; }
function valorCom(G: Jogo, P: Partida, l: Lado, k: Estrategia, R: number, rv: Rival): number {
  const Lk = projetar(G, P, P.L[l], k, R), ik = idxLado(G, Lk), casa = l === "h";
  const ih = casa ? ik : rv.i, ia = casa ? rv.i : ik;
  const [lh, la] = mediasGols(ih, ia, multEst(G, casa ? Lk : rv.L, casa ? rv.L : Lk, ih, ia), P.neutro, mandoDe(P.h));
  return pontosRestantes((casa ? lh : la) * R / 90, (casa ? la : lh) * R / 90, casa ? P.gh - P.ga : P.ga - P.gh);
}
export function valorEst(G: Jogo, P: Partida, l: Lado, k: Estrategia, m: number): number { const R = Math.max(1, 90 - m); return valorCom(G, P, l, k, R, rival(G, P, l, R)); }
// o que faz sentido considerar em cada situação (como faria um técnico): ir para o tudo ou nada só atrás no placar no 2º tempo,
// com um a mais ou sendo bem mais forte; se fechar só na frente do placar no fim, com um a menos ou sendo bem mais fraco
export function opcoesIA(G: Jogo, P: Partida, l: Lado, m: number): Set<Estrategia> {
  const L = P.L[l], Lo = P.L[l === "h" ? "a" : "h"], d = l === "h" ? P.gh - P.ga : P.ga - P.gh;
  const s = forcaLado(G, L) - forcaLado(G, Lo), mais = L.on.length - Lo.on.length, ops = new Set<Estrategia>([L.est0!, "equilibrado", "posse"]);  // est0: ajustarIA a define antes
  if ((d < 0 && (m >= 55 || (d <= -2 && m >= 45))) || (d === 0 && m >= 70) || mais > 0 || s > 6) ops.add("ataque");
  if ((d > 0 && m >= 70) || (d === 0 && m >= 75) || mais < 0 || s < -8) ops.add("retranca");
  return ops;
}
// mudanças de estratégia da IA: não entram na súmula, só no narrador do jogo ao vivo
export const anotarEst = (P: Partida, l: Lado, m: number, k: Estrategia): number => (P.me ||= []).push([m, l, k, P.ev.length]);
export function ajustarIA(G: Jogo, P: Partida, l: Lado, m: number): void {
  const L = P.L[l], o = l === "h" ? "a" : "h", Lo = P.L[o];
  const sinal = `${P.gh}-${P.ga}|${L.on.length}-${Lo.on.length}|${L.sub}-${Lo.sub}|${estDe(Lo)}`;
  if (sinal === L.sinal && m !== 60 && m !== 75 && m !== 85) return;
  L.sinal = sinal;
  L.est0 ??= estDe(L);
  if (m <= 1 || m >= 89) return;
  const atual = estDe(L), d = l === "h" ? P.gh - P.ga : P.ga - P.gh;
  // necessário pelo placar: perdendo por 1 ou 2 nos últimos 10 minutos, vai para cima de qualquer jeito
  if (d < 0 && d >= -2 && m >= 80) { if (atual !== "ataque") anotarEst(P, l, m, "ataque"); L.est = "ataque"; return; }
  const R = Math.max(1, 90 - m), rv = rival(G, P, l, R);
  let melhor = atual, vMelhor = valorCom(G, P, l, atual, R, rv);
  for (const k of opcoesIA(G, P, l, m)) if (k !== atual) { const v = valorCom(G, P, l, k, R, rv); if (v > vMelhor + 0.04) { melhor = k; vMelhor = v; } }
  if (melhor !== atual) anotarEst(P, l, m, melhor);
  L.est = melhor;  // aparece no placar, embaixo do nome do time
}
