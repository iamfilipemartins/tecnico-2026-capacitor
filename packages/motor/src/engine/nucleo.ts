// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {MANDO} from "@dados";
import {EM, G} from "../estado.ts";
import {fRecup} from "./financas.ts";
import {copaPendente, diaCopa, diaLiga, diaN, diaPlayoff, naCopa, slotCopa} from "./copa.ts";
import type {Formacao, Id, Indices, JogadorBase, Jogador, Jogo, PorId, PorSetor, Setor, Sigla} from "../tipos.ts";

// tabela de características: característica → multiplicador por setor
export type TabHab = Record<string, Partial<PorSetor>>;


export const FORM: Record<Formacao, PorSetor> = {"4-4-2": {G: 1, D: 4, M: 4, A: 2}, "4-3-3": {G: 1, D: 4, M: 3, A: 3}, "3-5-2": {G: 1, D: 3, M: 5, A: 2}, "4-5-1": {G: 1, D: 4, M: 5, A: 1}, "5-3-2": {G: 1, D: 5, M: 3, A: 2}, "3-4-3": {G: 1, D: 3, M: 4, A: 3}};
// calibrado por campeonatos de verdade: ~2,4-2,5 gols por jogo, mandante vence ~48%, empate ~27%, visitante ~24%
// tc/ts: teto do jogo inteiro (a soma das médias dos dois times cresce devagar acima de tc e nunca passa de tc + ts)
// desgaste: gasto = fôlego perdido por minuto (equilibrado: 100 → ~70 no fim); intervalo = fôlego recuperado no intervalo;
// cansaco = quanto rende a menos quem está sem fôlego nenhum (com 70 de fôlego, 12% a menos: no fim do jogo, um reserva
// descansado uns 8 a 10 pontos mais fraco já rende tanto quanto o titular cansado)
export const MOT = {golJogo: 0.886, pen: 0.15, conv: [0.66, 0.78], chance: 1.1, chute: 6.5, alvo: 0.3, falta: [0.025, 0.05], classico: 0.25, cartClassico: 1.3, menos: 0.2, duelo: 1.0, dueloContra: 0.3, pAssist: 0.68, gasto: 0.38, intervalo: 6, cansaco: 0.4, tc: 3, ts: 1.2, base: 1.22, k: 3.3, casa: 1.33, fora: 0.76, amarelo: 0.105, vermelho: 0.007, segundo: 0.04, penAtq: 0.22, penDef: 0.13, lesao: 0.012,
  // cada jogador a menos: o ataque perde penAtq e a defesa penDef (estudos: o time com 10 cria cerca de 55-65% menos
  // e o adversário, 50-90% mais)
  // jogador de linha improvisado no gol: como goleiro, rende metade da força
  improviso: 0.5,
  faixa: 4, volta: 0.08, ruidoJogo: 1.2, ruidoBanco: 0.5, vitoria: 0.5, porGol: 0.4, alfa: 0.15, ruidoTemp: 1.5,
  // jovens: faixa de forma maior (até 21 anos +2, até 23 +1) e, na virada de temporada,
  // quem tem até 23 anos anda de 15% a 60% da distância até o potencial
  faixaJovem: [[21, 2], [23, 1]], cresceAte: 23, cresce: [0.15, 0.6],
  // placares: a média de gols de um lado cresce devagar acima de lc (nunca passa de lc + ls),
  // e quem já vence por 3 ou mais só converte parte das chances (tira o pé)
  lc: 1.7, ls: 1.6, folgaDe: 3, folga: 0.45,
  // joias: no começo do jogo (e no renascimento) parte dos jovens até 21 anos ganha potencial extra
  joiaAte: 21, joia: 0.08, joiaExtra: [6, 18], boa: 0.17, boaExtra: [2, 6], tetoPot: 95,
  // quem sobe chega ao nível do time mais fraco que ficou na A (abaixo da média, mas com chance de
  // se manter); quem cai perde força, mas fica 4 pontos acima do melhor time que ficou na B (favorito
  // para voltar, sem garantia: ~60% voltam no ano seguinte, como ~60% dos que sobem se mantêm)
  qSobe: 0, qCai: 1, margemCai: 4,
  // regras de acesso e queda (NOMES.acessoQueda): na temporada seguinte à queda, a faixa da forma vai faixaQueda pontos
  // mais alto (para baixo, fica igual)
  faixaQueda: 3,
  // aposentadoria: a partir dos 35 anos, no começo de cada temporada, o jogador pode anunciar que ela é a última (a chance
  // por idade abaixo; aos 41, sempre): a média fica perto dos 38. No fim dela, aposenta e renasce como jovem de 16 a 18
  // anos, com potencial perto do maior overall que teve no jogo
  aposenta: {35: 0.08, 36: 0.15, 37: 0.25, 38: 0.38, 39: 0.52, 40: 0.7, 41: 1} as Record<number, number>, apoMin: 35, apoMax: 41,
  // desgaste: quem joga dois jogos na mesma semana (Copa no meio da semana e campeonato no fim de semana) começa o
  // segundo com menos fôlego, proporcional aos minutos jogados no primeiro (90 minutos: começa com 80)
  desgaste: 20,
  // jogador insatisfeito com o salário (menos de 70% do mercado): perde um pouco de fase a cada jogo (cerca de 1,5 ponto)
  insat: 0.12,
  // a cada temporada, cada divisão volta à média e à dispersão dos times da base (sem inflação
  // de força e sem campeonato embolado); o esticamento por temporada fica entre 0,8 e 1,25
  esticar: [0.8, 1.25] as [number, number]};
