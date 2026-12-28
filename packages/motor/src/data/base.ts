// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES_TXT, NOMES} from "@dados";
import * as DADOS from "@dados";
import type {Clube, JogadorBase, Setor} from "../tipos.ts";

/** temporada em que o jogo começa: a da base (NOMES.ano) ou 2026 */
export const ANO0: number = NOMES.ano ?? 2026;

// (CLUBES_TXT: vem do conjunto de dados, em src/data)
export const CLUBES: Record<string, Clube> = Object.fromEntries(CLUBES_TXT.split("\n").map(l => { const [s, n, d, c1, c2, ant] = l.split(","); return [s, {s, n, d, c1, c2, ...(ant ? {ant} : {})}]; }));
/** desenho da camisa 1 de um clube (Uniforme, em packages/dados/src/tipos.ts) */
export type Uniforme = NonNullable<typeof DADOS.UNIFORMES>[string];
/** desenho da camisa 1 de cada clube (UNIFORMES da base, opcional): quem não está aqui usa a camisa lisa */
export const UNIFORMES: Record<string, Uniforme> = DADOS.UNIFORMES ?? {};
/** [calção, meião] de cada clube com a camisa 1 (CALCOES da base, opcional) */
export const CALCOES: Record<string, [string, string]> = DADOS.CALCOES ?? {};
/** a aparência dos jogadores nas cenas em 3D (APARENCIA da base, opcional): "nome|clube" de origem → código */
export const APARENCIA: Record<string, string> = DADOS.APARENCIA ?? {};
/** regras de acesso e queda da base (NOMES.acessoQueda): sem elas, as do artefato original */
export const ACESSO_QUEDA = !!NOMES.acessoQueda;
/** a carreira começa na pré-temporada de ANO0 (NOMES.preTemporada), não na rodada 1 */
export const PRE_TEMPORADA = !!NOMES.preTemporada;
/** o jogo ao vivo mostra o replay dos gols do seu jogo (NOMES.replayGol) */
export const REPLAY_GOL = !!NOMES.replayGol;
// posição mostrada: a mesma para todos os clubes, pelo setor (alguns elencos vinham com ZG, LD, VOL, MEI, PE, PD...)
export const POS_STD: Record<string, string> = {G: "G", D: "DEF", M: "MC", A: "ATA"};
// características: lista sem limite ("Fin/Pas/Dri"); aceita também o formato antigo, com duas colunas
export const habDe = (...xs: (string | null | undefined)[]) => [...new Set(xs.filter(Boolean).join("/").split("/").map(x => x.trim()).filter(Boolean))];
export const temHab = (p: {hab?: string[] | null}, h: string) => !!p.hab?.includes(h);
export function lerBase(txt: string): JogadorBase[] {
  return txt.trim().split("\n").map(l => {
    const [c, n, num, pos, s, i, f, pot, c1, c2] = l.split(";") as [string, string, string, string, Setor, ...string[]];
    return {c, n, num, pos: POS_STD[s] || pos, s, i: i === "" ? null : +i, f: +f, pot: +pot, hab: habDe(c1, c2)};
  }).filter(p => CLUBES[p.c] && "GDMA".includes(p.s) && p.f > 0);
}
