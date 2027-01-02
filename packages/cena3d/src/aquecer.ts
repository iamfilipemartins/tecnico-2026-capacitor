// O preparo antes do primeiro lance, para a cena abrir na hora: as formas e as pinturas, que são sempre as mesmas, e uma cena
// de molde, para o renderer deixar prontos os programas da placa de vídeo (enquanto ela existe, eles ficam guardados)
import {CORTES} from "@jogo/motor/camisa";
import {montarCobranca} from "@jogo/motor/replay";
import type {Jogador, Partida} from "@jogo/motor/tipos";
import {passosDaPlaca, passosDasCamisas, pintarBola, pintarGrama, pintarRede} from "./camisa.ts";
import {criarCampo, type Campo3D} from "./campo.ts";
import {criarCena, type Cena3D} from "./cena.ts";
import {aparenciaDe} from "./aparencia.ts";
import {formas} from "./corpo.ts";
import {opcoesDoCampo, uniformes} from "./opcoes.ts";

/** os passos do preparo, curtos: quem usa devolve a vez à tela entre um e outro */
export function passosDoPreparo(): (() => void)[] {
  const gente = [1, 2, 3, 4].map(i => ({ap: aparenciaDe(i), corte: i > 3 ? "redonda" as const : CORTES[i - 1], luva: i > 3})); return [() => { pintarBola(); }, () => { pintarGrama(); }, () => { pintarRede(); }, ...formas(gente), ...formas(gente, true)];
}
/** as formas de quem começa esta partida (os corpos e as cabeças de perto) e as camisas dos dois times, em passos curtos: feitos com
 *  o jogo já na tela, o primeiro lance não espera por eles */
export function passosDaPartida(G: {P: readonly Jogador[]}, P: Partida): (() => void)[] {
  const v = opcoesDoCampo(G, P, {proporcao: 1, numero: () => null}), ap = v.aparencia!;
  const camisas = Object.values(v.vestes).map(x => x.camisa);
  return [...passosDasCamisas(camisas, 256), ...passosDaPlaca(), ...formas((["h", "a"] as const).flatMap(l => P.L[l].on.map(id => { const gol = G.P[id].s === "G"; return {ap: ap(id), corte: v.vestes[gol ? (l === "h" ? "gh" : "ga") : l].camisa.corte ?? "redonda", luva: gol}; })))];
}
const CORES = {at: ["#cc2222", "#ffffff"] as [string, string], def: ["#2244cc", "#ffffff"] as [string, string], gol: "#e8b923", um: {at: null, def: null}};
export function cenaDeMolde(proporcao: number): Cena3D {
  const rot = {...montarCobranca("gol", "firme", 1), i: -1, l: "h" as const, cores: CORES};
  const c = criarCena(rot, {vestes: uniformes(CORES), dur: rot.dur, proporcao, numeros: {a: 9, g: 1}, sombra: 256}); c.ir(0.4); return c;
}
/** o molde do campinho: um ataque, com o gol na tela, um jogador de cada tipo e as marcas dos lances, para os programas que só ele usa */
export function campoDeMolde(proporcao: number): Campo3D {
  const u = uniformes(CORES), c = criarCampo({proporcao, vestes: {h: u.at, a: u.def, gh: u.gol, ga: u.gol}, torcida: {h: ["#cc2222"], a: ["#2244cc"]}, numero: () => 9, sombra: 256});
  c.jogada({jog: [{id: 1, l: "h", s: "G", x: 90, y: 32}, {id: 2, l: "h", s: "A", x: 86, y: 30, marca: "am"}, {id: 3, l: "a", s: "D", x: 88, y: 36, marca: "les"}], bola: {x: 86, y: 30, dono: 2}, posse: "h", ataque: true, lance: "t1", tatica: {}, chutes: {h: [0, 0], a: [0, 0]}, est: {h: "equilibrado", a: "equilibrado"}, nivel: {}}, true);
  // a placa das substituições também
  const placa = c.cena.getObjectByName("placa")!; placa.visible = true; placa.position.set(86, 3, 33);
  return c;
}
