// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {NOMES} from "@dados";
import {EM} from "../estado.ts";
import {lesionado, rng} from "./nucleo.ts";
import {novaPartida} from "./partida.ts";
import {encerrarPartidas, partidasDe, rodarAte} from "./rodada.ts";
import {mulberry} from "./tabela.ts";
import {aplicarDesgaste, fimTemporada, forcaTime} from "./temporada.ts";
import {ECO} from "./mercado.ts";
import {publicoRodada} from "./publico.ts";
import {bonusPat, pagarPremio} from "./patrocinio.ts";
import {penaltis} from "./lances.ts";
import {diretoriaCopa} from "./diretoria.ts";
import {manchetesCopa, manchetesIda} from "./manchetes.ts";
import type {Copa, Jogo, JogoCopa, JogoFeito, Partida, Sigla} from "../tipos.ts";

// ---------- Copa: mata-mata em ida e volta no meio do campeonato; a final é em jogo único, no estádio da final (FINAL_COPA) ----------
// os 20 da Série A e os 4 mais fortes da B entram na segunda fase; os outros 16 da B jogam a primeira. Em cada fase, a ida
// é depois de uma rodada e a volta duas ou três rodadas depois; a final fecha a temporada, depois da rodada 38 e do playoff
// da Série B (fase "final"); empate no agregado (ou na final) vai para os pênaltis
// ---------- datas da temporada: a 1ª rodada é no segundo fim de semana de março; cada rodada, uma semana depois (sábado ou
// domingo, conforme o jogo). A Copa é na quarta-feira depois da rodada do seu "slot"; depois da 38ª (fim de novembro) vêm o playoff
// da Série B (quarta e sábado) e, no domingo da semana seguinte, sem nenhum outro jogo na semana, a final da Copa: tudo no mesmo ano
export function sabado1(ano: number): Date { const d = new Date(ano, 2, 1); while (d.getDay() !== 6) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7); return d; }
export const somaDias = (d: Date, n: number): Date => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const diaRodada = (ano: number, r: number, h: Sigla, a: Sigla): Date => somaDias(sabado1(ano), 7 * r + ([...(h + a)].reduce((t, c) => t + c.charCodeAt(0), r) % 2));
export const diaCopa = (ano: number, sl: number): Date => somaDias(sabado1(ano), sl === COPA.slots[COPA.slots.length - 1][0] ? 7 * 39 + 1 : 7 * (sl - 1) + 4);  // estádio da final (capacidade)
export const diaPlayoff = (ano: number, perna: number): Date => somaDias(sabado1(ano), perna ? 7 * 38 : 7 * 37 + 4);
// dia como número (para contar semanas): o da rodada conta pelo sábado
export const diaN = (d: Date): number => Math.round(d.getTime() / 864e5);
export const diaLiga = (ano: number, r: number): number => diaN(somaDias(sabado1(ano), 7 * r));
export const COPA = {slots: [[3, 5], [8, 10], [13, 15], [19, 21], [30, 33], [40]], nomes: ["Primeira fase", "Segunda fase", "Oitavas de final", "Quartas de final", "Semifinal", "Final"]};
export const finalCopa = (C: Copa): boolean => C.fase === COPA.slots.length - 1;
export const slotCopa = (C: Copa): number => COPA.slots[C.fase][finalCopa(C) ? 0 : C.perna || 0];
export const pernaCopa = (C: Copa): string => COPA.nomes[C.fase] + (finalCopa(C) ? "" : C.perna ? " · volta" : " · ida");
// vai para os pênaltis: na volta, empate no agregado (P.pi = placar da ida, na ordem dos times deste jogo); na final, empate;
// na ida, nunca
export const empateCopa = (P: Partida): boolean => P.pi ? P.pi[0] + P.gh === P.pi[1] + P.ga : P.p0 ? false : P.gh === P.ga;
export function novaCopa(G: Jogo): Copa {
  const b = G.div.B.slice().sort((x, y) => forcaTime(G, y) - forcaTime(G, x));
  const C: Copa = {fase: 0, vivos: [], diretos: G.div.A.concat(b.slice(0, 4)), jogos: [], res: [], art: {}, campeao: null, vice: null, seed: Math.floor(rng() * 1e9)};
  C.jogos = sortearCopa(G, C, b.slice(4));
  return C;
}
// sorteio livre; o mais fraco faz a ida em casa e o mais forte decide em casa, na volta (a final é em campo neutro)
export function sortearCopa(G: Jogo, C: Copa, clubes: Sigla[]): [Sigla, Sigla][] {
  const r = mulberry(C.seed + C.fase * 7919), l = clubes.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const js: [Sigla, Sigla][] = [];
  for (let i = 0; i + 1 < l.length; i += 2) js.push(forcaTime(G, l[i]) <= forcaTime(G, l[i + 1]) ? [l[i], l[i + 1]] : [l[i + 1], l[i]]);
  return js;
}
export const copaPendente = (G: Jogo): boolean => !!G.copa && G.copa.fase < COPA.slots.length && ((G.fase === "liga" && !finalCopa(G.copa) && G.rod >= slotCopa(G.copa)) || (G.fase === "final" && finalCopa(G.copa)));
export const naCopa = (G: Jogo, s: Sigla = G.clube): boolean => !!G.copa?.jogos.some(j => j.includes(s));
export function iniciarCopa(G: Jogo): void {
  const C = G.copa, final = finalCopa(C), volta = !final && C.perna === 1 && !!C.ida, clubes = new Set(C.jogos.flat());
  G.completou = 0; EM.compSus = "copa"; EM.diaJogo = diaN(diaCopa(G.temp, slotCopa(C)));
  G.partida = {tipo: "copa", rot: `${NOMES.copa} · ${pernaCopa(C)}`, min: 0, dia: EM.diaJogo, fora: G.P.filter(p => clubes.has(p.c) && (p.ksus || lesionado(p))).map(p => p.id),
    A: C.jogos.map(([h, a], k) => { if (volta) { const P = novaPartida(G, a, h, false); P.pi = [C.ida![k][1], C.ida![k][0]]; return P; } const P = novaPartida(G, h, a, final); if (!final) P.p0 = 1; return P; }), B: []};
  for (const P of G.partida.A) P.kc = 1;
  publicoRodada(G, partidasDe(G.partida), "copa");
}
// fim de uma fase: pênaltis nos empates, quem passa e o sorteio da fase seguinte. Com o seu time, o resultado vira a tela do
// fim da rodada; sem ele, fica guardado para aparecer junto com a próxima rodada do campeonato
export function concluirCopa(G: Jogo, comUsuario: boolean): Sigla[] {
  const V = G.partida!, C = G.copa, fase = C.fase, antesVivos = C.fase === 0 ? C.diretos.concat(C.jogos.flat()) : C.vivos.slice();
  const final = finalCopa(C), ida = !final && !C.perna;
  for (const P of V.A) if (empateCopa(P) && !P.pen) P.pen = penaltis(G, P);
  const R = encerrarPartidas(G);
  aplicarDesgaste(G, R.A, new Set(R.A.flatMap(j => [j.h, j.a])));  // todos da fase jogam o campeonato no fim de semana
  const k0 = (j: JogoFeito) => C.jogos.findIndex(x => x.includes(j.h));
  // ida: guarda o placar de cada confronto (na ordem do sorteio) e espera a volta
  if (ida) {
    C.ida = C.jogos.map(() => [0, 0]); for (const j of R.A) C.ida[k0(j)] = [j.gh, j.ga];
    C.perna = 1;
    const M = manchetesIda(G, R.A, fase);
    if (comUsuario) { G.ult = {rot: R.rot, A: R.A, B: [], tipo: "copa"}; G.manch = M; }
    else { G.copaUlt = {rot: R.rot, jogos: R.A.map(j => ({h: j.h, a: j.a, gh: j.gh, ga: j.ga}))}; G.copaManch = M; }
    return antesVivos;
  }
  // volta (ou final): o agregado de cada confronto, sempre na ordem do sorteio (h = quem fez a ida em casa); os pênaltis da
  // volta ficam na mesma ordem
  const ag = R.A.map((j): JogoCopa => {
    if (final || !C.ida) return {h: j.h, a: j.a, gh: j.gh, ga: j.ga, ...(j.pen ? {pen: {h: j.pen.h, a: j.pen.a, v: j.pen.v}} : {})};
    const k = k0(j), [h0, a0] = C.jogos[k], i = C.ida[k], gh = i[0] + j.ga, ga = i[1] + j.gh;
    return {h: h0, a: a0, gh, ga, legs: [i, [j.ga, j.gh]], ...(j.pen ? {pen: {h: j.pen.a, a: j.pen.h, v: j.pen.v === "h" ? "a" : "h"}} : {})};
  });
  const venc = ag.map(j => j.gh > j.ga || (j.gh === j.ga && j.pen?.v === "h") ? j.h : j.a);
  const mj = ag.findIndex(j => j.h === G.clube || j.a === G.clube); if (mj >= 0) diretoriaCopa(G, fase, venc[mj] === G.clube);
  if (mj >= 0 && venc[mj] === G.clube && G.pat?.ok?.fase) bonusPat(G, G.pat.ok.fase + (final ? G.pat.ok.camp || 0 : 0));  // patrocínio da Copa
  ag.forEach((j, k) => { const v = venc[k], perdeu = j.h === v ? j.a : j.h; if (final) { pagarPremio(G, v, ECO.copaCampeao); pagarPremio(G, perdeu, ECO.copaVice); } else pagarPremio(G, perdeu, ECO.copa[fase]); });
  // na história da Copa fica o agregado, o placar da ida e o da volta (e os pênaltis)
  C.res.push({fase, jogos: ag});
  C.fase++; C.perna = 0; C.ida = null;
  C.vivos = fase === 0 ? C.diretos.concat(venc) : venc;
  if (C.fase < COPA.slots.length) C.jogos = sortearCopa(G, C, C.vivos);
  else { C.campeao = venc[0]; const f = ag[0]; C.vice = f.h === venc[0] ? f.a : f.h; C.jogos = []; }
  const M = manchetesCopa(G, ag, venc, fase);
  // no fim do jogo, cada jogo da volta mostra o agregado embaixo do placar
  if (comUsuario) { G.ult = {rot: R.rot, A: R.A, B: [], tipo: "copa"}; G.manch = M; }
  else { G.copaUlt = {rot: R.rot, jogos: R.A.map(j => ({h: j.h, a: j.a, gh: j.gh, ga: j.ga, ...(j.pi ? {pi: j.pi} : {}), ...(j.pen ? {pen: j.pen} : {})}))}; G.copaManch = M; }
  // a final fecha a temporada
  if (G.fase === "final") { if (!comUsuario) { G.ult = {rot: R.rot, A: R.A, B: [], tipo: "copa"}; G.manch = M; } fimTemporada(G); }
  return antesVivos;
}
export function jogarCopa(G: Jogo, comUsuario = false): void { iniciarCopa(G); rodarAte(G, 90, false); concluirCopa(G, comUsuario); }
// simulação: depois do playoff, a final da Copa (que encerra a temporada)
export function jogarFinal(G: Jogo): void { if (G.fase === "final") jogarCopa(G); }
