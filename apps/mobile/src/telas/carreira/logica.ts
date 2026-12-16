// Contas da aba Carreira que a versão web faz na tela (diretoria.js, painel.js e campanha.js), sem desenho: o estado de
// cada meta da diretoria, os destaques do time, o histórico do clube, o gráfico da campanha e a leitura do CSV de elencos
import {NOMES} from "@dados";
import {CLUBES, POS_STD, habDe} from "@jogo/motor/data/base";
import {posAtual} from "@jogo/motor/engine/diretoria";
import {reais} from "@jogo/motor/engine/propostas";
import {naFase} from "@jogo/motor/engine/premios";
import {elenco} from "@jogo/motor/engine/nucleo";
import {jogosTemp} from "@jogo/motor/engine/financas";
import {artC} from "@jogo/motor/engine/pretemporada";
import type {Diretoria, Div, JogadorBase, Jogador, Jogo, JogoCampanha, Resumo, Setor} from "@jogo/motor/tipos";

// ---------- diretoria ----------
/** estado de uma meta: ok (cumprida ou no caminho), md (zona do playoff), no (fora), "" (em aberto) e o texto */
export type EstadoMeta = ["ok" | "md" | "no" | "", string];
/** como está cada meta hoje (versão web: metaStatus) */
export function metaStatus(G: Jogo, D: Diretoria): {liga: EstadoMeta; copa: EstadoMeta | null; fin: EstadoMeta} {
  const pos = posAtual(G, G.clube), jogou = (G.tab?.[G.clube]?.j || 0) > 0, C = G.copa;
  const liga: EstadoMeta = !jogou ? ["", "a começar"] : D.liga.pos ? [pos <= D.liga.pos ? "ok" : "no", `hoje ${pos}º`]
    : [pos <= 2 ? "ok" : pos <= 6 ? "md" : "no", `hoje ${pos}º${pos <= 2 ? " (acesso direto)" : pos <= 6 ? " (zona do playoff)" : ""}`];
  let copa: EstadoMeta | null = null;
  if (D.copa && C) {
    const fases = C.res.filter(r => r.jogos.some(j => j.h === G.clube || j.a === G.clube)), ult = fases[fases.length - 1], max = ult ? ult.fase : -1;
    const caiu = !!ult && !(() => { const j = ult.jogos.find(j => j.h === G.clube || j.a === G.clube)!; return (j.h === G.clube) === (j.gh > j.ga || (j.gh === j.ga && j.pen?.v === "h")); })();
    const chegou = C.campeao === G.clube || (caiu ? max >= D.copa.fase : max + 1 >= D.copa.fase);
    copa = chegou ? ["ok", C.campeao === G.clube ? "campeão" : "meta cumprida"] : caiu ? ["no", `caiu ${naFase(max)}`] : ["", "em disputa"];
  }
  const cx = G.cx[G.clube] ?? 0;
  return {liga, copa, fin: [cx >= 0 ? "ok" : "no", `caixa de ${reais(cx)}`]};
}
/** nível da confiança (a cor do número e da barra) */
export const nivelConf = (c: number) => c >= 70 ? "alto" : c >= 40 ? "medio" : c >= 20 ? "baixo" : "critico";

// ---------- temporada ----------
/** quem mais fez gols e quem mais jogou no seu time nesta temporada (versão web: destaquesTime) */
export function destaquesTime(G: Jogo): {art?: Jogador; gols: number; mais?: Jogador} {
  const gt = (p: Jogador) => (p.g || 0) + (p.kg || 0), el = elenco(G, G.clube);
  const art = el.filter(p => gt(p) > 0).sort((a, b) => gt(b) - gt(a) || jogosTemp(a) - jogosTemp(b))[0];
  const mais = el.filter(p => jogosTemp(p) > 0).sort((a, b) => jogosTemp(b) - jogosTemp(a) || b.f - a.f)[0];
  return {art, gols: art ? gt(art) : 0, mais};
}

