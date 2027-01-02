// A bola parada no meio do jogo: o lateral, o escanteio e a falta comum, cobrados depressa. Aqui ficam os tempos e os lugares; quem decide
// quando a bola para, e a põe de novo em jogo, é jogadas.ts. Se um lance do motor (ou um cartão) está para acontecer, ela acaba na hora.
import {CAMPINHO} from "@jogo/motor/campo";
import type {Id, Lado} from "@jogo/motor/tipos";
import {lim} from "./postura.ts";

const {larg: W, alt: H} = CAMPINHO, MEIO = H / 2;
export type TipoDeParada = "lat" | "esc" | "fal";
/** quanto a cobrança demora, no mínimo e no máximo (s), desde que a bola saiu ou o árbitro apitou */
export const TEMPO: Record<TipoDeParada, readonly [min: number, max: number]> = {lat: [0.9, 2.3], esc: [1.6, 2.9], fal: [1.2, 4.4]};
/** a que distância da bola os adversários ficam, e quanto a grama (ou a placa) a segura quando ela para */
export const LONGE: Record<TipoDeParada, number> = {lat: 3.5, esc: CAMPINHO.raio, fal: CAMPINHO.raio}, PRENDE: Record<TipoDeParada, number> = {lat: 5.5, esc: 3.2, fal: 3.6};
/** quanto tempo o jogo corre, no mínimo, entre uma bola parada e outra (s) */
export const DESCANSO = 2;
/** a que distância do meio do campo, na largura, a bola já pode sair pela lateral */
export const BEIRADA = 12;
/** a falta comum: no meio do campo, longe das duas áreas (u: a que distância da própria linha de fundo está quem a sofre) */
export const cabeFalta = (u: number): boolean => u > 20 && u < 70;

/** de onde o escanteio é batido: o canto do lado em que a bola saiu. l: quem ataca */
export const canto = (l: Lado, z: number): [number, number] => [l === "h" ? W - 0.5 : 0.5, z > MEIO ? H - 0.5 : 0.5];
/** os lugares na área antes do escanteio: quem ataca, espalhado diante do gol, e o marcador de cada um, entre ele e o gol. lado: de onde ele
 *  vem (-1 ou 1). Quem ficou longe não vai: fica para a sobra ou para o contra-ataque */
const NA_AREA: readonly [doGol: number, z: number][] = [[7, 1], [9.5, -4], [6, 5], [11.5, 3], [15, -8]];
export function naArea(l: Lado, lado: number, ataque: readonly {id: Id; x: number; z: number}[], defesa: readonly {id: Id; x: number; z: number}[]): Map<Id, [number, number]> {
  const X = l === "h" ? W : 0, f = l === "h" ? 1 : -1, r = new Map<Id, [number, number]>(), livres = [...ataque].filter(g => Math.abs(X - g.x) < 34), marcam = [...defesa].filter(g => Math.abs(X - g.x) < 40);
  const tira = <T extends {x: number; z: number}>(q: T[], x: number, z: number) => { let n = -1, d = 1e9; q.forEach((g, i) => { const e = Math.hypot(g.x - x, g.z - z); if (e < d) { d = e; n = i; } }); return n < 0 ? null : q.splice(n, 1)[0]; };
  for (const [u, dz] of NA_AREA) {
    const x = X - f * u, z = MEIO + dz * lado, a = tira(livres, x, z), m = tira(marcam, x + f * 1.4, z); if (a) r.set(a.id, [x, z]); if (m) r.set(m.id, [x + f * 1.4, mix(z, MEIO, 0.1)]);
  }
  // e um na primeira trave
  const t = tira(marcam, X - f * 1.2, MEIO + lado * 3); if (t) r.set(t.id, [X - f * 1.2, MEIO + lado * 3.2]); return r;
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** o lateral: por onde a bola lançada com as mãos vai, e em quanto tempo (s) */
export const arremesso = (d: number): {dur: number; alto: number} => ({dur: lim(0.32 + d / 17, 0.45, 1.1), alto: lim(d * 0.09, 0.4, 1.6)});
