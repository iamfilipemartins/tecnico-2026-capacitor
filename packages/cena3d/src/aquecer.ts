// O preparo antes do primeiro lance, para a cena abrir na hora: as formas e as pinturas, que são sempre as mesmas, e uma cena
// de molde, para o renderer deixar prontos os programas da placa de vídeo (enquanto ela existe, eles ficam guardados)
import {montarCobranca} from "@jogo/motor/replay";
import {pintarBola, pintarGrama, pintarRede} from "./camisa.ts";
import {criarCampo, type Campo3D} from "./campo.ts";
import {criarCena, type Cena3D} from "./cena.ts";
import {formas} from "./corpo.ts";
import {opcoesDaCena, uniformes} from "./opcoes.ts";

/** os passos do preparo, curtos: quem usa devolve a vez à tela entre um e outro */
export const passosDoPreparo = (): (() => void)[] => [() => { pintarBola(); }, () => { pintarGrama(); }, () => { pintarRede(); }, ...formas(), ...formas(true)];
export function cenaDeMolde(proporcao: number): Cena3D {
  const rot = {...montarCobranca("gol", "firme", 1), i: -1, l: "h" as const, cores: {at: ["#cc2222", "#ffffff"] as [string, string], def: ["#2244cc", "#ffffff"] as [string, string], gol: "#e8b923", um: {at: null, def: null}}};
  const c = criarCena(rot, opcoesDaCena(rot, {dur: rot.dur, proporcao, numeros: {a: 9, g: 1}, sombra: 256})); c.ir(0.4); return c;
}
/** o molde do campinho: um ataque, com o gol na tela, um jogador de cada tipo e as marcas dos lances, para os programas que só ele usa */
export function campoDeMolde(proporcao: number): Campo3D {
  const u = uniformes({at: ["#cc2222", "#ffffff"], def: ["#2244cc", "#ffffff"], gol: "#e8b923", um: {at: null, def: null}}), v = (k: "at" | "def" | "gol") => ({camisa: u.camisas[k], calcao: u.calcoes[k][0], meia: u.calcoes[k][1], gola: u.golas[k]});
  const c = criarCampo({proporcao, vestes: {h: v("at"), a: v("def"), gh: v("gol"), ga: v("gol")}, torcida: {h: ["#cc2222"], a: ["#2244cc"]}, numero: () => 9, sombra: 256});
  c.jogada({jog: [{id: 1, l: "h", s: "G", x: 90, y: 32}, {id: 2, l: "h", s: "A", x: 86, y: 30, marca: "am"}, {id: 3, l: "a", s: "D", x: 88, y: 36, marca: "les"}], bola: {x: 86, y: 30, dono: 2}, posse: "h", ataque: true, lance: "t1", tatica: {}, chutes: {h: [0, 0], a: [0, 0]}}, true);
  // a placa das substituições também
  const placa = c.cena.getObjectByName("placa")!; placa.visible = true; placa.position.set(86, 3, 33);
  return c;
}
