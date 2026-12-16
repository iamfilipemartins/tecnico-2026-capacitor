// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {ESTADIOS, TORCIDA} from "@dados";
import {CLUBES} from "../data/base.ts";
import {doClube, idadeEm, rng} from "./nucleo.ts";
import {naSerieC, serieDe} from "./temporada.ts";
import {clamp} from "./entressafra.ts";
import {bilheteriaEst, custoClube, fatorSal, manutMedia, salClube} from "./financas.ts";
import {patBase} from "./patrocinio.ts";
import type {Balanco, Id, Jogador, Jogo, PorClube, PorSetor, Sigla} from "../tipos.ts";

// ---------- mercado: dinheiro dos clubes, contratos, salários e transferências (no lugar do draft) ----------
// valores em R$ milhões (caixa, cotas, prêmios, transferências) e salários em R$ mil por mês
export const LIVRE = "LIV";  // jogador sem clube (agente livre)
export const BASE_C = "BAS";  // jogador na categoria de base do seu time (renasceu nele): fora do elenco e do mercado
// porte da torcida (1 a 5): estádio, ingresso e cota de TV
// (TORCIDA: vem do conjunto de dados, em src/data)
export const porte = (s: Sigla): number => TORCIDA[s] || 2;
// estádio de cada clube e a capacidade real (temporada 2026); o público é limitado por ela
// (ESTADIOS: vem do conjunto de dados, em src/data)
export const capOriginal = (s: Sigla): number => ESTADIOS[s]?.[1] ?? 20000;
export const capEstadio = (s: Sigla, G: Jogo): number => G?.inv?.[s]?.cap || capOriginal(s);  // com as ampliações feitas (investimentos)
export const ECO = {
  // TV por temporada, pelo porte (na B, os clubes de torcida grande recebem mais; na C, fora das competições, metade da B)
  cota: {A: [0, 37, 39, 42, 46, 57], B: [0, 7, 8, 12, 18, 26], C: [0, 4, 4, 6, 9, 13]},
  caixa0: {A: [0, 15, 20, 30, 45, 60], B: [0, 6, 8, 10, 12, 15], C: [0, 4, 5, 6, 8, 10]},
  // premiação do campeonato pela posição (mais equilibrada) e bônus de acesso
  premioA: [36, 32, 29, 27, 25, 23, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 10, 9, 8, 7],
  premioB: [10, 9, 8, 7, 6, 6, 5, 5, 5, 4, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2], acesso: 10,
  // Copa: prêmio pela fase em que o time caiu (1ª fase, 2ª fase, oitavas, quartas, semifinal); vice 25 e campeão 40
  copa: [0.5, 1, 2, 4, 8], copaVice: 25, copaCampeao: 40,
  // público que o clube leva com o estádio em dia de interesse normal (cresce em jogo grande), pelo porte da torcida; o estádio de
  // cada um (ESTADIOS, capacidade real) limita
  estadio: [0, 14000, 24000, 40000, 55000, 72000], ingresso: [0, 30, 35, 45, 55, 60],
  janela: [14, 24],  // janela do meio da temporada: antes das rodadas 15 a 25
  dias: 10, max: 45, min: 20, minSetor: {G: 2, D: 6, M: 6, A: 4}, alvoSetor: {G: 3, D: 10, M: 10, A: 7},
  multa: 3,  // dispensar: meses de salário
  // custos de operação por temporada, em parte da receita (TV, patrocínio e bilheteria), pelo porte da torcida
  custo: [0, 0.1, 0.12, 0.14, 0.16, 0.2]
};
export const r5 = (x: number): number => Math.max(5, Math.round(x / 5) * 5), r1 = (x: number): number => Math.round(x * 10) / 10;
// ano de referência dos contratos: na pré-temporada já vale a temporada que vai começar
export const anoBase = (G: Jogo): number => G.fase === "mercado" || G.fase === "fim" ? G.temp + 1 : G.temp;
// salário de mercado (R$ mil por mês): cresce com a força; jovem ganha menos, veterano um pouco menos
export function salMercado(G: Jogo, p: Jogador): number {
  const i = idadeEm(p, anoBase(G)) ?? 27, k = i <= 21 ? (p.ce >= 80 ? 0.9 : 0.6) : i >= 33 ? 0.85 : 1;
  return Math.max(10, r5(50 * Math.exp((p.ce - 60) * 0.1) * k));
}
// valor de mercado (R$ mi): força, idade (jovem com potencial vale mais) e tempo de contrato
export function valorDe(G: Jogo, p: Jogador): number {
  if (p.c === LIVRE) return 0;
  const i = idadeEm(p, anoBase(G)) ?? 27, anos = (p.ct ?? anoBase(G) + 2) - anoBase(G);
  const ki = i <= 23 ? 1 + clamp((p.pot - p.ce) * 0.04, 0, 0.6) : i <= 29 ? 1 : i <= 31 ? 0.75 : i <= 33 ? 0.55 : 0.35;
  const kc = anos <= 0 ? 0.6 : anos === 1 ? 0.85 : 1, kf = p.apo != null && p.apo === anoBase(G) ? 0.5 : 1;  // última temporada da carreira: vale metade
  return Math.max(0.1, r1(2.5 * Math.exp((p.ce - 70) * 0.15) * ki * kc * kf));
}
// salário baixo (menos de 70% do mercado): o jogador fica insatisfeito, cai um pouco de fase e ouve propostas
export const insatisfeito = (G: Jogo, p: Jogador): boolean => p.c !== LIVRE && p.sal != null && p.sal < 0.7 * salMercado(G, p);
// duração do contrato de quem chega, pela idade: até 23 anos, 4 temporadas; até 29, 3; até 32, 2; depois, 1
export function anosContrato(G: Jogo, p: Jogador): number { const i = idadeEm(p, anoBase(G)) ?? 27; return i <= 23 ? 4 : i <= 29 ? 3 : i <= 32 ? 2 : 1; }
// na renovação o jogador pede o salário de mercado; quem ganha acima dele aceita no máximo 20% a menos
export const salRenovacao = (G: Jogo, p: Jogador): number => Math.max(salMercado(G, p), r5((p.sal || 0) * 0.8));
// último ano de contrato (na pré-temporada, o da temporada que vai começar)
export const ultimoAno = (G: Jogo, p: Jogador): boolean => p.c !== LIVRE && p.ct != null && p.ct <= (G.fase === "mercado" ? G.temp + 1 : G.temp);
// contratos e salários de quem ainda não tem (jogo novo ou jogo salvo de antes do mercado)
export function iniciarContratos(G: Jogo): void {
  const ks: PorClube<number> = {};
  for (const p of G.P) {
    // sem clube ou na categoria de base do seu time (renasceu nele): sem contrato
    if (p.c === LIVRE || p.c === BASE_C || (p.ct != null && p.sal != null)) continue;
    const i = idadeEm(p, G.temp) ?? 27, u = rng(), a = i <= 23 ? 1 + Math.floor(u * 4) : i <= 29 ? (u < 0.1 ? 0 : u < 0.4 ? 1 : u < 0.7 ? 2 : 3) : i <= 32 ? (u < 0.2 ? 0 : u < 0.6 ? 1 : 2) : (u < 0.35 ? 0 : 1);
    p.ct = (["fim", "draft", "mercado"].includes(G.fase) ? G.temp + 1 : G.temp) + a; p.sal = r5((CLUBES[p.c] ? salClube(G, p.c, p, null, ks[p.c] ??= fatorSal(G, p.c)) : salMercado(G, p)) * (0.9 + 0.3 * rng()));
  }
  G.cx ||= {};
  for (const d of ["A", "B"] as const) for (const s of G.div[d]) G.cx[s] ??= ECO.caixa0[d][porte(s)];
  for (const s of naSerieC(G)) G.cx[s] ??= ECO.caixa0.C[porte(s)];
  G.ofertas ||= []; G.transf ||= []; G.bal ||= novoBalanco(); G.neg ||= []; G.lst ||= [];
  for (const o of G.ofertas) { o.st ||= "nova"; o.max ??= r1(o.v * 1.15); }
}
export const novoBalanco = (): Balanco => ({tv: 0, pat: 0, bil: 0, prem: 0, vend: 0, comp: 0, sal: 0, cus: 0, man: 0, inv: 0});
// jogadores consagrados (28 anos ou mais e força alta) ganham um pouco de força, uma vez: +1 a partir de 82, +2 a partir de 86
export function consagrar(G: Jogo): void {
  if (G.fama) return; G.fama = 1;
  for (const p of G.P) {
    const i = idadeEm(p, G.temp); if (i == null || i < 28 || p.ce < 82) continue;
    const b = p.ce >= 86 ? 2 : 1;
    p.ce = clamp(p.ce + b, 20, 97); p.fx += b; p.f = Math.round(clamp(p.fx, 1, 99)); p.mx = Math.max(p.mx ?? p.ce, p.ce); p.pot = Math.max(p.pot, Math.round(p.ce));
  }
}
export const elencoDe = (G: Jogo, s: Sigla): Jogador[] => doClube(G, s).slice();
// números de camisa de cada setor, para quem fica sem o preferido
export const NUM_SETOR: PorSetor<number[]> = {G: [1, 12, 23, 31, 40, 41, 42, 44], D: [2, 3, 4, 6, 13, 14, 16, 22, 24, 26, 34, 36], M: [5, 8, 10, 15, 17, 18, 20, 21, 25, 28, 30, 35], A: [7, 9, 11, 19, 27, 29, 32, 37, 38, 39]};
export function numerarClube(G: Jogo, s: Sigla, tudo: boolean): void {
  const el = elencoDe(G, s), usados = new Set<number>(), fixos = new Set<Id>();
  if (!tudo) for (const p of el.slice().sort((a, b) => b.ce - a.ce)) if (p.camC === s && p.cam && !usados.has(p.cam)) { usados.add(p.cam); fixos.add(p.id); }
  // primeiro o número preferido, por ordem de overall; depois quem ficou sem, com um número livre do setor que não seja
  // o preferido de outro do elenco
  const pref = (p: Jogador): number | null => { const n = parseInt(p.num, 10); return n >= 1 && n <= 99 ? n : null; }, ord = el.filter(p => !fixos.has(p.id)).sort((a, b) => b.ce - a.ce), falta: Jogador[] = [];
  const desejados = new Set(el.map(pref).filter(n => n != null));
  for (const p of ord) { const n = pref(p); if (n != null && !usados.has(n)) { p.cam = n; p.camC = s; usados.add(n); } else falta.push(p); }
  for (const p of falta) {
    const livre = (x: number): boolean => !usados.has(x) && !desejados.has(x);
    let n = NUM_SETOR[p.s].find(livre);
    for (let k = 2; n == null && k <= 99; k++) if (livre(k)) n = k;
    for (let k = 1; n == null && k <= 99; k++) if (!usados.has(k)) n = k;
    p.cam = n; p.camC = s; usados.add(n!);  // sempre acha: são no máximo 45 no elenco
  }
}
export const numerarTodos = (G: Jogo, tudo: boolean): void => { for (const s of G.div.A.concat(G.div.B, naSerieC(G))) numerarClube(G, s, tudo); };
export const contaSetor = (G: Jogo, s: Sigla): PorSetor => { const c = {G: 0, D: 0, M: 0, A: 0}; for (const p of doClube(G, s)) c[p.s]++; return c; };
export const folhaMes = (G: Jogo, s: Sigla): number => doClube(G, s).reduce((a, p) => a + (p.sal || 0), 0);  // R$ mil por mês
export const cotaTV = (G: Jogo, s: Sigla): number => ECO.cota[serieDe(G, s)][porte(s)];
// receita esperada por temporada (TV, patrocínio, bilheteria e um pouco de prêmio), já sem os custos do clube e a
// manutenção média das estruturas: o que sobra para a folha (limite da IA)
export const receitaEst = (G: Jogo, s: Sigla): number => { const d = serieDe(G, s); return cotaTV(G, s) + (G.pv?.[s] ?? patBase(G, s)) + bilheteriaEst(G, s) + (d === "A" ? 15 : d === "B" ? 4 : 0) - custoClube(G, s) - manutMedia(G, s); };
// titular: entre os melhores do setor no time-base (4-4-2 e um a mais)
export function titularDe(G: Jogo, p: Jogador): boolean {
  const q = {G: 1, D: 5, M: 5, A: 3}[p.s], melhores = doClube(G, p.c).filter(x => x.s === p.s).sort((a, b) => b.ce - a.ce).slice(0, q);
  return melhores.includes(p);
}
