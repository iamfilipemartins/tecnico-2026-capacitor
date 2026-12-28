// As opções da cena a partir do roteiro: as camisas (a 1, com as listras e faixas do clube; a trocada, lisa), o calção, as
// meias e a cor dos números. A mesma escolha na versão web e no app
import {corPeito, desenhoCamisa, escurecer} from "@jogo/motor/consultas";
import type {Roteiro} from "@jogo/motor/replay";
import {lum} from "@jogo/motor/texto";
import type {Camisa} from "./camisa.ts";
import type {OpcoesCena} from "./cena.ts";

const tintaEm = (cor: string) => lum(cor) > 0.45 ? "#111" : "#fff";
/** as camisas, os calções, as meias e as golas do time que ataca (at), do que defende (def) e do goleiro dele (gol) */
export function uniformes(c: Roteiro["cores"]): Pick<OpcoesCena, "camisas" | "calcoes" | "golas"> {
  const gk = c.gol, manga = escurecer(gk, 0.72);
  const time = (l: "at" | "def") => {
    const um = c.um[l], d = um ? desenhoCamisa(um) : null, [corpo, mangas] = c[l], cam: Camisa = {corpo, mangas, desenho: d, tinta: tintaEm(um && d ? corPeito(um) : corpo)};
    return {cam, calcao: [mangas, corpo] as [string, string], gola: d?.gola ?? mangas};
  };
  const at = time("at"), def = time("def");
  return {camisas: {at: at.cam, def: def.cam, gol: {corpo: gk, mangas: manga, tinta: tintaEm(gk), faixa: manga}}, calcoes: {at: at.calcao, def: def.calcao, gol: [escurecer(gk, 0.22), gk]}, golas: {at: at.gola, def: def.gola, gol: escurecer(gk, 0.4)}};
}
export const opcoesDaCena = (rot: Roteiro, op: Pick<OpcoesCena, "dur" | "proporcao" | "numeros" | "sombra">): OpcoesCena => ({...op, ...uniformes(rot.cores)});
