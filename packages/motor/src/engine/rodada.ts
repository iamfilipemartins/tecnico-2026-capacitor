// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {EM} from "../estado.ts";
import {MOT, disp, escalarAuto, faixaDe, faixaSobe, hoje, lesionado, mandoDe, rng, semanasLesao} from "./nucleo.ts";
import {clubeDo, novaPartida} from "./partida.ts";
import {expulsar, goleiroAuto, idxLado, subsIA, tirarLesionado} from "./goleiro.ts";
import {EST, GASTO_POS, ajustarIA, estDe, mediasGols, multEst} from "./estrategia.ts";
import {calendario} from "./tabela.ts";
import {insatisfeito} from "./mercado.ts";
import {fGasto, fLesao} from "./financas.ts";
import {publicoRodada, receberBilheteria} from "./publico.ts";
import {assinarPat, melhorPat} from "./patrocinio.ts";
import {equilibrarClassico, lancesMinuto, notasDe, posseMinuto} from "./lances.ts";
import {diaLiga, diaN, diaPlayoff} from "./copa.ts";
import type {Id, Jogador, Jogo, JogoFeito, Lado, Partida, PorClube, PorId, Rodada, RodadaFeita, SetorLinha, Sigla} from "../tipos.ts";

const LADOS: readonly Lado[] = ["h", "a"];
// um minuto de uma partida; manual = o técnico decide as trocas do time dele
export function minuto(G: Jogo, P: Partida, m: number, manual: boolean): void {
  P.L.h.aberta = P.L.a.aberta = false;  // cada minuto de bola rolando fecha a parada anterior
  const ih = idxLado(G, P.L.h), ia = idxLado(G, P.L.a);
  let [lh, la] = mediasGols(ih, ia, multEst(G, P.L.h, P.L.a, ih, ia), P.neutro, mandoDe(P.h));
  if (P.cl) [lh, la] = equilibrarClassico(lh, la);  // clássico: mais equilibrado
  // estatísticas: finalizações, no alvo, chances claras, pênaltis e posse (somada minuto a minuto)
  const zero = () => ({fin: 0, alvo: 0, ch: 0, pen: 0, pos: 0});
  P.st ||= {h: zero(), a: zero()};
  const ph = posseMinuto(G, P, m, lh, la); P.st.h.pos += ph; P.st.a.pos += 1 - ph;
  P.st.pr = P.st.pr == null ? ph : P.st.pr * 0.9 + ph * 0.1;  // posse dos últimos minutos (média que esquece devagar)
  lancesMinuto(G, P, "h", lh, m); lancesMinuto(G, P, "a", la, m);
  const kc = P.cl ? MOT.cartClassico : 1, cv = MOT.vermelho / 90 * kc, ca = MOT.amarelo / 90 * kc, c2 = MOT.segundo / 45 * kc, cl = MOT.lesao / 90;
  for (const l of LADOS) {
    const L = P.L[l], meu = manual && clubeDo(P, l) === G.clube, les = cl * fLesao(G, P[l]);
    for (const id of [...L.on]) {
      if (!L.on.includes(id)) continue;  // saiu neste mesmo minuto para entrar o goleiro reserva
      const r = rng();
      if (r < cv) { P.ev.push([m, "vm", id, l]); expulsar(G, P, l, id, m, meu); continue; }
      if (P.am.includes(id)) { if (r < cv + c2) { P.ev.push([m, "vm", id, l, 1]); expulsar(G, P, l, id, m, meu); continue; } }
      else if (r < cv + ca) { P.ev.push([m, "am", id, l]); P.am.push(id); }
      if (rng() < les) {
        P.ev.push([m, "les", id, l, semanasLesao(G, P[l])]);  // com a previsão de semanas fora (comissão técnica: menos lesões e menos tempo fora)
        if (meu) P.pend.push(id);  // o técnico escolhe quem entra
        else tirarLesionado(G, P, l, id, m);
      }
    }
    // fôlego: cai a cada minuto (goleiro não cansa); no começo do 2º tempo recupera um pouco do intervalo.
    // Com jogador a menos, cada um corre mais e cansa mais rápido
    const en = L.en ||= {}, gasto = MOT.gasto * EST[estDe(L)].gasto * (1 + MOT.menos * Math.max(0, P.L[l === "h" ? "a" : "h"].on.length - L.on.length)) * fGasto(G, P[l]);
    // (id !== L.gol && s !== "G" é o mesmo que papel(G, L, id) !== "G", escrito direto porque roda para cada jogador a cada minuto)
    for (const id of L.on) if (id !== L.gol && G.P[id].s !== "G") en[id] = Math.max(0, Math.round((Math.min(100, (en[id] ?? 100) + (m === 46 ? MOT.intervalo : 0)) - gasto * GASTO_POS[G.P[id].s as SetorLinha]) * 100) / 100);
    if (clubeDo(P, l) !== G.clube) ajustarIA(G, P, l, m);  // a estratégia do técnico só muda quando ele quer
    if (!meu && L.plano.includes(m)) subsIA(G, P, l, m);
  }
}
export const partidasDe = (V: Rodada): Partida[] => V.A.concat(V.B);
export const minhaPartida = (G: Jogo): Partida | null | undefined => G.partida && partidasDe(G.partida).find(P => P.h === G.clube || P.a === G.clube);
export const pendente = (G: Jogo): Partida | null => { const P = minhaPartida(G); return P && (P.pend.length || P.golPend != null) ? P : null; };
// trocas obrigatórias automáticas (quando o técnico pula para o fim): goleiro e lesionados
export function resolverPendencias(G: Jogo): void {
  const P = pendente(G); if (!P) return;
  const l = ladoDe(P, G.clube), m = G.partida!.min;
  if (P.golPend != null) { const id = P.golPend; P.golPend = null; goleiroAuto(G, P, l, id, m); }
  for (const id of P.pend) if (P.L[l].on.includes(id)) tirarLesionado(G, P, l, id, m);
  P.pend = [];
}
export const ladoDe = (P: {h: Sigla}, s: Sigla): Lado => P.h === s ? "h" : "a";
export function iniciarRodada(G: Jogo): void {
  EM.compSus = "liga"; EM.diaJogo = diaLiga(G.temp, G.rod);
  if (G.rod === 0 && G.pat && !G.pat.ok) assinarPat(G, melhorPat(G), true);
  const cal = calendario(G), r = G.rod;
  G.completou = 0;
  G.partida = {tipo: "liga", rot: `Rodada ${r + 1}`, min: 0, dia: EM.diaJogo, fora: G.P.filter(p => p.sus || lesionado(p)).map(p => p.id),
    A: cal.A[r].map(([h, a]) => novaPartida(G, h, a)), B: cal.B[r].map(([h, a]) => novaPartida(G, h, a))};
  publicoRodada(G, partidasDe(G.partida), "liga");
}
export function iniciarPerna(G: Jogo): void {
  EM.compSus = "liga"; EM.diaJogo = diaN(diaPlayoff(G.temp, G.po!.perna));
  const lista = G.po!.conf.map(([hi, lo]) => G.po!.perna === 0 ? [lo, hi] : [hi, lo]), clubes = new Set(lista.flat());
  G.completou = 0;
  G.partida = {tipo: "playoff", rot: `Playoff de acesso · ${G.po!.perna === 0 ? "ida" : "volta"}`, min: 0, dia: EM.diaJogo, fora: G.P.filter(p => clubes.has(p.c) && (p.sus || lesionado(p))).map(p => p.id),
    A: [], B: lista.map(([h, a]) => novaPartida(G, h, a, false))};
  publicoRodada(G, partidasDe(G.partida), "playoff");
}
// avança até o minuto "ate"; no modo manual para no intervalo e quando o técnico precisa trocar alguém
export function rodarAte(G: Jogo, ate: number, manual: boolean): void {
  if (!manual) resolverPendencias(G);
  while (G.partida!.min < ate) {
    if (manual && pendente(G)) return;
    G.partida!.min++;
    for (const P of partidasDe(G.partida!)) minuto(G, P, G.partida!.min, manual);
    if (!manual) resolverPendencias(G);
    if (manual && (pendente(G) || G.partida!.min === 45)) return;
  }
}
export const ruido = (): number => rng() + rng() + rng() - 1.5;
export function forma(p: Jogador, delta: number, amp: number, faixa: number = MOT.faixa, sobe: number = faixa): void {
  p.fx += delta + MOT.volta * (p.ce - p.fx) + ruido() * amp;
  p.fx = Math.max(p.ce - faixa, Math.min(p.ce + sobe, p.fx));
  p.f = Math.max(1, Math.min(99, Math.round(p.fx)));
}
export function escUsuario(G: Jogo): {ids: Id[]; completou: number} {
  if (G.autoEsc !== false) return {ids: escalarAuto(G, G.clube, G.form), completou: 0};
  const ok = G.esc.filter(id => G.P[id] && G.P[id].c === G.clube && disp(G.P[id])).slice(0, 11);
  if (ok.length === 11) return {ids: ok, completou: 0};
  const ids = escalarAuto(G, G.clube, G.form, ok);
  return {ids, completou: ids.length - ok.length};
}
// fim do minuto 90: tabela, forma, gols, cartões e lesões de todos os jogos da rodada
export function encerrarPartidas(G: Jogo): RodadaFeita {
  const V = G.partida!, todas = partidasDe(V), liga = V.tipo === "liga", copa = V.tipo === "copa";
  resolverPendencias(G);
  for (const P of todas) receberBilheteria(G, P);
  const clubesNo = new Set(todas.flatMap(P => [P.h, P.a])), jogaram = new Set<Id>();
  // saldo de cada clube na rodada (1, 0 ou -1), parte individual da nota de cada jogador (chave: id em texto), capitão titular
  const res: PorClube<number> = {}, ind: Record<string, number> = {}, expulsos = new Set<Id>(), capOk: PorClube<number> = {};
  G.nt ||= {}; G.seq ||= {};
  for (const P of todas) {
    for (const l of ["h", "a"] as const) { P.L[l].ini.forEach(id => jogaram.add(id)); P.ev.filter(e => e[1] === "sub" && e[3] === l).forEach(e => jogaram.add(e[2])); }
    const sg = Math.sign(P.gh - P.ga); res[P.h] = sg; res[P.a] = -sg;
    for (const l of ["h", "a"] as const) if (P.L[l].cap != null && P.L[l].ini.includes(P.L[l].cap)) capOk[clubeDo(P, l)] = 1;
    for (const [, t, id] of P.ev) if (t === "vm") expulsos.add(id);
    // notas de quem jogou: a parte individual (gols, passes, cartões, defesas...) mexe na fase; no campeonato, entram na média da temporada
    P.nt = notasDe(G, P);
    for (const [id, [n, x]] of Object.entries(P.nt)) { ind[id] = x; if (liga) { const a = G.nt[id] ||= [0, 0]; a[0] = Math.round((a[0] + n) * 10) / 10; a[1]++; } }
    if (liga) {
      const th = G.tab[P.h], ta = G.tab[P.a];
      th.j++; ta.j++; th.gp += P.gh; th.gc += P.ga; ta.gp += P.ga; ta.gc += P.gh;
      if (P.gh > P.ga) { th.v++; th.p += 3; ta.d++; } else if (P.gh < P.ga) { ta.v++; ta.p += 3; th.d++; } else { th.e++; ta.e++; th.p++; ta.p++; }
      for (const [s, r] of [[P.h, sg], [P.a, -sg]] as [Sigla, number][]) G.seq[s] = ((G.seq[s] || "") + (r > 0 ? "V" : r < 0 ? "D" : "E")).slice(-20);  // sequência recente (manchetes)
    }
  }
  for (const id of V.fora) { const p = G.P[id]; if (copa) { if (p.ksus) p.ksus--; } else if (p.sus) p.sus--; }
  const dia = V.dia ?? hoje();
  if (copa) { G.kj ||= {}; for (const P of todas) for (const s of [P.h, P.a]) G.kj[s] = (G.kj[s] || 0) + 1; }
  for (const p of G.P) if (clubesNo.has(p.c)) {
    const ins = insatisfeito(G, p) ? MOT.insat : 0;
    if (jogaram.has(p.id)) { if (!copa) p.j++; else p.kj = (p.kj || 0) + 1; forma(p, MOT.vitoria * res[p.c] * (res[p.c] < 0 && capOk[p.c] ? 0.8 : 1) + MOT.porGol * (ind[p.id] || 0) - ins, MOT.ruidoJogo, faixaDe(p, G.temp), faixaSobe(p, G.temp)); }
    else forma(p, -ins, MOT.ruidoBanco, faixaDe(p, G.temp), faixaSobe(p, G.temp));
  }
  // cartões suspendem só na competição em que aconteceram (3 amarelos na mesma competição ou um vermelho); lesão conta em semanas, a partir do dia do jogo
  for (const P of todas) for (const [, t, id, , x] of P.ev) {
    const p = G.P[id];
    if (t === "gol") { if (copa) { G.copa.art[id] = (G.copa.art[id] || 0) + 1; p.kg = (p.kg || 0) + 1; if (x != null && G.P[x]) G.P[x].ka = (G.P[x].ka || 0) + 1; } else { p.g++; if (x != null && G.P[x]) G.P[x].as = (G.P[x].as || 0) + 1; } }
    else if (t === "am") { if (expulsos.has(id)) continue; if (copa) { p.kam = (p.kam || 0) + 1; p.kac = (p.kac || 0) + 1; if (p.kac >= 3) { p.kac = 0; p.ksus = 1; } } else { p.ca = (p.ca || 0) + 1; p.am++; if (p.am >= 3) { p.am = 0; p.sus = 1; } } }
    else if (t === "vm") { if (copa) { p.kvm = (p.kvm || 0) + 1; p.ksus = 1; } else { p.cv = (p.cv || 0) + 1; p.sus = 1; } }
    else if (t === "les") p.lv = Math.max(p.lv || 0, dia + 7 * (x || semanasLesao()));
  }
  const eu = (P: Partida) => P.h === G.clube || P.a === G.clube;
  const pub = (P: Partida): JogoFeito => ({h: P.h, a: P.a, gh: P.gh, ga: P.ga, ev: P.ev, L: {h: {ini: P.L.h.ini, fora: P.L.h.fora, cap: P.L.h.cap}, a: {ini: P.L.a.ini, fora: P.L.a.fora, cap: P.L.a.cap}}, st: P.st!,
    ...(P.pen ? {pen: P.pen} : {}), ...(P.pi ? {pi: P.pi} : {}), ...(P.cl ? {cl: P.cl} : {}), ...(P.pub ? {pu: P.pub, rd: P.renda, cp: P.cap, mt: P.mot} : {}), ...(P.neutro ? {neutro: 1} : {}), ...(eu(P) ? {nt: Object.fromEntries(Object.entries(P.nt!).map(([id, x]) => [id, x[0]])), df: (P.ch || []).reduce<PorId<number>>((o, c) => { if (c[2] === "def" && c[4] != null) o[c[4]] = (o[c[4]] || 0) + 1; return o; }, {})} : {}), ...(P.narr ? {narr: P.narr} : {}), ...(P.como ? {como: P.como} : {})});
  G.partida = null; EM.compSus = null; EM.diaJogo = null;
  return {A: V.A.map(pub), B: V.B.map(pub), tipo: V.tipo, rot: V.rot};
}
