// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES} from "../data/base.ts";
import {idadeEm} from "./nucleo.ts";
import {naSerieC, serieDe} from "./temporada.ts";
import {ECO, LIVRE, anoBase, capEstadio, capOriginal, cotaTV, porte, r1, r5, receitaEst, salMercado} from "./mercado.ts";
import {mapaElencos} from "./negociacao.ts";
import type {LugarElenco} from "./negociacao.ts";
import {apertado} from "./ia-mercado.ts";
import {reais} from "./propostas.ts";
import {patBase} from "./patrocinio.ts";
import type {AreaInv, Investimentos, Jogador, Jogo, PorClube, Resposta, Sigla} from "../tipos.ts";

/** uma estrutura do clube: [chave, nome, custo da manutenção (R$ mi por porte da torcida), artigo ("do"/"da")] */
export type Estrutura = [k: string, nome: string, custo: number, art: string];

// ---------- custos do clube e manutenção das estruturas ----------
// custos de operação (funcionários, viagens, concentração, departamento médico): uma parte da receita de TV, patrocínio e
// bilheteria, maior nos clubes de torcida grande (estrutura maior), paga a cada rodada
// (na Série C o clube não joga: sem bilheteria)
export const bilheteriaEst = (G: Jogo, s: Sigla): number => { const t = porte(s), d = serieDe(G, s); return d === "C" ? 0 : 19 * Math.min(capEstadio(s, G), ECO.estadio[t] * 0.55) * ECO.ingresso[t] * (d === "B" ? 0.7 : 1) / 1e6; };
export const custoClube = (G: Jogo, s: Sigla): number => r1(ECO.custo[porte(s)] * (cotaTV(G, s) + (G.pv?.[s] ?? patBase(G, s)) + bilheteriaEst(G, s)) + custoInv(G, s));
// ---------- investimentos no clube ----------
// estádio: ampliações de 5.000 lugares, até 100.000; R$ 2 mi por mil lugares, prontas no começo da próxima temporada (feitas na
// pré-temporada, valem já para a rodada 1); cada mil lugares a mais custa R$ 80 mil por temporada e a manutenção do estádio cresce
// junto com ele. Categoria de base e comissão técnica: 5 níveis, cada um mais caro, e mais custo do clube por temporada.
// Base: jovens revelados com mais força e potencial (e mais joias; a partir do nível 3, um jovem a mais por ano).
// Comissão técnica (preparação física e departamento médico): a cada nível, 4% menos cansaço no jogo e 6% menos desgaste de quem
// joga duas vezes na semana, 7% menos lesões e 6% menos tempo de recuperação
export const INV = {est: {passo: 5000, max: 100000, porMil: 2, anualMil: 0.08}, base: {nome: "Categoria de base", custo: [6, 9, 13, 18, 24], anual: 0.8},
  com: {nome: "Comissão técnica", custo: [5, 8, 12, 17, 23], anual: 1}, niveis: 5};
