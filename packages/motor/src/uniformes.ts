// Cores e uniformes: distância de cor (Lab), a camisa de goleiro e a camisa com que cada time entra em campo numa partida.
// O replay do gol, o placar, as escalações e o narrador usam todos a mesma escolha (uniformesDoJogo).
import {CLUBES, UNIFORMES} from "./data/base.ts";
import {nomeC} from "./texto.ts";
import type {Sigla} from "./tipos.ts";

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

/** abaixo disso (em Lab), duas cores se confundem em campo */
export const LIM_COR = 40;

/** as cores do corpo da camisa 1 (a "barriga", sem as mangas), cada uma com a parte do corpo que ocupa (somam 1), da
 *  maior para a menor: lisa, a cor 1; faixas no peito ("p") ou faixa diagonal ("f"), o fundo e a faixa; listras ("v",
 *  "h"), cada cor pela largura das listras */
export function coresCorpo(s: Sigla): [cor: string, peso: number][] {
  const c = CLUBES[s], u = UNIFORMES[s];
  if (!c) return [["#9aa3ad", 1]];
  if (!u) return [[c.c1, 1]];
  const soma = new Map<string, number>(), add = (cor: string, w: number) => { const k = cor.toUpperCase(); soma.set(k, (soma.get(k) ?? 0) + w); };
  const sq = u.s || [];
  if (u.t === "f") { add(u.b || c.c1, .75); add(u.k || c.c2, .25); }
  else if (u.t === "p") {
    const alt = Math.min(.9, sq.reduce((t, [, a]) => t + a, 0) / 19);
    add(u.b || c.c1, 1 - alt); const tot = sq.reduce((t, [, a]) => t + a, 0) || 1;
    for (const [cor, a] of sq) add(cor, alt * a / tot);
  } else if (sq.length) { const tot = sq.reduce((t, [, w]) => t + w, 0); for (const [cor, w] of sq) add(cor, w / tot); }
  else add(u.b || c.c1, 1);
  return [...soma].sort((x, y) => y[1] - x[1]);
}

/** a camisa de um time na partida. um: está com a camisa 1 (com o desenho dela, desenhoCamisa); senão, a camisa 2,
 *  lisa. corpo e mangas: as cores da camisa lisa (na camisa 1, a cor 1 e a cor 2 do clube); principal: a cor que mais
 *  aparece no corpo (para medir contraste: goleiro, gramado); cor: a cor do time na tela (faixa do placar, narrador) */
export interface Kit {s: Sigla; um: boolean; corpo: string; mangas: string; principal: string; cor: string}

const kitUm = (s: Sigla): Kit => { const c = CLUBES[s] || {c1: "#9aa3ad", c2: "#6b737c"}; return {s, um: true, corpo: c.c1, mangas: c.c2, principal: coresCorpo(s)[0][0], cor: c.c1}; };
// as cores do corpo que contam para confundir (ocupam boa parte da camisa)
const fortes = (s: Sigla) => coresCorpo(s).filter(([, w]) => w >= .35).map(([k]) => k);
const confunde = (h: Sigla, a: Sigla) => {
  const ph = coresCorpo(h)[0][0], pa = coresCorpo(a)[0][0];
  return fortes(h).some(k => distCor(k, pa) < LIM_COR) || fortes(a).some(k => distCor(k, ph) < LIM_COR);
};
// terceiras camisas, quando nem a cor 2, nem o branco, nem o escuro se distinguem da camisa da casa
const RESERVAS = ["#c9a227", "#2f6fb5", "#8c939b", "#6a3d9a"];
const memo = new Map<string, {h: Kit; a: Kit}>();

/** as camisas da partida: o mandante sempre com a camisa 1; o visitante também, a não ser que o corpo das duas
 *  camisas se confunda (rubro-negro contra rubro-negro, alvinegro contra alvinegro, azul contra azul). Aí ele joga com
 *  a camisa 2, lisa: a cor 2 dele no corpo ou, se ela também lembra a camisa da casa, a mais distante entre ela, o
 *  branco e o escuro; as mangas na cor 1 */
export function uniformesDoJogo(h: Sigla, a: Sigla): {h: Kit; a: Kit} {
  const chave = h + "|" + a, x = memo.get(chave); if (x) return x;
  const casa = kitUm(h);
  let fora = kitUm(a);
  if (CLUBES[h] && CLUBES[a] && h !== a && confunde(h, a)) {
    const ca = CLUBES[a], corpoH = coresCorpo(h).filter(([, w]) => w >= .25).map(([k]) => k);
    const longe = (k: string) => Math.min(...corpoH.map(c => distCor(k, c)));
    // a ordem de preferência: a cor 1 do clube, quando a camisa 1 não é dela (corpo branco com faixas na cor 1); a cor 2;
    // branco; escuro; a cor 1 lisa (rubro-negro listrado contra alvinegro: vermelho); e, se nenhuma se afasta da camisa da
    // casa (alvinegro contra alvinegro), cores de terceira camisa
    const pa = coresCorpo(a)[0][0], c1Livre = distCor(ca.c1, pa) >= LIM_COR;
    const ordem = [...(c1Livre ? [ca.c1] : []), ca.c2, "#f4f4f1", "#23272c", ...(c1Livre ? [] : [ca.c1]), ...RESERVAS];
    const corpo = ordem.find(k => longe(k) >= LIM_COR) ?? ordem.slice().sort((p, q) => longe(q) - longe(p))[0];
    const mangas = corpo === ca.c1 ? ca.c2 : ca.c1;
    fora = {s: a, um: false, corpo, mangas: distCor(mangas, corpo) < 15 ? (distCor(corpo, "#f4f4f1") < LIM_COR ? "#23272c" : "#f4f4f1") : mangas, principal: corpo, cor: corpo};
  }
  const r = {h: casa, a: fora};
  memo.set(chave, r);
  return r;
}
/** a cor do time s na partida h × a (faixa do placar, narrador) */
export const corNoJogo = (h: Sigla, a: Sigla, s: Sigla) => { const u = uniformesDoJogo(h, a); return (s === a && s !== h ? u.a : u.h).cor; };
/** a cor de um card do narrador (c1: a cor 1 do time do lance; kick: o nome dele) na partida h × a: o visitante que
 *  trocou para a camisa 2 aparece na cor dela, como no placar e no replay */
export function corNarrada(c1: string, kick: string, h?: Sigla, a?: Sigla): string {
  if (!c1 || !h || !a) return c1;
  const u = uniformesDoJogo(h, a), ca = CLUBES[a];
  return !u.a.um && ca && c1 === ca.c1 && (c1 !== CLUBES[h]?.c1 || kick === nomeC(a)) ? u.a.cor : c1;
}