// idade na temporada (a base traz a idade em 2026)
export const idadeEm = (p: {i?: number | null}, temp: number) => p.i == null ? null : p.i + (temp - 2026);
export const faixaDe = (p: {i?: number | null}, temp: number) => { const i = idadeEm(p, temp); if (i != null) for (const [ate, x] of MOT.faixaJovem) if (i <= ate) return MOT.faixa + x; return MOT.faixa; };
// quanto a forma pode subir acima do overall: a faixa, mais faixaQueda na temporada seguinte à queda do clube
export const faixaSobe = (p: {i?: number | null; qd?: number | null}, temp: number) => faixaDe(p, temp) + (p.qd === temp ? MOT.faixaQueda : 0);
// a faixa maior fica com o clube que caiu: quem sai dele (vendido, emprestado ou liberado) volta à faixa normal, e a forma também
export function semFaixaQueda(p: Jogador, temp: number): void {
  if (!p.qd) return;
  p.qd = null; const teto = p.ce + faixaDe(p, temp);
  if (p.fx > teto) { p.fx = teto; p.f = Math.max(1, Math.min(99, Math.round(teto))); }
}
export let rng = Math.random;
// identifica a versão das forças da base (muda quando o cálculo de força muda)
export const versaoBase = (lista: Pick<JogadorBase, "c" | "n" | "f">[]) => { let h = 0; for (const p of lista) { const t = p.c + p.n + p.f; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; } return h; };
export const fe = (p: {f: number}) => p.f;  // sem desgaste físico: vale a força do momento (faixa de forma)  // competição do jogo em montagem ou em andamento ("liga" ou "copa"); fora de jogo vale o próximo jogo do seu time
export const copaProx = (G: Jogo) => (G.fase === "liga" || G.fase === "final") && copaPendente(G) && naCopa(G);
export const compAtual = () => { if (EM.compSus) return EM.compSus; const g = typeof G === "undefined" ? null : G; return g?.partida ? (g.partida.tipo === "copa" ? "copa" : "liga") : g?.copa && copaProx(g) ? "copa" : "liga"; };
export const suspenso = (p: Jogador) => compAtual() === "copa" ? p.ksus : p.sus;  // dia do jogo em montagem (para as lesões); fora de jogo vale o dia do próximo jogo do seu time
export const diaProx = (G: Jogo) => G.fase === "final" && G.copa ? diaN(diaCopa(G.temp, slotCopa(G.copa))) : G.fase === "playoff" && G.po ? diaN(diaPlayoff(G.temp, G.po.perna || 0))
  : G.fase === "liga" ? (copaProx(G) ? diaN(diaCopa(G.temp, slotCopa(G.copa))) : diaLiga(G.temp, G.rod)) : Infinity;
