// O jogo aberto guardado no aparelho (localStorage na web, arquivos no app), com as mesmas chaves nas duas:
// "<id>-meta" e "<id>-jog" (o jogo compactado) e "<id>-base" (a base importada de um CSV, ou vazio), com o prefixo
// NOMES.id do conjunto de dados. A interface web acrescenta a conta do Claude por cima disto
// (apps/web/src/save/persistencia.js).
import {NOMES} from "@dados";
import {POS_STD, habDe} from "../data/base.ts";
import {compactar, descompactar} from "./compactar.ts";
import type {Armazem} from "../plataforma.ts";
import type {JogadorBase, Jogo, Setor} from "../tipos.ts";

/** chave do armazém: o prefixo do conjunto de dados e o nome */
export const chave = (k: string) => `${NOMES.id}-${k}`;

/** a base de jogadores como texto (uma linha por jogador, campos com ";"), para guardar junto do jogo de uma base
 * importada */
export const baseTxt = (base: JogadorBase[]) => base.map(p => [p.c, p.n, p.num, p.pos, p.s, p.i ?? "", p.f, p.pot, p.hab.join("/"), ""].join(";")).join("\n");
/** lê a base guardada por baseTxt */
export function lerBaseSalva(b: string): JogadorBase[] {
  return b.split("\n").map(l => {
    const [c, n, num, pos, s, i, f, pot, c1, c2] = l.split(";") as string[];
    return {c, n, num, pos: POS_STD[s] || pos, s: s as Setor, i: i === "" ? null : +i, f: +f, pot: +pot, hab: habDe(c1, c2)};
  });
}

/** grava o jogo aberto (marca a hora em G.t); base: a base em uso, guardada só se for importada (G.custom) */
export function salvarLocal(arm: Armazem, G: Jogo, base: JogadorBase[]) {
  G.t = Date.now();
  const c = compactar(G);
  arm.setItem(chave("meta"), c.meta); arm.setItem(chave("jog"), c.jog); arm.setItem(chave("base"), G.custom ? baseTxt(base) : "");
}

/** lê o jogo aberto guardado; base0: a base do conjunto de dados. null se não há jogo ou ele não abre */
export function carregarLocal(arm: Armazem, base0: JogadorBase[]): {g: Jogo; base: JogadorBase[]} | null {
  try {
    const m = arm.getItem(chave("meta")), j = arm.getItem(chave("jog")), b = arm.getItem(chave("base"));
    if (!m || !j) return null;
    const base = b ? lerBaseSalva(b) : base0, g = descompactar(m, j, base);
    return g ? {g, base} : null;
  } catch (_) { return null; }
}

/** apaga o jogo aberto guardado (a lista de jogos salvos fica) */
export function apagarLocal(arm: Armazem) { for (const k of ["meta", "jog", "base"]) arm.removeItem(chave(k)); }
