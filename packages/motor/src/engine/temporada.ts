// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FINAL_COPA, NOMES} from "@dados";
import {ACESSO_QUEDA, ANO0, CLUBES, PRE_TEMPORADA} from "../data/base.ts";
import {MOT, doClube, elenco, escalarAuto, idadeEm, versaoBase} from "./nucleo.ts";
import {encerrarPartidas, iniciarPerna, iniciarRodada, rodarAte} from "./rodada.ts";
import {calendario, classificacao, niveis, rolarJoia, zerarTabela} from "./tabela.ts";
import {decidirAposentadorias, novoCid} from "./entressafra.ts";
import {ECO, consagrar, iniciarContratos} from "./mercado.ts";
import {debandada, livresIA, pesoIA, propostasIA, turnoIA, vendasForcadas} from "./ia-mercado.ts";
import {processarNegociacoes} from "./propostas.ts";
import {cobrarManutencao, fDesg} from "./financas.ts";
import {novaBase} from "./categoria-base.ts";
import {fecharJanela} from "./emprestimos.ts";
import {financasRodada} from "./publico.ts";
import {bonusPat, novasOfertasPat, objCumprido, pagarPremio, patrociniosIA} from "./patrocinio.ts";
import {enxugarElenco, vencendo} from "./pretemporada.ts";
import {classicoDe} from "./lances.ts";
import {copaPendente, finalCopa, jogarCopa, naCopa, novaCopa, pernaCopa} from "./copa.ts";
import {diretoriaFim, diretoriaRodada, novaDiretoria} from "./diretoria.ts";
import {manchetesRodada} from "./manchetes.ts";
import {copaCampanha, premiosTemporada} from "./premios.ts";
import type {Div, Id, Jogador, Jogo, JogadorBase, JogoFeito, Lado, Partida, Serie, Sigla} from "../tipos.ts";

/** o próximo jogo do seu clube (Copa, campeonato ou playoff) */
export interface ProximoJogo {
  h: Sigla;
  a: Sigla;
  rot: string;
  neutro?: boolean;
  /** nome do clássico ("" se não é) */
  cl?: string;
}