export const hoje = () => { if (EM.diaJogo != null) return EM.diaJogo; const g = typeof G === "undefined" ? null : G; return !g ? Infinity : g.partida?.dia != null ? g.partida.dia : diaProx(g); };
export const lesionado = (p: Jogador) => !!p.lv && p.lv > hoje();
export const semanasFora = (p: Jogador) => Math.max(1, Math.ceil((p.lv! - hoje()) / 7));
// lesão: de 1 a 4 semanas; às vezes (1 em 10) mais séria, de 5 a 8
export const semanasLesao = (G?: Jogo, s?: Sigla | null) => { const w = rng() < 0.1 ? 5 + Math.floor(rng() * 4) : 1 + Math.floor(rng() * 4); return s ? Math.max(1, Math.round(w * fRecup(G!, s))) : w; };
export const disp = (p: Jogador) => !lesionado(p) && !suspenso(p);
// ---------- elenco de cada clube ----------
// Muitas regras pedem o elenco de um clube (folha, banco de reservas, titulares, mercado da IA), e varrer G.P inteiro a
// cada pedido pesa no celular. O índice guarda os jogadores de cada clube na ordem de G.P; é refeito quando alguém muda
// de clube (quem muda p.c chama mudouElenco) ou entra jogador em G.P. As listas do índice nunca são alteradas: um índice
// novo é feito do zero. Nos testes (globalThis.conferirIndiceElenco), cada consulta é comparada com a varredura de G.P.
let versaoElenco = 0;
const cacheElenco = new WeakMap<Jogador[], {n: number; v: number; m: Map<Sigla, Jogador[]>}>();
const NENHUM: readonly Jogador[] = [];
/** avisa o índice que algum jogador mudou de clube */
export const mudouElenco = (): void => { versaoElenco++; };
/** os jogadores do clube, na ordem de G.P. Só para ler: quem for ordenar ou mudar a lista usa elenco */
export function doClube(G: Jogo, s: Sigla): readonly Jogador[] {
  let x = cacheElenco.get(G.P);
  if (!x || x.n !== G.P.length || x.v !== versaoElenco) {
    const m = new Map<Sigla, Jogador[]>();
    for (const p of G.P) { const l = m.get(p.c); if (l) l.push(p); else m.set(p.c, [p]); }
    x = {n: G.P.length, v: versaoElenco, m};
    cacheElenco.set(G.P, x);
  }
  const l = x.m.get(s) ?? NENHUM;
  if ((globalThis as {conferirIndiceElenco?: boolean}).conferirIndiceElenco) {
    const f = G.P.filter(p => p.c === s);
    if (f.length !== l.length || f.some((p, i) => p !== l[i])) throw new Error(`índice de elenco desatualizado: ${s}`);
  }
  return l;
}
/** os jogadores do clube, na ordem de G.P (lista nova) */
export const elenco = (G: Jogo, s: Sigla): Jogador[] => doClube(G, s).slice();
export function poisson(l: number) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return Math.min(9, k - 1); }
export function escalarAuto(G: Jogo, s: Sigla, form: Formacao, fixos: Id[] = []): Id[] {
  const q = {...(FORM[form] || FORM["4-4-2"])}, xi = [...fixos];
  for (const id of xi) q[G.P[id].s]--;
  const el = elenco(G, s).filter(p => disp(p) && !xi.includes(p.id)).sort((a, b) => (fe(b) - (b.dg || 0) * 0.3) - (fe(a) - (a.dg || 0) * 0.3));
  for (const p of el) if (xi.length < 11 && q[p.s] > 0) { xi.push(p.id); q[p.s]--; }
  const temGol = () => xi.some(id => G.P[id].s === "G");
  for (const p of el) if (xi.length < 11 && !xi.includes(p.id) && (p.s !== "G" || !temGol())) xi.push(p.id);
  for (const p of el) if (xi.length < 11 && !xi.includes(p.id)) xi.push(p.id);
  return xi;
}
// fôlego (0 a 100) de quem está em campo: cansado, o jogador rende até MOT.cansaco a menos (sem fôlego nenhum)
export const rendeFolego = (en: PorId<number> | null | undefined, id: Id) => en ? 1 - MOT.cansaco * (1 - Math.max(0, Math.min(100, en[id] ?? 100)) / 100) : 1;
export function indices(G: Jogo, ids: Id[], gol?: Id | null, en?: PorId<number> | null): Indices {
  // gol: jogador de linha improvisado no gol (como goleiro, rende só uma parte da força); en: fôlego de cada um
  let temGol = gol != null, att = 0, def = temGol ? 1.5 * MOT.improviso * fe(G.P[gol!]) * rendeFolego(en, gol!) : 0;
  for (const id of ids) {
    const p = G.P[id], v = fe(p) * rendeFolego(en, id);
    if (p.s === "G") { if (!temGol) { temGol = true; def += 1.5 * v; } else def += 0.5 * v; }
    else if (p.s === "D") def += v;
    else if (p.s === "M") { att += 0.5 * v; def += 0.5 * v; }
    else att += v;
  }
  if (!temGol) def *= 0.85;
  return {att: Math.max(1, att / 4), def: Math.max(1, def / 7.5)};
}
export const tetoGols = (l: number) => l <= MOT.lc ? l : MOT.lc + (l - MOT.lc) / (1 + (l - MOT.lc) / MOT.ls);
// mando de campo por clube: quanto o clube rendeu a mais em casa do que fora no campeonato (parte dos pontos feita
// em casa, comparada à média da liga e puxada pela metade para a média). 1 = vantagem média; clubes sem o dado ficam em 1.
// Multiplica a vantagem do mandante e divide a do visitante.
// (MANDO: vem do conjunto de dados, em src/data)
export const mandoDe = (s: Sigla) => MANDO[s] ?? 1;
// médias de gols sem teto (o teto vem depois da estratégia, em mediasGols)
export function lambdas(iH: Indices, iA: Indices, neutro: boolean, mando = 1): [number, number] {
  const ch = neutro ? 1 : MOT.casa * mando, cf = neutro ? 1 : MOT.fora / mando;
  return [MOT.base * ch * Math.pow(iH.att / iA.def, MOT.k), MOT.base * cf * Math.pow(iA.att / iH.def, MOT.k)];
}
export function probs(lh: number, la: number): [number, number, number] {
  const pm = (l: number) => { const o: number[] = []; let t = Math.exp(-l); for (let k = 0; k < 11; k++) { o.push(t); t = t * l / (k + 1); } return o; };
  const a = pm(lh), b = pm(la); let v = 0, e = 0, d = 0;
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const x = a[i] * b[j]; if (i > j) v += x; else if (i === j) e += x; else d += x; }
  const t = v + e + d; return [v / t, e / t, d / t];
}
// quem marca e quem dá o passe: posição, força e características. Gols: atacantes ~55%, meio-campistas ~34% e defensores
// ~11% (o meio-campista marca três vezes mais que o defensor; zagueiro, quase só de cabeça ou de perto, na bola parada).
// Assistências: meio ~42%, ataque ~37%, defesa ~20%; no meio-campo, o overall pesa mais na assistência (expAst) e, de 75 para
// cima, vale como parte de Fin e Pas (pisoM): um meia 85+ faz uns 5 a 7 gols e 5 a 7 assistências por temporada. Fin multiplica a chance de marcar de meias e
// atacantes, Cab a dos defensores, Pas a de dar assistência e Dri ajuda um pouco nas duas.
export const HAB = {"golSetor": {"G": 0.02, "D": 0.8, "M": 1.75, "A": 6.94}, "astSetor": {"G": 0.1, "D": 0.65, "M": 1.2, "A": 4.23}, "expGol": {"G": 3, "D": 3, "M": 3, "A": 3}, "expAst": {"G": 2, "D": 2, "M": 3, "A": 2}, "pisoM": {"gol": [75, 0.08], "ast": [75, 0.15]}, "gol": {"Fin": {"D": 1.5, "M": 2.0, "A": 1.5}, "Cab": {"D": 2.6, "M": 1.3, "A": 1.3}, "Dri": {"D": 1.1, "M": 1.2, "A": 1.1}}, "ast": {"Pas": {"D": 3.5, "M": 3, "A": 2}, "Dri": {"D": 1.4, "M": 1.3, "A": 1.2}}};
export const multHab = (p: {hab?: string[] | null; s: Setor}, tab: TabHab) => { let k = 1; for (const h of p.hab || []) k *= tab[h]?.[p.s] ?? 1; return k; };
// meio-campista de overall alto pesa no jogo mesmo sem Fin ou Pas: a partir de um overall, conta como se tivesse parte da
// característica (o que for maior: a característica ou o overall); os que já têm Fin/Pas não ganham mais por isso
export const multM = (p: Jogador, tab: TabHab, k: "gol" | "ast") => { const m = multHab(p, tab); if (p.s !== "M") return m; const [a, x] = HAB.pisoM[k]; return Math.max(m, 1 + Math.max(0, fe(p) - a) * x); };
export function sortear(ps: {id: Id}[], w: number[]): Id {
  let r = rng() * w.reduce((x, y) => x + y, 0);
  for (let i = 0; i < ps.length; i++) { r -= w[i]; if (r <= 0) return ps[i].id; }
  return ps[ps.length - 1].id;
}
export function marcador(G: Jogo, ids: Id[], gol?: Id | null) {
  const ps = ids.map(id => G.P[id]);
  return sortear(ps, ps.map(p => (p.id === gol ? HAB.golSetor.G : HAB.golSetor[p.s]) * Math.pow(fe(p) / 70, HAB.expGol[p.id === gol ? "G" : p.s]) * (p.id === gol ? 1 : multM(p, HAB.gol, "gol"))));
}
// cerca de 2 em cada 3 gols têm assistência (no futebol profissional, cerca de 0,68 por gol); quem marcou não dá o passe para si
export function assistente(G: Jogo, ids: Id[], autor: Id, gol?: Id | null) {
  if (rng() >= MOT.pAssist) return null;
  const ps = ids.filter(id => id !== autor).map(id => G.P[id]);
  if (!ps.length) return null;
  return sortear(ps, ps.map(p => (p.id === gol ? HAB.astSetor.G : HAB.astSetor[p.s]) * Math.pow(fe(p) / 70, HAB.expAst[p.id === gol ? "G" : p.s]) * (p.id === gol ? 1 : multM(p, HAB.ast, "ast"))));
}
