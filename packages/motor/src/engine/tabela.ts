// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES} from "../data/base.ts";
import {MOT, rng} from "./nucleo.ts";
import type {Div, Jogador, JogadorBase, Jogo, LinhaClassificacao, Sigla} from "../tipos.ts";

/** calendário: para cada divisão, as 38 rodadas, cada uma com os jogos [mandante, visitante] */
export type Calendario = Record<Div, [Sigla, Sigla][][]>;

export function mulberry(a: number): () => number { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function gerarCal(times: Sigla[], seed: number): [Sigla, Sigla][][] {
  const r = mulberry(seed), t = [...times];
  for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; }
  const n = t.length, ida: [Sigla, Sigla][][] = [];
  for (let rd = 0; rd < n - 1; rd++) {
    const jogos: [Sigla, Sigla][] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = t[i], y = t[n - 1 - i];
      jogos.push((i === 0 ? rd % 2 === 0 : i % 2 === 1) ? [x, y] : [y, x]);
    }
    ida.push(jogos);
    t.splice(1, 0, t.pop()!);
  }
  return ida.concat(ida.map(rd => rd.map(([h, a]): [Sigla, Sigla] => [a, h])));
}
export let calCache: {k: string; v: Calendario | null} = {k: "", v: null};
export function calendario(G: Jogo): Calendario {
  const k = G.seed + "|" + G.div.A.join() + "|" + G.div.B.join();
  if (calCache.k !== k) calCache = {k, v: {A: gerarCal(G.div.A, G.seed), B: gerarCal(G.div.B, G.seed + 7)}};
  return calCache.v!;
}
export function classificacao(G: Jogo, d: Div): LinhaClassificacao[] {
  return G.div[d].map(s => ({s, ...G.tab[s], sg: G.tab[s].gp - G.tab[s].gc}))
    .sort((a, b) => b.p - a.p || b.v - a.v || b.sg - a.sg || b.gp - a.gp || CLUBES[a.s].n.localeCompare(CLUBES[b.s].n));
}
export function zerarTabela(G: Jogo): void { G.tab = {}; for (const s of G.div.A.concat(G.div.B)) G.tab[s] = {j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, p: 0}; }
// potencial extra sorteado: poucas joias (muito acima) e algumas boas surpresas
export function rolarJoia(p: Pick<Jogador, "pot" | "ce">, idade: number | null | undefined): void {
  if (idade == null || idade > MOT.joiaAte) return;
  const r = rng(), sorteio = ([a, b]: readonly number[]) => a + rng() * (b - a), base = Math.max(p.pot, p.ce);
  if (r < MOT.joia) p.pot = Math.min(MOT.tetoPot, Math.round(base + sorteio(MOT.joiaExtra)));
  else if (r < MOT.joia + MOT.boa) p.pot = Math.min(MOT.tetoPot, Math.round(base + sorteio(MOT.boaExtra)));
}
// média e dispersão da força dos times (11 melhores) de cada divisão na base de 2026
// (base: a de 2026 ou os jogadores do jogo, que têm o clube original em oc)
export function niveis(base: (JogadorBase & {oc?: Sigla})[]): Jogo["nivel"] {
  const o = {} as Jogo["nivel"];
  for (const d of ["A", "B"] as const) {
    const xs = Object.values(CLUBES).filter(c => c.d === d).map(c => { const el = base.filter(p => (p.oc ?? p.c) === c.s).sort((a, b) => b.f - a.f), q = {G: 1, D: 4, M: 4, A: 2}, xi: number[] = []; for (const p of el) if (q[p.s] > 0) { xi.push(p.f); q[p.s]--; } return xi.reduce((a, b) => a + b, 0) / Math.max(1, xi.length); });
    const m = xs.reduce((a, b) => a + b, 0) / xs.length; o[d] = {m, sd: Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length)};
  }
  return o;
}