export const nivelInv = (G: Jogo, s: Sigla, k: AreaInv): number => G?.inv?.[s]?.[k] || 0;
export const custoInv = (G: Jogo, s: Sigla): number => { const v = G?.inv?.[s]; return v ? r1((v.base || 0) * INV.base.anual + (v.com || 0) * INV.com.anual + Math.max(0, (v.cap || 0) - capOriginal(s)) / 1000 * INV.est.anualMil) : 0; };
export const fGasto = (G: Jogo, s: Sigla): number => 1 - 0.04 * nivelInv(G, s, "com"), fDesg = (G: Jogo, s: Sigla): number => 1 - 0.06 * nivelInv(G, s, "com");
export const fLesao = (G: Jogo, s: Sigla): number => 1 - 0.07 * nivelInv(G, s, "com"), fRecup = (G: Jogo, s: Sigla): number => 1 - 0.06 * nivelInv(G, s, "com");
export const obraDe = (G: Jogo, s: Sigla): number => (G.obras || []).filter(o => o.s === s).reduce((a, o) => Math.max(a, o.cap), 0);
// o seu clube investe (o custo sai do caixa na hora)
export function investir(G: Jogo, k: AreaInv | "est"): Resposta {
  const s = G.clube, cx = G.cx[s] ?? 0, v = ((G.inv ||= {})[s] ||= {});
  if (k === "est") {
    const atual = Math.max(capEstadio(s, G), obraDe(G, s)), nova = Math.min(INV.est.max, atual + INV.est.passo), custo = r1((nova - atual) / 1000 * INV.est.porMil);
    if (atual >= INV.est.max) return {erro: `O estádio já chegou ao limite de ${INV.est.max.toLocaleString("pt-BR")} lugares.`};
    if (custo > cx) return {erro: `Falta caixa: a ampliação custa ${reais(custo)} e o caixa tem ${reais(cx)}.`};
    G.cx[s] = r1(cx - custo); G.bal.inv = r1((G.bal.inv || 0) + custo);
    G.obras = (G.obras || []).filter(o => o.s !== s).concat([{s, cap: nova, t: G.temp + 1}]);
    return {ok: true, msg: `Ampliação contratada (${reais(custo)}): o estádio vai a ${nova.toLocaleString("pt-BR")} lugares, pronto para a temporada ${G.temp + 1}.`};
  }
  const I = INV[k], n = v[k] || 0;
  if (n >= INV.niveis) return {erro: `${I.nome} já está no nível máximo.`};
  if (I.custo[n] > cx) return {erro: `Falta caixa: o nível ${n + 1} custa ${reais(I.custo[n])} e o caixa tem ${reais(cx)}.`};
  G.cx[s] = r1(cx - I.custo[n]); G.bal.inv = r1((G.bal.inv || 0) + I.custo[n]); v[k] = n + 1;
  return {ok: true, msg: `${I.nome} no nível ${n + 1} (${reais(I.custo[n])}): os custos do clube sobem ${reais(I.anual)} por temporada.`};
}
// obras prontas na virada de temporada
export function aplicarObras(G: Jogo, t: number): string {
  const prontas = (G.obras || []).filter(o => o.t <= t), meu = prontas.find(o => o.s === G.clube);
  for (const o of prontas) ((G.inv ||= {})[o.s] ||= {}).cap = o.cap;
  G.obras = (G.obras || []).filter(o => o.t > t);
  return meu ? `Estádio ampliado: agora com ${meu.cap.toLocaleString("pt-BR")} lugares.` : "";
}
// clubes da IA com caixa sobrando investem: comissão técnica, estádio (quando a procura passa da capacidade); o resto fica para reforços
export function investirIA(G: Jogo, s: Sigla, verba: number): void {
  const v: Investimentos = {...(G.inv?.[s] || {})}; let gasto = 0;
  for (let k = 0; k < 3; k++) {
    const cap = capEstadio(s, G), op: [k: "com" | "est", custo: number][] = [];
    if ((v.com || 0) < INV.niveis) op.push(["com", INV.com.custo[v.com || 0]]);
    if (cap < INV.est.max && ECO.estadio[porte(s)] * 1.25 > cap + 4000) op.push(["est", r1(INV.est.passo / 1000 * INV.est.porMil)]);
    const x = op.find(o => gasto + o[1] <= verba); if (!x) break;
    if (x[0] === "est") v.cap = Math.min(INV.est.max, cap + INV.est.passo); else v.com = (v.com || 0) + 1;
    gasto += x[1];
  }
  if (gasto) { (G.inv ||= {})[s] = v; G.cx[s] = r1((G.cx[s] ?? 0) - gasto); }
}
// estruturas: cada uma passa por manutenção a cada 3 temporadas, em rodízio (uma por temporada), paga no começo da temporada
export const ESTRUT: Estrutura[] = [["ct", "centro de treinamento", 2.2, "do"], ["est", "estádio", 1.8, "do"], ["base", "categoria de base", 1, "da"]];
export const somaLetras = (s: string): number => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
export const estrutDoAno = (s: Sigla, t: number): number => ESTRUT.findIndex((e, k) => (somaLetras(s) + k) % 3 === t % 3);
export const custoManut = (G: Jogo, s: Sigla, k: number): number => r1(ESTRUT[k][2] * porte(s) * (serieDe(G, s) !== "A" ? 0.6 : 1) * (ESTRUT[k][0] === "est" ? capEstadio(s, G) / capOriginal(s) : 1));
export const manutMedia = (G: Jogo, s: Sigla): number => ESTRUT.reduce((a, e, k) => a + custoManut(G, s, k), 0) / 3;
// clubes da IA com caixa acima de 1,1 temporada de receita: metade do excesso pode ir para investimentos (comissão técnica e
// estádio) e 10% somem em obras gerais; o resto fica no caixa para as contratações de peso
export function cobrarManutencao(G: Jogo, t: number): string {
  let meu = "";
  for (const s of G.div.A.concat(G.div.B, naSerieC(G))) {
    const k = estrutDoAno(s, t), v = custoManut(G, s, k), exc = s === G.clube ? 0 : (G.cx[s] ?? 0) - 1.1 * receitaEst(G, s);
    G.cx[s] = r1((G.cx[s] ?? 0) - v - (exc > 0 ? 0.1 * exc : 0));
    if (exc > 0) investirIA(G, s, 0.5 * exc);
    if (s === G.clube) { G.bal.man = r1((G.bal.man || 0) + v); meu = `Manutenção ${ESTRUT[k][3]} ${ESTRUT[k][1]}: ${reais(v)}.`; }
  }
  return meu;
}
// ---------- salário que cada clube paga ----------
// a média de mercado pela força; clube de torcida grande (e com muito caixa) paga acima para segurar os seus, principalmente
// os destaques e os titulares; clube pequeno paga um pouco abaixo
export const fatorSal = (G: Jogo, s: Sigla): number => { const r = (G.cx?.[s] ?? 0) / Math.max(1, receitaEst(G, s)); return 1 + 0.05 * (porte(s) - 3) + (r > 1.5 ? 0.1 : r > 1 ? 0.05 : 0); };
export const salClube = (G: Jogo, s: Sigla, p: Jogador, e?: Pick<LugarElenco, "tit" | "chave"> | null, k: number = fatorSal(G, s)): number => r5(salMercado(G, p) * (k + (e?.chave ? 0.1 : e?.tit ? 0.04 : 0)));
// pré-temporada: os clubes da IA fora do aperto sobem o salário dos titulares e destaques que ganham menos do que pagariam
export function segurarDestaques(G: Jogo): void {
  const M = mapaElencos(G), ks: PorClube<number> = {}, ap: PorClube<boolean> = {};
  for (const p of G.P) {
    if (p.c === LIVRE || !CLUBES[p.c] || p.c === G.clube || p.ep || G.div.C?.includes(p.c)) continue;  // na Série C, ninguém segura
    const e = M.get(p.id); if (!e || !(e.tit || e.chave) || (ap[p.c] ??= apertado(G, p.c))) continue;
    const alvo = salClube(G, p.c, p, e, ks[p.c] ??= fatorSal(G, p.c)); if ((p.sal || 0) < alvo) p.sal = alvo;
  }
}
// ---------- tempo de jogo ----------
// participação no campeonato: jogos dele sobre os do clube (conta a partir de 8 jogos; na pré-temporada, a temporada passada)
export const jogosTemp = (p: Jogador): number => (p.j || 0) + (p.kj || 0);  // jogos da temporada: campeonato (e playoff) e Copa
export const participacao = (G: Jogo, p: Jogador): number | null => { const n = (G.camp?.length || 0) + (G.kj?.[p.c] || 0); return n >= 8 ? Math.min(1, jogosTemp(p) / n) : null; };
// sem espaço: jogou menos de 35% dos jogos, entre 20 e 32 anos. Pede mais para renovar; abaixo de 15%, pode preferir sair
export const semEspaco = (G: Jogo, p: Jogador): boolean => { const x = participacao(G, p), i = idadeEm(p, anoBase(G)) ?? 27; return x != null && x < 0.35 && i >= 20 && i <= 32; };
export const quaseNaoJoga = (G: Jogo, p: Jogador): boolean => semEspaco(G, p) && participacao(G, p)! < 0.15;  // semEspaco: participação não é null
// ritmo de crescimento dos jovens pelos jogos na temporada: 15 ou mais, 30% a mais; menos de 5, 30% a menos
export const ritmoJogos = (j: number): number => j >= 15 ? 1.3 : j >= 5 ? 1 : 0.7;
