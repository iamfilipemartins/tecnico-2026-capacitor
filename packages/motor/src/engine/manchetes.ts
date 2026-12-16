// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FEM, NOMES} from "@dados";
import {classificacao} from "./tabela.ts";
import {divDe} from "./temporada.ts";
import {LIVRE} from "./mercado.ts";
import {reais} from "./propostas.ts";
import {pelo} from "./emprestimos.ts";
import {artC, doC} from "./pretemporada.ts";
import {COPA} from "./copa.ts";
import {nomeC} from "../texto.ts";
import type {Div, Jogo, JogoCopa, JogoFeito, Manchete, Sigla, Transferencia, UltimaRodada} from "../tipos.ts";

// ---------- manchetes do fim da rodada ----------
// até 4 manchetes: a do seu time primeiro, depois liderança, goleada, sequências, zona de rebaixamento e artilharia
// notícia de uma movimentação do mercado: [temporada, rodada, jogador, de, para, valor]
export function noticiaMov(G: Jogo, x: Transferencia): Omit<Manchete, "peso"> {
  const [, , id, de, para, v, emp] = x, p = G.P[id];
  if (emp) return {ic: "🤝", t: `${nomeC(para)} recebe ${p.n} emprestado ${pelo(de)}`};
  if (para === LIVRE) return {ic: "📤", t: `${nomeC(de)} dispensa ${p.n}`};
  if (de === LIVRE) return {ic: "✍️", t: `${nomeC(para)} contrata ${p.n}, que estava sem clube`};
  return {ic: v >= 10 ? "💰" : "🔁", t: `${nomeC(para)} contrata ${p.n} ${doC(de)} por ${reais(v)}`};
}
export function manchetesRodada(G: Jogo, R: Pick<UltimaRodada, "A" | "B">, antes: Record<Div, Sigla[]>): Manchete[] {
  const M: Manchete[] = [], d0 = divDe(G, G.clube), add = (ic: string, t: string, peso: number) => M.push({ic, t, peso});
  for (const d of [d0, d0 === "A" ? "B" : "A"] as const) {
    const t = classificacao(G, d), pos = (s: Sigla) => t.findIndex(x => x.s === s), ant = antes[d], dd = d === d0 ? 0 : 3, nome = (s: Sigla) => nomeC(s);
    if (d === d0) {
      const p1 = ant.indexOf(G.clube), p2 = pos(G.clube);
      if (p2 === 0 && p1 !== 0) add("🏆", `${nome(G.clube)} assume a liderança da Série ${d}`, 100);
      else if (p2 < p1) add("📈", `${nome(G.clube)} sobe para ${p2 + 1}º na Série ${d}`, 90);
      else if (p2 > p1) add("📉", `${nome(G.clube)} cai para ${p2 + 1}º na Série ${d}`, 90);
    }
    const lid = t[0], seg = t[1];
    if (ant[0] !== lid.s && lid.s !== G.clube) add("🏆", `${nome(lid.s)} assume a liderança da Série ${d}`, 60 - dd);
    else if (lid.p - seg.p >= 5) add("🚀", `${nome(lid.s)} dispara na ponta da Série ${d}: ${lid.p - seg.p} pontos à frente`, 40 - dd);
    for (const s of G.div[d]) {
      const sq = G.seq[s] || "", v = sq.match(/V+$/)?.[0].length || 0, dr = sq.match(/D+$/)?.[0].length || 0, inv = sq.match(/[VE]+$/)?.[0].length || 0, sv = sq.match(/[ED]+$/)?.[0].length || 0;
      if (v >= 4) add("🔥", `${nome(s)} vence a ${v}ª seguida`, 30 + v - dd);
      else if (dr >= 4) add("🥶", `${nome(s)} perde a ${dr}ª seguida`, 30 + dr - dd);
      else if (inv >= 8) add("🛡️", `${nome(s)} está invicto há ${inv} jogos`, 25 + inv / 2 - dd);
      else if (sv >= 8) add("⛔", `${nome(s)} está há ${sv} jogos sem vencer`, 25 + sv / 2 - dd);
    }
    const z = d === "A" ? 16 : 16;
    for (const s of G.div[d]) { const a = ant.indexOf(s), n = pos(s); if (a < z && n >= z) add("⚠️", `${nome(s)} entra na zona de rebaixamento da Série ${d}`, 45 - dd); else if (a >= z && n < z) add("🙌", `${nome(s)} deixa a zona de rebaixamento da Série ${d}`, 35 - dd); }
    if (d === "B") for (const s of G.div.B) { const a = ant.indexOf(s), n = pos(s); if (a >= 2 && n < 2) add("⬆️", `${nome(s)} entra no G-2 da Série B`, 38 - dd); }
  }
  // mercado: o que mudou de clube desde a rodada anterior
  for (const x of (G.transf || []).filter(x => x[0] === G.temp && x[1] === G.rod && x[4] !== LIVRE)) {
    const n = noticiaMov(G, x), meu = x[3] === G.clube || x[4] === G.clube;
    if (meu || x[5] >= 3) add(n.ic, n.t, meu ? 95 : x[5] >= 10 ? 70 : 40);
  }
  // goleada da rodada (a maior)
  const gol = R.A.concat(R.B).filter(j => Math.abs(j.gh - j.ga) >= 3).sort((x, y) => Math.abs(y.gh - y.ga) - Math.abs(x.gh - x.ga) || (y.gh + y.ga) - (x.gh + x.ga))[0];
  if (gol) add("💥", `Goleada da rodada: ${nomeC(gol.h)} ${gol.gh} × ${gol.ga} ${nomeC(gol.a)}`, 50);
  // artilharia: o líder marcou nesta rodada
  for (const d of [d0]) {
    const clubes = new Set(G.div[d]), art = G.P.filter(p => clubes.has(p.c) && p.g > 0).sort((a, b) => b.g - a.g)[0];
    const marcou = art && R.A.concat(R.B).some(j => j.ev.some(e => e[1] === "gol" && e[2] === art.id));
    if (marcou && art.g >= 5) add("🎯", `${art.n} chega a ${art.g} gols e lidera a artilharia da Série ${d}`, 42);
  }
  for (const x of G.copaManch || []) M.push({...x, peso: x.peso - 10});
  G.copaManch = null;
  const vistos = new Set<string>();
  return M.sort((a, b) => b.peso - a.peso).filter(x => !vistos.has(x.t) && vistos.add(x.t)).slice(0, 4);
}
// manchetes da ida: o seu jogo, goleadas e zebras (ninguém é eliminado ainda)
export function manchetesIda(G: Jogo, jogos: Pick<JogoFeito, "h" | "a" | "gh" | "ga">[], fase: number): Manchete[] {
  const M: Manchete[] = [], add = (ic: string, t: string, peso: number) => M.push({ic, t, peso}), F = COPA.nomes[fase].toLowerCase(), C = G.copa, volta = COPA.slots[fase][1];
  for (const j of jogos) {
    const eu = j.h === G.clube || j.a === G.clube, d = Math.abs(j.gh - j.ga), v = j.gh > j.ga ? j.h : j.a, p = v === j.h ? j.a : j.h, pl = `${Math.max(j.gh, j.ga)} × ${Math.min(j.gh, j.ga)}`;
    if (eu) {
      const casa = j.h === G.clube, gp = casa ? j.gh : j.ga, gc = casa ? j.ga : j.gh, adv = casa ? j.a : j.h;
      add(gp > gc ? "✅" : gp < gc ? "⚠️" : "🤝", `Ida da ${F}: ${nomeC(G.clube)} ${gp > gc ? `vence ${artC(adv)} por ${pl}` : gp < gc ? `perde para ${artC(adv)} por ${pl}` : `empata com ${artC(adv)} em ${pl}`}${casa ? "" : " fora de casa"}. A volta é depois da rodada ${volta}${casa ? ", fora" : ", em casa"}.`, 100);
    } else if (d >= 3) add("💥", `Goleada na ida: ${nomeC(v)} ${pl} ${nomeC(p)}`, 40 + d);
    else if (d && G.div.B.includes(v) && G.div.A.includes(p)) add("😮", `Na ida, ${nomeC(v)}, da Série B, vence ${artC(p)} por ${pl}`, 35);
  }
  return M.sort((a, b) => b.peso - a.peso).slice(0, 4);
}
export function manchetesCopa(G: Jogo, jogos: JogoCopa[], venc: Sigla[], fase: number): Manchete[] {
  const M: Manchete[] = [], add = (ic: string, t: string, peso: number) => M.push({ic, t, peso}), nome = (s: Sigla) => nomeC(s), F = COPA.nomes, prox = F[fase + 1];
  jogos.forEach((j, k) => {
    const v = venc[k], p = v === j.h ? j.a : j.h, eu = j.h === G.clube || j.a === G.clube, pen = j.pen ? ` nos pênaltis (${Math.max(j.pen.h, j.pen.a)} × ${Math.min(j.pen.h, j.pen.a)})` : j.legs ? ` no agregado (${Math.max(j.gh, j.ga)} × ${Math.min(j.gh, j.ga)})` : "";
    if (fase === COPA.slots.length - 1) add("🏆", `${nome(v)} é campeão da ${NOMES.copa}${pen}!`, 120);
    else if (eu) add(v === G.clube ? "✅" : "❌", v === G.clube ? `${nome(G.clube)} vence ${artC(p)}${pen} e avança${prox ? ` para ${prox.startsWith("Oitavas") || prox.startsWith("Quartas") ? "as" : "a"} ${prox.toLowerCase()}` : ""}` : `${nome(G.clube)} é eliminado da ${NOMES.copa} ${FEM.has(v) ? "pela" : "pelo"} ${nome(v)}${pen}`, 110);
    else if (G.div.B.includes(v) && G.div.A.includes(p)) add("😮", `Zebra na Copa: ${nome(v)}, da Série B, elimina ${artC(p)}${pen}`, 55);
    else if (j.pen) add("🥅", `${nome(v)} elimina ${artC(p)}${pen}`, 30);
  });
  // o adversário do seu time na próxima fase
  const prox2 = G.copa.jogos.find(x => x.includes(G.clube));
  if (prox2 && fase < COPA.slots.length - 1) add("🗓️", `${F[fase + 1]} da Copa: ${nome(prox2[0])} × ${nome(prox2[1])}`, 80);
  return M.sort((a, b) => b.peso - a.peso).slice(0, 4);
}
