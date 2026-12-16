// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {idadeEm} from "./nucleo.ts";
import {COPA} from "./copa.ts";
import type {Div, Jogador, Jogo, Premio, PremiosSerie, Selecionado} from "../tipos.ts";

// ---------- prêmios do fim da temporada, por série: craque, revelação, artilheiro, garçom e a seleção (4-3-3) ----------
export function premiosTemporada(G: Jogo): Record<Div, PremiosSerie> {
  const P = {} as Record<Div, PremiosSerie>, media = (p: Jogador): number => { const x = G.nt[p.id]; return x ? x[0] / x[1] : 0; }, jogos = (p: Jogador): number => G.nt[p.id]?.[1] || 0, um = (p: Jogador | undefined, v: number | undefined): Premio | null => p ? [p.n, p.c, v!] : null;  // v vem de p
  for (const d of ["A", "B"] as const) {
    const clubes = new Set(G.div[d]), el = G.P.filter(p => clubes.has(p.c)), r1 = (x: number) => Math.round(x * 100) / 100;
    const comMedia = (min: number) => el.filter(p => jogos(p) >= min).sort((a, b) => media(b) - media(a));
    const craque = comMedia(19)[0], rev = comMedia(12).find(p => (idadeEm(p, G.temp) ?? 99) <= 21);
    const art = el.filter(p => p.g > 0).sort((a, b) => b.g - a.g || a.j - b.j)[0], gar = el.filter(p => p.as > 0).sort((a, b) => b.as - a.as || a.j - b.j)[0];
    const q = {G: 1, D: 4, M: 3, A: 3}, sel: Selecionado[] = [];
    for (const s of ["G", "D", "M", "A"] as const) sel.push(...comMedia(15).filter(p => p.s === s).slice(0, q[s]).map((p): Selecionado => [p.n, p.c, s, r1(media(p))]));
    P[d] = {craque: um(craque, craque && r1(media(craque))), rev: um(rev, rev && r1(media(rev))), art: um(art, art?.g), gar: um(gar, gar?.as), sel};
  }
  return P;
}
export const naFase = (f: number): string => (/^(Oitavas|Quartas)/.test(COPA.nomes[f]) ? "nas " : "na ") + COPA.nomes[f].toLowerCase();
// até onde o seu time foi na Copa
export function copaCampanha(G: Jogo): string {
  const C = G.copa; if (!C) return "";
  if (C.campeao === G.clube) return "Campeão";
  for (const r of C.res) { const j = r.jogos.find(x => x.h === G.clube || x.a === G.clube); if (!j) continue;
    const venceu = (j.h === G.clube) === (j.gh > j.ga || (j.gh === j.ga && j.pen?.v === "h")); if (!venceu) return r.fase === COPA.slots.length - 1 ? "Vice-campeão" : `Caiu ${naFase(r.fase)}`; }
  return C.fase < COPA.slots.length ? "Em disputa" : "";
}
