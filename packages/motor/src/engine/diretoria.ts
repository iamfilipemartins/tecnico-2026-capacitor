// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {escalarAuto, rng} from "./nucleo.ts";
import {calendario, classificacao} from "./tabela.ts";
import {caemParaC, divDe, forcaTime} from "./temporada.ts";
import {clamp} from "./entressafra.ts";
import {novoBalanco} from "./mercado.ts";
import {novaBase} from "./categoria-base.ts";
import {novasOfertasPat, patBase} from "./patrocinio.ts";
import {doC} from "./pretemporada.ts";
import {COPA} from "./copa.ts";
import type {Demissao, Diretoria, Div, Jogo, PorClube, Sigla} from "../tipos.ts";

/** meta no campeonato: [até qual posição no ranking de força, posição a alcançar (0: subir), texto] */
export type MetaLiga = [ate: number, pos: number, txt: string];

// ---------- diretoria: metas da temporada, confiança, demissão e convites ----------
// meta no campeonato pela força do time entre os da divisão (os 11 melhores): na A, os 2 mais fortes brigam pelo título
// (entre os 3 primeiros), até o 6º pela vaga continental (entre os 6), até o 12º pela primeira metade, até o 17º para não cair e
// os 3 mais fracos, para não terminar entre os 2 últimos; na B, os 4 mais fortes têm de subir, até o 10º ficar entre os 10,
// até o 17º não cair e os 3 mais fracos, não terminar entre os 2 últimos
export const META_LIGA: Record<Div, MetaLiga[]> = {A: [[2, 3, "brigar pelo título: terminar entre os 3 primeiros"], [6, 6, "terminar entre os 6 primeiros"], [12, 12, "terminar entre os 12 primeiros"], [17, 16, "não cair"], [20, 18, "não terminar entre os 2 últimos"]],
  B: [[4, 0, "subir para a Série A"], [10, 10, "terminar entre os 10 primeiros"], [17, 16, "não cair para a Série C"], [20, 18, "não terminar entre os 2 últimos"]]};
