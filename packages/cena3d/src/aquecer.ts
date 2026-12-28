// O preparo antes do primeiro lance, para a cena abrir na hora: as formas e as pinturas, que são sempre as mesmas, e uma cena
// de molde, para o renderer deixar prontos os programas da placa de vídeo (enquanto ela existe, eles ficam guardados)
import {montarCobranca} from "@jogo/motor/replay";
import {pintarBola, pintarGrama, pintarRede} from "./camisa.ts";
import {criarCena, type Cena3D} from "./cena.ts";
import {formas} from "./corpo.ts";
import {opcoesDaCena} from "./opcoes.ts";

/** os passos do preparo, curtos: quem usa devolve a vez à tela entre um e outro */
export const passosDoPreparo = (): (() => void)[] => [() => { pintarBola(); }, () => { pintarGrama(); }, () => { pintarRede(); }, ...formas()];
export function cenaDeMolde(proporcao: number): Cena3D {
  const rot = {...montarCobranca("gol", "firme", 1), i: -1, l: "h" as const, cores: {at: ["#cc2222", "#ffffff"] as [string, string], def: ["#2244cc", "#ffffff"] as [string, string], gol: "#e8b923", um: {at: null, def: null}}};
  const c = criarCena(rot, opcoesDaCena(rot, {dur: rot.dur, proporcao, numeros: {a: 9, g: 1}, sombra: 256})); c.ir(0.4); return c;
}
