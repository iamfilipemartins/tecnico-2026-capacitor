// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import type {CobrancaPen, Escalacao, Estrategia, Id, Jogador, Jogo, Lado, Partida, Penaltis, PorId, Sigla} from "../tipos.ts";
import {CLASSICOS} from "@dados";
import {temHab} from "../data/base.ts";
import {MOT, assistente, fe, marcador, rng} from "./nucleo.ts";
import {clubeDo, papel} from "./partida.ts";
import {estDe, folegoSetor, meioDe, nMeias} from "./estrategia.ts";

// ---------- cobradores, pênaltis, chances e estatísticas da partida ----------
// batedor: quem tem Fin pesa muito; depois atacante, meia e a força. O escolhido pelo técnico bate se estiver em campo
export const notaBatedor = (p: Jogador): number => (temHab(p, "Fin") ? 12 : 0) + ({A: 3, M: 2, D: 0, G: -30}[p.s] ?? 0) + fe(p) * 0.25;
export function batedor(G: Jogo, L: Escalacao, ids: Id[]): Id | null { return ids.filter(id => papel(G, L, id) !== "G").sort((x, y) => notaBatedor(G.P[y]) - notaBatedor(G.P[x]))[0] ?? null; }
export function cobrador(G: Jogo, P: Partida, l: Lado, tipo: "pen" | "fal"): Id | null { const L = P.L[l], c = L.cob?.[tipo]; return c != null && L.on.includes(c) && papel(G, L, c) !== "G" ? c : batedor(G, L, L.on); }
export const goleiroEm = (G: Jogo, L: Escalacao): Id | null => L.on.find(id => papel(G, L, id) === "G") ?? null;
// pênalti: quem tem Fin converte mais (78% contra 66%); batedor forte converte um pouco mais, goleiro forte pega um pouco mais;
// contra um jogador de linha improvisado no gol, é praticamente gol (só erra se mandar para fora ou na trave)
export const improvisado = (G: Jogo, gk: Id | null): boolean => gk != null && G.P[gk].s !== "G";
export function converte(G: Jogo, c: Id, gk: Id | null): number {
  const p = G.P[c], g = gk != null ? G.P[gk] : null, base = MOT.conv[temHab(p, "Fin") ? 1 : 0] + (fe(p) - 75) * 0.004;
  if (improvisado(G, gk)) return Math.max(0.92, Math.min(0.97, base + 0.25));
  return Math.max(0.5, Math.min(0.92, base - (g ? (fe(g) - 75) * 0.004 : -0.15)));
}
// quanto cada estratégia puxa a posse de bola
const POSSE_EST: Record<Estrategia, number> = {posse: 0.06, retranca: -0.05, ataque: 0.02, equilibrado: 0};
// força média da linha em campo (sem o goleiro)
function forcaLinha(G: Jogo, L: Escalacao): number { let t = 0, n = 0; for (const id of L.on) if (id !== L.gol && G.P[id].s !== "G") { t += fe(G.P[id]); n++; } return n ? t / n : 50; }
// meio-campo na disputa pela bola: o cansado perde a bola
const meioPosse = (G: Jogo, L: Escalacao): number => meioDe(G, L) * (0.85 + 0.15 * (folegoSetor(G, L, "M") ?? 100) / 100);
// posse de bola no minuto (fração do mandante): meio-campo (força e quantidade), estratégia e quantos em campo
export function posseMinuto(G: Jogo, P: Partida, m = 45, lh = 1, la = 1): number {
  // a força dos times pesa mais que a estratégia: o time melhor fica mais com a bola mesmo na retranca
  const oh = forcaLinha(G, P.L.h), oa = forcaLinha(G, P.L.a);
  let x = 0.5 + (oh - oa) * 0.01 + (meioPosse(G, P.L.h) - meioPosse(G, P.L.a)) * 0.006 + (nMeias(G, P.L.h) - nMeias(G, P.L.a)) * 0.02 + (POSSE_EST[estDe(P.L.h)] - POSSE_EST[estDe(P.L.a)]) + (P.L.h.on.length - P.L.a.on.length) * 0.04 + (P.neutro ? 0 : 0.02);
  x += (lh - la) / Math.max(0.5, lh + la) * 0.05;  // quem está criando mais fica mais com a bola
  // placar: quem perde empurra e quem ganha recua (cresce com o tempo de jogo); o time bem mais forte, mesmo na frente, segue com a bola
  const d = P.gh - P.ga;
  if (d) { const vant = d > 0 ? oh - oa : oa - oh; x -= Math.sign(d) * Math.min(2, Math.abs(d)) * 0.045 * (0.4 + 0.6 * Math.min(1, m / 90)) * Math.max(0.3, Math.min(1.3, 1 - vant / 15)); }
  x = 0.5 + 0.26 * Math.tanh((x - 0.5) / 0.26);  // vantagem grande satura aos poucos
  P.pb ??= (rng() - 0.5) * 0.16; x += P.pb;  // o dia de cada time no jogo
  P.pm = (P.pm ?? 0) * 0.93 + (rng() - 0.5) * 0.16; x += P.pm;  // fases de pressão
  return Math.max(0.12, Math.min(0.88, x));
}
// os lances do minuto para um lado: gol de jogo (às vezes de falta, pelo cobrador), pênalti (convertido ou perdido),
// grande chance perdida (trave, defesa do goleiro, para fora, salva em cima da linha) ou finalização comum
export function lancesMinuto(G: Jogo, P: Partida, l: Lado, lam: number, m: number): void {
  // P.st!: as estatísticas são criadas no começo de cada minuto (minuto, em rodada.ts), antes dos lances
  const o = l === "h" ? "a" : "h", L = P.L[l], st = P.st![l], gk = goleiroEm(G, P.L[o]), d = l === "h" ? P.gh - P.ga : P.ga - P.gh;
  const gol = (autor: Id, ast?: Id | null, tipo?: "fal" | "pen") => { P.ev.push(tipo ? [m, "gol", autor, l, null, tipo] : ast == null ? [m, "gol", autor, l] : [m, "gol", autor, l, ast]); if (l === "h") P.gh++; else P.ga++; st.fin++; st.alvo++; };
  const golNoMinuto = () => { for (let i = P.ev.length - 1; i >= 0 && P.ev[i][0] === m; i--) if (P.ev[i][1] === "gol") return true; return false; };
  const r = rng() * 90;
  let acc = lam * MOT.golJogo;
  if (r < acc) {
    if (golNoMinuto()) return;
    // já goleando, tira o pé; jogo com muitos gols, cada novo gol fica mais raro (placar realista)
    if (d >= MOT.folgaDe && rng() > MOT.folga) return;
    if (P.gh + P.ga >= 5 && rng() > 0.7) return;
    st.ch++;
    const cf = cobrador(G, P, l, "fal");
    if (cf != null && rng() < MOT.falta[temHab(G.P[cf], "Fin") ? 1 : 0]) return gol(cf, null, "fal");
    const autor = marcador(G, L.on, L.gol);
    return gol(autor, assistente(G, L.on, autor, L.gol));
  }
  if (r < (acc += lam * MOT.pen)) {
    if (golNoMinuto()) return;
    const c = cobrador(G, P, l, "pen"); if (c == null) return;
    st.pen++;
    if (rng() < converte(G, c, gk)) return gol(c, null, "pen");
    const x = rng(), tipo = x < (improvisado(G, gk) ? 0.05 : 0.55) && gk != null ? "def" : x < 0.8 ? "fora" : "trave";
    st.fin++; if (tipo === "def") st.alvo++;
    P.ev.push([m, "pp", c, l, gk, tipo]);
    return;
  }
  if (r < (acc += lam * MOT.chance)) {
    const autor = marcador(G, L.on, L.gol), x = rng();
    // o chute que um goleiro de verdade pegaria entra quando quem está no gol é improvisado (ele só pega uma ou outra)
    if (improvisado(G, gk) && x >= 0.06 && x < 0.42 && !golNoMinuto()) { st.ch++; return gol(autor, assistente(G, L.on, autor, L.gol)); }
    const tipo = x < 0.42 && gk != null ? "def" : x < 0.7 ? "fora" : x < 0.88 ? "trave" : "linha";
    st.fin++; st.ch++; if (tipo === "def" || tipo === "linha") st.alvo++;
    (P.ch ||= []).push([m, l, tipo, autor, gk, P.ev.length]);
    return;
  }
  if (r < acc + lam * MOT.chute) { st.fin++; if (rng() < MOT.alvo) st.alvo++; }
}
// clássicos: jogo mais equilibrado e mais pegado (mais cartões)
// (CLASSICOS: vem do conjunto de dados, em src/data)
export const classicoDe = (h: Sigla, a: Sigla): string => CLASSICOS[[h, a].sort().join("|")] || "";
export function equilibrarClassico(lh: number, la: number): [number, number] { const m = (lh + la) / 2; return [lh + (m - lh) * MOT.classico, la + (m - la) * MOT.classico]; }
// disputa de pênaltis (Copa): 5 cobranças para cada lado e, empatando, alternadas até alguém errar
export function penaltis(G: Jogo, P: Partida): Required<Penaltis> {
  const lado = (l: Lado) => { const L = P.L[l], gk = goleiroEm(G, L), esc = clubeDo(P, l) === G.clube ? (G.cob?.ord || []).filter(id => id != null && L.on.includes(id)) : [], c = esc.length ? null : cobrador(G, P, l, "pen"); return {cap: L.cap != null && L.on.includes(L.cap), ord: [...esc, c, ...L.on.filter(id => id !== c && id !== gk && !esc.includes(id)).sort((x, y) => notaBatedor(G.P[y]) - notaBatedor(G.P[x])), ...(esc.includes(gk) ? [] : [gk])].filter(x => x != null), gk}; };
  const X = {h: lado("h"), a: lado("a")}, n = {h: 0, a: 0}, tk = {h: 0, a: 0}, seq: CobrancaPen[] = [];
  const chuta = (l: Lado) => { const o = l === "h" ? "a" : "h", c = X[l].ord[tk[l] % X[l].ord.length], ok = rng() < converte(G, c, X[o].gk) * 0.97 * (X[l].cap ? 1.03 : 1); tk[l]++; if (ok) n[l]++; seq.push([l, c, ok ? 1 : 0, X[o].gk]); };
  const fora = () => n.h + (5 - tk.h) < n.a || n.a + (5 - tk.a) < n.h;
  for (let k = 0; k < 5; k++) { chuta("h"); if (fora()) break; chuta("a"); if (fora()) break; }
  for (let k = 0; n.h === n.a && k < 40; k++) { chuta("h"); chuta("a"); }
  if (n.h === n.a) n.h++;  // nunca chega aqui na prática
  return {h: n.h, a: n.a, v: n.h > n.a ? "h" : "a", seq};
}
// nota de 0 a 10 de quem jogou: resultado, gols, assistências, cartões, pênaltis, grandes chances perdidas, defesas do goleiro,
// jogo sem sofrer gol (defensores e goleiro), a força do jogador e um pouco de acaso; quem jogou pouco fica perto do 6.
// ind: a parte individual (sem resultado, força e acaso), que mexe na fase do jogador
/** nota de um jogador numa partida: [nota de 3 a 10, parte individual] */
export type NotaJogo = [nota: number, ind: number];
export function notasDe(G: Jogo, P: Partida): PorId<NotaJogo> {
  const N: PorId<NotaJogo> = {}, ev = P.ev, ch = P.ch || [];
  for (const l of ["h", "a"] as const) {
    const L = P.L[l], o = l === "h" ? "a" : "h", gp = l === "h" ? P.gh : P.ga, gc = l === "h" ? P.ga : P.gh, res = Math.sign(gp - gc);
    const ids = [...L.ini, ...ev.filter(e => e[1] === "sub" && e[3] === l).map(e => e[2])];
    for (const id of ids) {
      const p = G.P[id], entrou = ev.find(e => e[1] === "sub" && e[2] === id), saiu = ev.find(e => (e[1] === "sub" && e[4] === id) || ((e[1] === "vm" || e[1] === "les") && e[2] === id));
      const mins = Math.max(1, (saiu ? saiu[0] : 90) - (entrou ? entrou[0] : 0));
      let ind = 0;
      for (const e of ev) {
        if (e[1] === "gol" && e[2] === id) ind += e[5] === "pen" ? 0.7 : 1.1;
        if (e[1] === "gol" && e[4] === id) ind += 0.6;
        if (e[1] === "am" && e[2] === id) ind -= 0.3;
        if (e[1] === "vm" && e[2] === id) ind -= 1.8;
        if (e[1] === "pp" && e[2] === id) ind -= 0.8;
        if (e[1] === "pp" && e[4] === id && e[5] === "def") ind += 1.0;
      }
      for (const c of ch) { if (c[1] === l && c[3] === id) ind -= 0.25; if (c[1] === o && c[4] === id && c[2] === "def") ind += 0.35; }
      if (p.s === "G" || p.s === "D") ind += gc === 0 && mins >= 60 ? (p.s === "G" ? 0.6 : 0.35) : -Math.max(0, gc - 1) * (p.s === "G" ? 0.35 : 0.2);
      let nota = 6.3 + (res > 0 ? 0.5 : res < 0 ? -0.4 : 0) + ind + (fe(p) - 75) * 0.02 + (rng() - 0.5) * 0.8;
      if (mins < 20) nota = 6.3 + (nota - 6.3) * 0.5;
      N[id] = [Math.max(3, Math.min(10, Math.round(nota * 10) / 10)), ind];
    }
  }
  return N;
}