// Copa: os mais fortes da A têm de chegar às quartas; os outros da A e os 4 mais fortes da B, às oitavas; os demais, sem meta
export const rankForca = (G: Jogo, s: Sigla): number => { const d = divDe(G, s); return G.div[d].map((x): [Sigla, number] => [x, forcaTime(G, x)]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === s) + 1; };
export const posAtual = (G: Jogo, s: Sigla): number => classificacao(G, divDe(G, s)).findIndex(x => x.s === s) + 1;
export function metasDiretoria(G: Jogo, s: Sigla, meio?: boolean): Pick<Diretoria, "liga" | "copa" | "fin"> {
  const d = divDe(G, s), r = rankForca(G, s), [, pos, txt] = META_LIGA[d].find(([ate]) => r <= ate)!;  // a última faixa vai até o 20º
  let liga = {pos, txt};
  // técnico novo no meio da temporada: a meta não pode ser melhor que a posição de hoje (mas cair nunca é aceito)
  if (meio && pos && G.rod >= 6) { const p = posAtual(G, s); if (p > pos) liga = p <= 12 && d === "A" ? {pos: 12, txt: META_LIGA.A[2][2]} : {pos: Math.max(16, pos), txt: pos >= 18 ? META_LIGA[d][META_LIGA[d].length - 1][2] : META_LIGA[d][META_LIGA[d].length - 2][2]}; }
  const copa = d === "A" ? (r <= 6 ? 3 : 2) : r <= 4 ? 2 : null;
  return {liga, copa: copa == null ? null : {fase: copa, txt: `chegar ${copa === 3 ? "às quartas de final" : "às oitavas de final"}`}, fin: {txt: "terminar a temporada com o caixa positivo"}};
}
export function novaDiretoria(G: Jogo, novo?: boolean): Diretoria {
  const ant = G.dir?.conf ?? 60, conf = novo ? 60 : Math.round(clamp(55 + (ant - 50) * 0.5, 40, 80));
  return {temp: G.temp, ...metasDiretoria(G, G.clube, novo && G.fase === "liga" && G.rod > 0), conf, desde: G.fase === "liga" ? G.rod : 0, ult: 0, alerta: 0};
}
export const confTxt = (c: number): string => c >= 70 ? "firme" : c >= 40 ? "estável" : c >= 20 ? "em risco" : "demissão iminente";
// depois de cada rodada do campeonato: o resultado contra o esperado (pela força dos dois times e o mando), a posição
// contra a meta (depois de 10 rodadas no cargo) e o caixa negativo
export function diretoriaRodada(G: Jogo): void {
  const D = G.dir, c = G.camp[G.camp.length - 1]; if (!D || !c?.r) return;
  // pontos esperados pela diferença de força (calibrados nas simulações: em casa, 1,8 entre iguais; fora, 0,9)
  const e = clamp((forcaTime(G, G.clube) - forcaTime(G, c.adv)) / 8, -1, 1), pts = c.r === "V" ? 3 : c.r === "E" ? 1 : 0;
  const esp = c.casa ? 1.8 + e * (e > 0 ? 0.65 : 0.95) : 0.9 + e * (e > 0 ? 1 : 0.5);
  let dl = pts - esp;
  const pos = posAtual(G, G.clube), alvo = D.liga.pos || 4;
  if (G.rod - D.desde >= 10) dl += pos <= alvo ? 0.3 : -0.1 * Math.min(8, pos - alvo);
  if ((G.cx[G.clube] ?? 0) < 0) dl -= 0.25;
  D.ult = Math.round(dl * 10) / 10; D.conf = Math.round(clamp(D.conf + dl, 0, 100) * 10) / 10;
  if (D.conf < 30 && !D.alerta) { D.alerta = 1; G.aviso = [G.aviso, `A diretoria está insatisfeita: a confiança caiu para ${Math.round(D.conf)}. Abaixo de 12, a partir da rodada 12, você é demitido.`].filter(Boolean).join(" "); }
  if (D.conf >= 40) D.alerta = 0;
  if (G.rod >= 12 && D.conf < 12) demitir(G, "meio");
}
// Copa: cair antes da meta pesa; chegar à meta, avançar além dela e o título animam
export function diretoriaCopa(G: Jogo, fase: number, venceu: boolean): void {
  const D = G.dir; if (!D) return;
  const alvo = D.copa?.fase;
  let dl = 0;
  if (alvo == null) dl = venceu ? 2 : 0;
  else if (!venceu) dl = fase < alvo ? -10 : 0;
  else dl = fase + 1 === alvo ? 6 : fase + 1 > alvo ? 3 : 1;
  if (venceu && fase === COPA.slots.length - 1) dl += 12;
  D.conf = Math.round(clamp(D.conf + dl, 0, 100) * 10) / 10;
  if (G.rod >= 12 && D.conf < 12) demitir(G, "meio");
}
// fim da temporada: cada meta cumprida ou não (quanto mais longe da meta, pior); abaixo de 20 de confiança, a diretoria não renova; acima de 75, com a meta do campeonato cumprida, podem chegar convites
export function diretoriaFim(G: Jogo): void {
  const D = G.dir, R = G.resumo!; if (!D || G.dem) return;  // (chamada depois de montar o resumo)
  const subiu = R.promovidos.includes(G.clube), caiu = R.rebaixados.includes(G.clube) || R.caemB.includes(G.clube);
  const okL = D.liga.pos ? R.pos <= D.liga.pos : subiu;
  // a meta é chegar a uma fase: ter jogado nela (ou ser campeão)
  const fase = Math.max(-1, ...(G.copa?.res || []).filter(r => r.jogos.some(j => j.h === G.clube || j.a === G.clube)).map(r => r.fase));
  const okC = !D.copa || G.copa?.campeao === G.clube || fase >= D.copa.fase;
  const okF = (G.cx[G.clube] ?? 0) >= 0;
  const alvo = D.liga.pos || 6, falta = Math.max(1, Math.min(6, R.pos - alvo));  // na B, quem tinha de subir: longe do playoff
  const dl = (okL ? 10 : -(8 + 2 * falta)) - (caiu ? 8 : 0) + (D.copa ? (okC ? 3 : -3) : 0) + (okF ? 3 : -6);
  D.conf = Math.round(clamp(D.conf + dl, 0, 100));
  R.dir = {liga: okL, copa: D.copa ? okC : null, fin: okF, conf: D.conf, metas: {liga: D.liga.txt, copa: D.copa?.txt || null, fin: D.fin.txt}};
  // o clube caiu para a Série C (uma temporada fora das competições): a diretoria encerra o contrato
  if (G.div.C && R.caemB.includes(G.clube)) demitir(G, "queda");
  else if (D.conf < 20) demitir(G, "fim");
  else if (D.conf >= 75 && okL && rng() < 0.6) G.conv = convitesDe(G);
}
// clubes que oferecem o cargo: demitido, os que vão mal (de força parecida ou menor); com prestígio, os mais fortes
// (no fim da temporada, nunca os que caem para a Série C)
export function convitesDe(G: Jogo): Sigla[] {
  const f = forcaTime(G, G.clube), d = divDe(G, G.clube), fora = caemParaC(G);
  const xs = G.div.A.concat(G.div.B).filter(s => s !== G.clube && !fora.includes(s) && (forcaTime(G, s) > f + 1.5 || (d === "B" && G.div.A.includes(s)))).map((s): [Sigla, number] => [s, forcaTime(G, s) + rng() * 4]).sort((a, b) => a[1] - b[1]);
  const n = xs.length ? 1 + (rng() < 0.5 ? 1 : 0) : 0;
  return xs.slice(0, 6).sort(() => rng() - 0.5).slice(0, n).map(x => x[0]);
}
export function demitir(G: Jogo, quando: Demissao["quando"]): void {
  const f = forcaTime(G, G.clube), pos: PorClube<number> = {}, fora = quando === "meio" ? [] : caemParaC(G);
  for (const d of ["A", "B"] as const) classificacao(G, d).forEach((x, i) => { pos[x.s] = i + 1; });
  let xs = G.div.A.concat(G.div.B).filter(s => s !== G.clube && !fora.includes(s) && forcaTime(G, s) <= f + 1).map((s): [Sigla, number] => [s, (pos[s] > 10 ? 2 : 0) + rng() * 3 - Math.abs(forcaTime(G, s) - (f - 3)) * 0.15]);
  if (xs.length < 3) xs = G.div.B.filter(s => s !== G.clube && !fora.includes(s)).map(s => [s, rng()]);
  G.dem = {de: G.clube, quando, temp: G.temp, rod: G.rod, conf: Math.round(G.dir?.conf ?? 0), ofs: xs.sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0])};
  G.conv = null;
}
// assumir outro clube: o que era do técnico (escalação, cobradores, negociações, lista de negociáveis, base, balanço) recomeça;
// o patrocínio do clube novo é o que ele já tem (na pré-temporada, chegam as ofertas da temporada nova)
export function trocarClube(G: Jogo, s: Sigla): string {
  const de = G.clube, meio = G.fase === "liga" || G.fase === "playoff" || G.fase === "final";
  (G.hcs ||= {})[de] = G.hc || {}; G.hc = G.hcs[s] || {};
  (G.pv ||= {})[de] = G.pat?.ok?.fixo ?? G.pv[de] ?? patBase(G, de);
  G.clube = s; G.autoEsc = true; G.cob = {pen: null, fal: null}; G.cap = null; G.lst = []; G.neg = []; G.ofertas = []; G.bal = novoBalanco();
  if (meio) G.pat = {temp: G.temp, of: [], ok: {n: "contrato atual do clube", t: "fixo", fixo: G.pv[s] ?? patBase(G, s), auto: 1}};
  else novasOfertasPat(G, G.temp + 1);
  // campanha do clube novo: as rodadas já jogadas ficam sem placar (só adversário e mando)
  if (meio) {
    const d = divDe(G, s), cal = calendario(G)[d];
    G.camp = cal.slice(0, G.camp.length).map(jogos => { const par = jogos.find(([h, a]) => h === s || a === s)!; return {adv: par[0] === s ? par[1] : par[0], casa: par[0] === s, gp: null, gc: null, r: null}; });
    G.posH = Array(G.camp.length).fill(null);
  } else { G.camp = []; G.posH = []; }
  novaBase(G, true);
  G.esc = escalarAuto(G, s, G.form);
  G.dir = novaDiretoria(G, true); G.dem = null; G.conv = null;
  return `Você é o novo técnico ${doC(s)}.`;
}