export function novoJogo(base: JogadorBase[], clube: Sigla, custom?: boolean): Jogo {
  // G nasce incompleto: os outros campos entram logo abaixo (e o contrato e o salário dos jogadores, em iniciarContratos)
  // clubes na Série C (só em bases que trazem): passam a temporada fora das competições
  const naC = Object.values(CLUBES).filter(c => c.d === "C").map(c => c.s);
  const G = {v: 5, bv: versaoBase(base), clube, temp: ANO0, rod: 0, fase: "liga", seed: Math.floor(Math.random() * 1e9), form: "4-4-2", custom: !!custom,
    div: {A: Object.values(CLUBES).filter(c => c.d === "A").map(c => c.s), B: Object.values(CLUBES).filter(c => c.d === "B").map(c => c.s), ...(naC.length ? {C: naC} : {})},
    P: base.map((b, id) => ({...b, id, oc: b.c, on: b.n, ce: b.f, fx: b.f, mx: b.f, am: 0, sus: 0, les: 0, g: 0, j: 0, ca: 0, cv: 0, as: 0} as Jogador)), esc: [], autoEsc: true, ult: null, camp: [], hist: [], po: null, resumo: null, nomes: {}, draft: null, nivel: niveis(base), t: Date.now()} as Partial<Jogo> as Jogo;
  for (const p of G.P) rolarJoia(p, p.i);
  zerarTabela(G);
  G.nt = {}; G.seq = {}; G.hc = {}; G.manch = null; G.cob = {pen: null, fal: null};
  consagrar(G); G.nivel = niveis(G.P.map(p => ({...p, f: p.ce})));
  // regras de acesso e queda: quem estava numa série acima na temporada anterior caiu antes desta. A base já traz a força
  // depois da queda e, no potencial, a de antes: ela fica como o maior overall da carreira, e a forma pode ir mais alto
  if (ACESSO_QUEDA) for (const p of G.P) {
    const c = CLUBES[p.c]; if (!c?.ant || SERIES.indexOf(c.ant) >= SERIES.indexOf(c.d)) continue;
    p.qd = ANO0; if ((idadeEm(p, ANO0) ?? 99) > MOT.cresceAte) p.mx = Math.max(p.mx, p.pot);
  }
  iniciarContratos(G);
  if (G.div.C) debandada(G);  // quem começa na Série C acabou de cair: já perdeu os melhores
  novasOfertasPat(G, G.temp); patrociniosIA(G);
  if (!PRE_TEMPORADA) cobrarManutencao(G, G.temp);  // começando na pré-temporada, a manutenção é cobrada quando a temporada começa
  novaBase(G);
  G.copa = novaCopa(G);
  G.cid = novoCid(clube);
  decidirAposentadorias(G, G.temp);
  G.esc = escalarAuto(G, clube, G.form);
  G.dir = novaDiretoria(G, true);
  // começo na pré-temporada: o jogo fica como entre duas temporadas (G.temp na anterior, fase "mercado"), com a janela
  // aberta por ECO.dias dias. Contratos, patrocínio, aposentadorias e a categoria de base já são os de ANO0; a Copa
  // sorteada e a tabela continuam valendo quando a temporada começa (iniciarTemporada). Como na abertura de toda
  // pré-temporada, os clubes da IA acima do limite do elenco liberam os de menor valor (o seu fica por sua conta)
  if (PRE_TEMPORADA) {
    G.temp = ANO0 - 1; G.fase = "mercado"; G.merc = {dia: 1, dias: ECO.dias};
    for (const s of G.div.A.concat(G.div.B)) enxugarElenco(G, s);
  }
  return G;
}
const SERIES = ["A", "B", "C"];
export const divDe = (G: Jogo, s: Sigla): Div => G.div.A.includes(s) ? "A" : "B";
// série do clube, com a C (fora das competições na temporada): para as finanças e para mostrar
export const serieDe = (G: Jogo, s: Sigla): Serie => G.div.A.includes(s) ? "A" : G.div.C?.includes(s) ? "C" : "B";
// os clubes na Série C nesta temporada (nenhum, sem clubes na Série C na base)
export const naSerieC = (G: Jogo): Sigla[] => G.div.C ?? [];
// os que caem da B para a C no fim da temporada: os 4 últimos, quando a base tem Série C
export const caemParaC = (G: Jogo): Sigla[] => G.div.C ? classificacao(G, "B").slice(16).map(x => x.s) : [];
export function proximoJogo(G: Jogo): ProximoJogo | null {
  if ((G.fase === "liga" || G.fase === "final") && copaPendente(G) && naCopa(G)) {
    const C = G.copa, k = C.jogos.findIndex(x => x.includes(G.clube)), [h0, a0] = C.jogos[k], volta = !finalCopa(C) && C.perna === 1 && !!C.ida, i = volta ? C.ida![k] : null;
    return {h: volta ? a0 : h0, a: volta ? h0 : a0, rot: `${NOMES.copa} · ${pernaCopa(C)}${volta ? ` · na ida, ${i![1]} × ${i![0]}` : ""}${finalCopa(C) ? ` · ${FINAL_COPA[0]}` : ""}`, neutro: finalCopa(C), cl: classicoDe(h0, a0)};
  }
  if (G.fase === "liga") { const d = divDe(G, G.clube); const m = calendario(G)[d][G.rod].find(x => x.includes(G.clube)); return m ? {h: m[0], a: m[1], rot: `Rodada ${G.rod + 1} · Série ${d}`, cl: classicoDe(m[0], m[1])} : null; }
  if (G.fase === "playoff" && G.po) {
    const k = G.po.conf.findIndex(c => c.includes(G.clube)); if (k < 0) return null;
    const [hi, lo] = G.po.conf[k]; return G.po.perna === 0 ? {h: lo, a: hi, rot: "Playoff de acesso · ida"} : {h: hi, a: lo, rot: "Playoff de acesso · volta"};
  }
  return null;
}
// minutos de um jogador na partida (entrou, saiu, expulso ou lesionado)
export function minutosEm(j: Partida | JogoFeito, l: Lado, id: Id): number {
  const ev = j.ev, entrou = ev.find(e => e[1] === "sub" && e[3] === l && e[2] === id), saiu = ev.find(e => (e[1] === "sub" && e[4] === id) || ((e[1] === "vm" || e[1] === "les") && e[2] === id));
  const ini = entrou ? entrou[0] : j.L[l].ini.includes(id) ? 0 : null;
  return ini == null ? 0 : Math.max(0, (saiu ? saiu[0] : 90) - ini);
}
// desgaste: zera o de todos e marca quem jogou e tem outro jogo na mesma semana (só os clubes em "semana"); goleiro não desgasta
export function aplicarDesgaste(G: Jogo, jogos: JogoFeito[], semana: Set<Sigla>): void {
  for (const p of G.P) if (p.dg) p.dg = 0;
  for (const j of jogos) for (const l of ["h", "a"] as const) {
    const s = l === "h" ? j.h : j.a; if (!semana.has(s)) continue;
    const ids = new Set([...j.L[l].ini, ...j.ev.filter(e => e[1] === "sub" && e[3] === l).map(e => e[2])]);
    for (const id of ids) { const m = minutosEm(j, l, id); if (m > 0 && G.P[id].s !== "G") G.P[id].dg = Math.round(MOT.desgaste * Math.min(90, m) / 90 * fDesg(G, s)); }
  }
}
export function registrarCampanha(G: Jogo, jogos: JogoFeito[]): void {
  const j = jogos.find(x => x.h === G.clube || x.a === G.clube); if (!j) return;
  const casa = j.h === G.clube, gp = casa ? j.gh : j.ga, gc = casa ? j.ga : j.gh;
  G.camp.push({adv: casa ? j.a : j.h, casa, gp, gc, r: gp > gc ? "V" : gp === gc ? "E" : "D", ...(casa && j.pu ? {pu: j.pu, cp: j.cp} : {})});
}
export function concluirRodada(G: Jogo): void {
  const antes = {A: classificacao(G, "A").map(x => x.s), B: classificacao(G, "B").map(x => x.s)};
  const R = encerrarPartidas(G), r = G.rod;
  registrarCampanha(G, R.A.concat(R.B));
  const po = G.pat?.ok, meu = R.A.concat(R.B).find(j => j.h === G.clube || j.a === G.clube);
  if (po && meu) { const gp = meu.h === G.clube ? meu.gh : meu.ga, gc = meu.h === G.clube ? meu.ga : meu.gh; if (po.vit && gp > gc) bonusPat(G, po.vit); if (po.gol && gp) bonusPat(G, gp * po.gol); }
  G.ult = {rot: R.rot, A: R.A, B: R.B, ...(G.copaUlt ? {copa: G.copaUlt} : {})}; G.copaUlt = null;
  G.manch = manchetesRodada(G, R, antes);
  processarNegociacoes(G);
  G.rod++;
  financasRodada(G);
  aplicarDesgaste(G, R.A.concat(R.B), copaPendente(G) ? new Set(G.copa.jogos.flat()) : new Set());
  (G.posH ||= []).push(classificacao(G, divDe(G, G.clube)).findIndex(x => x.s === G.clube) + 1);
  diretoriaRodada(G);
  if ((G.rod === 30 || G.rod === 36) && vencendo(G).length) G.lembra = 1;  // ponto na aba Mercado: o quadro dos contratos está lá
  // a janela ficou mais longa (11 rodadas): as chances por rodada caem na mesma proporção, para o total de negócios não crescer
  const nJan = ECO.janela[1] - ECO.janela[0] + 1;
  if (G.rod >= ECO.janela[0] && G.rod <= ECO.janela[1]) { if (G.rod === ECO.janela[0]) vendasForcadas(G); pesoIA(G, 0.5 / nJan); turnoIA(G, 0.5 / nJan); livresIA(G, 0.35); propostasIA(G, 9 / nJan); }
  else if (G.rod === ECO.janela[1] + 1) fecharJanela(G);
  if (G.rod === 38) { const t = classificacao(G, "B"); G.fase = "playoff"; G.po = {conf: [[t[2].s, t[5].s], [t[3].s, t[4].s]], perna: 0, ag: [[0, 0], [0, 0]], venc: []}; }
}
export function concluirPerna(G: Jogo, acumula: boolean): void {
  const R = encerrarPartidas(G);
  G.manch = null;
  R.B.forEach((j, k) => { const hi = G.po!.conf[k][0]; G.po!.ag[k][0] += j.h === hi ? j.gh : j.ga; G.po!.ag[k][1] += j.h === hi ? j.ga : j.gh; });
  // na volta, cada jogo guarda o placar somado (na ordem dele: mandante, visitante), para mostrar embaixo do placar
  if (G.po!.perna === 1) R.B.forEach((j, k) => { const hi = G.po!.conf[k][0], [aH, aL] = G.po!.ag[k]; j.agr = j.h === hi ? [aH, aL] : [aL, aH]; });
  registrarCampanha(G, R.B);
  G.ult = acumula && G.ult && G.ult.rot === "Playoff da Série B" ? {...G.ult, B: G.ult.B.concat(R.B)} : {rot: acumula ? "Playoff da Série B" : R.rot, A: [], B: R.B};
  G.po!.perna++;
  if (G.po!.perna === 2) { G.po!.venc = G.po!.conf.map(([hi, lo], k) => G.po!.ag[k][1] > G.po!.ag[k][0] ? lo : hi); if (G.copa && finalCopa(G.copa) && G.copa.jogos.length) G.fase = "final"; else fimTemporada(G); }
}
// a rodada ou a perna do playoff de uma vez (simulação, testes e playoff sem o seu time)
export function jogarRodada(G: Jogo): void { if (copaPendente(G)) jogarCopa(G); iniciarRodada(G); rodarAte(G, 90, false); concluirRodada(G); }
export const envolvidoPlayoff = (G: Jogo): boolean => G.po!.conf.some(c => c.includes(G.clube));
export function jogarPlayoff(G: Jogo): void {
  const env = envolvidoPlayoff(G);
  if (!env) G.ult = null;
  do { iniciarPerna(G); rodarAte(G, 90, false); concluirPerna(G, !env); } while (!env && G.po!.perna < 2);
}
export function fimTemporada(G: Jogo): void {
  const tA = classificacao(G, "A"), tB = classificacao(G, "B"), d = divDe(G, G.clube), t = d === "A" ? tA : tB;
  const pos = t.findIndex(x => x.s === G.clube) + 1;
  const art = (d0: Div) => G.P.filter(p => G.div[d0].includes(p.c)).sort((a, b) => b.g - a.g)[0];
  G.resumo = {temp: G.temp, clube: G.clube, campA: tA[0].s, campB: tB[0].s, rebaixados: tA.slice(16).map(x => x.s), promovidos: [tB[0].s, tB[1].s, ...G.po!.venc],
    caemB: tB.slice(16).map(x => x.s), div: d, pos, pts: t[pos - 1].p, artA: art("A") ? [art("A").n, art("A").c, art("A").g] : null,
    campC: G.copa?.campeao || null, copa: copaCampanha(G), premios: premiosTemporada(G), po: G.po ? {conf: G.po.conf, ag: G.po.ag, venc: G.po.venc} : null,
    ...(G.div.C ? {sobemC: G.div.C.slice()} : {})};
  // artilheiros do seu clube em todas as temporadas (campeonato e Copa)
  G.hc ||= {};
  for (const p of doClube(G, G.clube)) { const g = (p.g || 0) + (G.copa?.art[p.id] || 0); if (g) { const x = G.hc[p.id] ||= [p.n, 0]; x[0] = p.n; x[1] += g; } }
  // premiação pela posição (e o bônus de quem sobe); o balanço do seu clube fica no resumo
  tA.forEach((x, i) => pagarPremio(G, x.s, ECO.premioA[i])); tB.forEach((x, i) => pagarPremio(G, x.s, ECO.premioB[i]));
  for (const s of G.resumo.promovidos) pagarPremio(G, s, ECO.acesso);
  G.resumo.premio = (d === "A" ? ECO.premioA : ECO.premioB)[pos - 1] + (G.resumo.promovidos.includes(G.clube) ? ECO.acesso : 0);
  const po = G.pat?.ok; G.resumo.pat = null;
  if (po) {
    const ok = po.bonus ? objCumprido(po.obj, pos, G.resumo.promovidos.includes(G.clube)) : po.tit ? pos === 1 : false;
    if (ok) bonusPat(G, (po.bonus || po.tit)!);
    G.resumo.pat = {n: po.n, t: po.t, fixo: po.fixo, bon: po.bon || 0, ...(po.bonus ? {obj: po.obj, ok} : po.tit ? {tit: po.div || d, ok} : {})};
  }
  G.resumo.fin = {...G.bal, cx: G.cx[G.clube]};
  registrarTemporadas(G);
  diretoriaFim(G);
  G.hist.push(G.resumo);
  G.fase = "fim";
}
// fim da temporada: a linha de cada jogador que entrou em campo no campeonato vai para o histórico dele
export function registrarTemporadas(G: Jogo): void {
  for (const p of G.P) {
    if (!(p.j > 0)) continue;
    const x = G.nt?.[p.id], nota = x && x[1] ? Math.round(x[0] / x[1] * 10) : 0;
    p.h = [`${G.temp % 100},${p.c},${p.j},${p.g || 0},${p.as || 0},${nota}`, ...(p.h ? p.h.split("|") : [])].slice(0, 5).join("|");
    const t = p.t || [0, 0, 0, 0]; p.t = [t[0] + 1, t[1] + p.j, t[2] + (p.g || 0), t[3] + (p.as || 0)];
  }
}
export function forcaTime(G: Jogo, s: Sigla): number {
  const el = elenco(G, s).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}, xi: number[] = [];
  for (const p of el) if (q[p.s] > 0) { xi.push(p.ce); q[p.s]--; }
  return xi.length ? xi.reduce((a, b) => a + b, 0) / xi.length : 60;
}
