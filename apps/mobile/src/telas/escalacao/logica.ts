// Contas da aba Escalação que a versão web faz na própria tela (pEsc, folegoHTML e statsLinha em painel.js, previa em
// render.js, cobradoresHTML em resumos.js), tipadas e com o mesmo resultado. Só leem o jogo.
import {MOT, compAtual, escalarAuto, faixaDe, faixaSobe, idadeEm, indices, lesionado, mandoDe, probs, semanasFora, suspenso} from "@jogo/motor/engine/nucleo";
import {EST, GASTO_POS, estDe, estInicialIA, mediasGols, multEst, type TimePrevia} from "@jogo/motor/engine/estrategia";
import {escUsuario} from "@jogo/motor/engine/rodada";
import {fGasto, jogosTemp} from "@jogo/motor/engine/financas";
import {equilibrarClassico, notaBatedor} from "@jogo/motor/engine/lances";
import {ultimaTemp} from "@jogo/motor/engine/entressafra";
import {anoBase, insatisfeito} from "@jogo/motor/engine/mercado";
import {capitaoAuto} from "@jogo/motor/engine/partida";
import type {ProximoJogo} from "@jogo/motor/engine/temporada";
import {faltaTxt} from "@jogo/motor/comandos";
import {formacaoDe, pct100} from "@jogo/motor/consultas";
import type {Estrategia, Id, Jogador, Jogo, PorId, Sigla} from "@jogo/motor/tipos";

/** o que cada estratégia faz (embaixo dos seletores) */
export const DESC_EST: Record<Estrategia, string> = {
  equilibrado: "Equilibrado: o time joga no seu nível normal, sem se expor nem cansar a mais.",
  ataque: "Ataque total: mais gols a favor, ideal para buscar o resultado.",
  retranca: "Retranca: sofre menos gols, ideal para segurar o placar ou um empate contra um time mais forte.",
  posse: "Posse de bola: controla o jogo e cansa menos, ainda melhor com o meio-campo superior."};

/** prévia do próximo jogo: a estratégia de cada lado (a sua e a que o adversário deve usar) e as chances do seu time
 * (vitória, empate, derrota, em % que somam 100). As chances contam o fôlego médio que cada estratégia deixa ao longo do
 * jogo (o ataque total cansa mais, a posse menos) e, com ele, o duelo de fôlego do ataque total e da retranca */
export function previaJogo(G: Jogo, px: ProximoJogo): {est: [Estrategia, Estrategia]; q: number[]} {
  const ids = (s: Sigla) => s === G.clube ? escUsuario(G).ids : escalarAuto(G, s, "4-4-2");
  const Lh: TimePrevia = {on: ids(px.h)}, La: TimePrevia = {on: ids(px.a)};
  Lh.est = px.h === G.clube ? estDe(G) : estInicialIA(G, Lh, La, true);
  La.est = px.a === G.clube ? estDe(G) : estInicialIA(G, La, Lh, false);
  for (const L of [Lh, La]) {
    const en: PorId<number> = L.en = {};
    for (const id of L.on) { const s = G.P[id].s; if (s !== "G") en[id] = 100 - (MOT.gasto * EST[estDe(L)].gasto * GASTO_POS[s] * fGasto(G, L === Lh ? px.h : px.a) * 45.5 - MOT.intervalo / 2); }
  }
  let mg = mediasGols(indices(G, Lh.on, null, Lh.en), indices(G, La.on, null, La.en), multEst(G, Lh, La), !!px.neutro, mandoDe(px.h));
  if (px.cl) mg = equilibrarClassico(...mg);
  const [v, e, d] = probs(...mg);
  return {est: [estDe(Lh), estDe(La)], q: pct100(px.h === G.clube ? [v, e, d] : [d, e, v])};
}

/** a linha de baixo da prancheta: "11 de 11 · 4-4-2" (e o que falta para o mínimo); ok quando o time está completo */
export function situacaoEsc(G: Jogo): {txt: string; ok: boolean} {
  const n = G.esc.length, faltas = faltaTxt(G, G.esc);
  return {txt: `${n} de 11 · ${n ? formacaoDe(G, G.esc) : "–"}${faltas ? ` · ainda precisa de ${faltas}` : ""}`,
    ok: n === 11 && G.esc.filter(id => G.P[id].s === "G").length === 1 && !faltas};
}

/** cobradores de pênalti e falta possíveis: os titulares de linha, do melhor batedor ao pior (o primeiro é o automático) */
export const batedores = (G: Jogo): Id[] => G.esc.filter(id => G.P[id] && G.P[id].s !== "G").sort((x, y) => notaBatedor(G.P[y]) - notaBatedor(G.P[x]));
/** os titulares e o capitão automático entre eles */
export function titulares(G: Jogo): {xi: Id[]; capAuto: Id | null} {
  const xi = G.esc.filter(id => G.P[id]);
  return {xi, capAuto: xi.length ? capitaoAuto(G, xi) : null};
}

/** detalhes da linha do jogador, o mais importante primeiro (o fim pode ser cortado): lesão ou suspensão, último ano,
 * empréstimo, salário baixo, idade, potencial (de quem ainda cresce) e características */
export function infoJogador(G: Jogo, p: Jogador): string {
  const naCopaJa = compAtual() === "copa";
  const st = lesionado(p) ? `Lesionado (${semanasFora(p)} sem.)` : suspenso(p) ? (naCopaJa ? "Suspenso na Copa" : "Suspenso") : (naCopaJa ? p.sus : p.ksus) ? (naCopaJa ? "suspenso no campeonato" : "suspenso na Copa") : "";
  const idade = idadeEm(p, anoBase(G)), promessa = idade != null && idade <= MOT.cresceAte && p.pot >= p.ce + 3;
  return [st, ultimaTemp(G, p) ? "última temporada" : "", p.ep ? "emprestado" : "", insatisfeito(G, p) && !p.ep ? "salário baixo" : "",
    idade != null ? idade + " anos" : "", promessa ? `pot. ${p.pot}` : "", p.hab.join("/")].filter(Boolean).join(" · ");
}

/** faixa da forma (o mínimo e o máximo que a força pode ter no jogo) e a seta de alta ou baixa em relação à força da temporada */
export function faixaForma(G: Jogo, p: Jogador): {lo: number; hi: number; seta: "up" | "dn" | null} {
  const fx = faixaDe(p, anoBase(G));
  return {lo: Math.max(1, Math.round(p.ce - fx)), hi: Math.min(99, Math.round(p.ce + faixaSobe(p, anoBase(G)))), seta: p.fx > p.ce + 1 ? "up" : p.fx < p.ce - 1 ? "dn" : null};
}

/** fôlego para o próximo jogo: 100 descansado; menos, quem jogou há pouco e tem outro jogo na mesma semana. Goleiro não
 * cansa (null). Nível: ok (100), md (90 ou mais), bx (menos) */
export function folego(p: Jogador): {f: number; nv: "ok" | "md" | "bx"} | null {
  if (p.s === "G") return null;
  const f = 100 - (p.dg || 0);
  return {f, nv: f >= 100 ? "ok" : f >= 90 ? "md" : "bx"};
}

/** números da temporada inteira (campeonato e Copa): jogos, gols, assistências e cartões */
export function numerosTemp(p: Jogador) {
  return {j: jogosTemp(p), g: (p.g || 0) + (p.kg || 0), as: (p.as || 0) + (p.ka || 0), ca: (p.ca || 0) + (p.kam || 0), cv: (p.cv || 0) + (p.kvm || 0)};
}