// ---------- histórico ----------
/** títulos do clube (cada série e a Copa, com os anos), as temporadas e os maiores artilheiros (versão web: historicoHTML) */
export function historico(G: Jogo) {
  const H: Resumo[] = G.hist || [], meu = (r: Resumo) => r.clube ?? G.clube;
  const tit = ([["Série A", r => r.campA === meu(r)], ["Série B", r => r.campB === meu(r)], [`${NOMES.copa}`, r => r.campC === meu(r)]] as [string, (r: Resumo) => boolean][])
    .map(([n, f]): [string, number[]] => [n, H.filter(f).map(r => r.temp)]).filter(x => x[1].length);
  const art = Object.values(G.hc || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  /** a campanha de uma temporada: "2º na Série A, 77 pts · subiu" (com o clube, se era outro) */
  const campanha = (r: Resumo) => `${r.pos}º na Série ${r.div}, ${r.pts} pts${r.promovidos.includes(meu(r)) && r.div === "B" ? " · subiu" : r.rebaixados.includes(G.clube) ? " · caiu" : r.sobemC && r.caemB.includes(meu(r)) ? " · caiu para a C" : ""}`;
  return {H, tit, art, campanha};
}

// ---------- campanha: posição rodada a rodada ----------
export const GC = {W: 340, H: 176, L: 26, R: 10, T: 8, B: 22, n: 20};
export const gcX = (i: number) => GC.L + (GC.W - GC.L - GC.R) * i / 37, gcY = (p: number) => GC.T + (GC.H - GC.T - GC.B) * (p - 1) / (GC.n - 1);
/** faixas da tabela: na A, G4 e Z4; na B, acesso, playoff e Z4 */
export function zonasCampanha(d: Div): {a: number; b: number; cls: "zb" | "zc" | "zr"; rot: string}[] {
  return d === "A" ? [{a: 1, b: 4, cls: "zb", rot: "G4"}, {a: 17, b: 20, cls: "zr", rot: "Z4"}]
    : [{a: 1, b: 2, cls: "zb", rot: "acesso"}, {a: 3, b: 6, cls: "zc", rot: "playoff"}, {a: 17, b: 20, cls: "zr", rot: "Z4"}];
}
/** a linha da posição (pula as rodadas antes de você assumir o clube) */
export const linhaCampanha = (pos: (number | null)[]) => pos.map((p, i) => p == null ? "" : `${i && pos[i - 1] != null ? "L" : "M"}${gcX(i).toFixed(1)},${gcY(p).toFixed(1)}`).join("");
/** a rodada mais perto do ponto tocado (x na escala do desenho); null se ela não tem posição */
export function rodadaEm(pos: (number | null)[], fx: number): number | null {
  if (!pos.length) return null;
  const i = Math.max(0, Math.min(pos.length - 1, Math.round((fx - GC.L) / (GC.W - GC.L - GC.R) * 37)));
  return pos[i] == null ? null : i;
}
/** o texto da rodada: [título em negrito, o resto] (versão web: gcTexto) */
export function textoRodada(G: Jogo, i: number): [string, string] | null {
  const p = G.posH?.[i], c = G.camp[i]; if (p == null) return null;
  return [`${i + 1}ª rodada: ${p}º lugar`, c?.r ? ` · ${c.r === "V" ? "vitória" : c.r === "E" ? "empate" : "derrota"} por ${c.gp}×${c.gc} contra ${artC(c.adv)}, ${c.casa ? "em casa" : "fora"}` : ""];
}
/** uma linha do quadro em casa / fora / total: jogos, vitórias, empates, derrotas, gols, pontos e aproveitamento */
export function linhaQuadro(c: JogoCampanha[]) {
  const j = c.length, v = c.filter(x => x.r === "V").length, e = c.filter(x => x.r === "E").length;
  const gp = c.reduce((t, x) => t + (x.gp ?? 0), 0), gc = c.reduce((t, x) => t + (x.gc ?? 0), 0), pts = 3 * v + e;
  return [j, v, e, j - v - e, gp, gc, pts, `${j ? Math.round(100 * pts / (3 * j)) : 0}%`] as const;
}

// ---------- importar elencos (CSV da página de força) ----------
/** lê o CSV colado: a base nova ou o texto do erro (versão web: importarCSV em acoes.js) */
export function importarCSV(t: string): JogadorBase[] | string {
  const linhas = t.replace(/^﻿/, "").trim().split(/\r?\n/); if (linhas.length < 12) return "Cole o CSV completo, com cabeçalho.";
  const sep = (linhas[0].match(/;/g) || []).length > (linhas[0].match(/,/g) || []).length ? ";" : ",";
  const split = (l: string) => { const o: string[] = []; let c = "", q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
  const cab = split(linhas[0]).map(x => x.trim().toLowerCase()), ix = (k: string) => cab.indexOf(k);
  if (ix("clube") < 0 || ix("nome") < 0 || ix("forca") < 0 || ix("setor") < 0) return "O CSV precisa das colunas clube, nome, setor e forca.";
  const base = linhas.slice(1).map((l): JogadorBase => {
    const v = split(l), g = (k: string) => (v[ix(k)] ?? "").trim();
    return {c: g("clube").toUpperCase(), n: g("nome"), num: g("numero"), pos: POS_STD[g("setor").toUpperCase()] || g("posicao") || g("setor"), s: g("setor").toUpperCase() as Setor,
      i: g("idade") === "" ? null : +g("idade"), f: +g("forca"), pot: +(g("potencial") || g("forca")), hab: habDe(g("carac1"), g("carac2"), g("caracteristicas"))};
  }).filter(p => CLUBES[p.c] && "GDMA".includes(p.s) && p.f > 0 && p.n);
  const clubes = new Set(base.map(p => p.c));
  if (clubes.size < 40) return `Encontrei jogadores de ${clubes.size} clubes; o jogo precisa dos 40.`;
  return base;
}
