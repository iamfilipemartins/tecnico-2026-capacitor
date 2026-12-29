// Rever os lances do seu jogo depois do apito final: os gols, os pênaltis perdidos e as cobranças da disputa. O jogo terminado guarda os
// lances e quem jogou, e com isso a cena é refeita (replay.ts), sem nada a mais no jogo salvo. A que passou ao vivo fica na memória e é
// ela que se vê de novo: refeita, ela pode vir de outro lado do campo, porque não sabe onde cada um estava na tela.
import {REPLAY_GOL} from "./data/base.ts";
import {roteiroCobranca, roteiroGol, roteiroPenaltiPerdido, type Roteiro} from "./replay.ts";
import type {Evento, Id, Jogo, JogoFeito, Lado, Partida} from "./tipos.ts";

/** um lance que dá para rever: i, a posição em j.ev, ou a da cobrança em j.pen.seq. O placar já conta o lance; na disputa, o dela */
export interface LanceRever {tipo: "gol" | "pp" | "pen"; i: number; l: Lado; autor: Id; min: number; ok: boolean; gh: number; ga: number}

// as cenas que passaram ao vivo, pela lista de lances da partida (o jogo terminado fica com a mesma lista)
const vistas = new WeakMap<Evento[], Map<string, Roteiro>>(), chave = (rot: Pick<Roteiro, "i" | "disp">) => rot.disp != null ? `d${rot.disp}` : `${rot.i}`;
/** a cena rot está passando ao vivo: é ela que se vê depois. (As grandes chances não: o jogo terminado não as guarda) */
export function guardarCena(P: Pick<Partida, "ev">, rot: Roteiro) {
  if (rot.ch != null) return;
  const m = vistas.get(P.ev) ?? new Map<string, Roteiro>(); m.set(chave(rot), rot); vistas.set(P.ev, m);
}

/** os lances do jogo terminado j, na ordem em que aconteceram (nenhum nas bases sem replay) */
export function lancesParaRever(G: Jogo, j: JogoFeito | null | undefined): LanceRever[] {
  if (!REPLAY_GOL || !j?.L) return [];
  const o: LanceRever[] = []; let gh = 0, ga = 0;
  j.ev.forEach(([min, t, autor, l], i) => {
    if (t === "gol") { if (l === "h") gh++; else ga++; } else if (t !== "pp") return;
    if (G.P[autor]) o.push({tipo: t, i, l, autor, min, ok: t === "gol", gh, ga});
  });
  let ph = 0, pa = 0;
  j.pen?.seq?.forEach(([l, autor, ok], i) => { if (ok) { if (l === "h") ph++; else pa++; } if (G.P[autor]) o.push({tipo: "pen", i, l, autor, min: 90, ok: !!ok, gh: ph, ga: pa}); });
  return o;
}
/** o jogo terminado, como as cenas leem uma partida: elas só usam os lances, a disputa e quem jogou */
export const comoPartida = (j: JogoFeito): Partida => j as unknown as Partida;
/** a cena do lance x: a que passou ao vivo ou, se ele não foi visto (ou o jogo foi reaberto), refeita (null: não deu) */
export function cenaParaRever(G: Jogo, j: JogoFeito, x: LanceRever): Roteiro | null {
  const P = comoPartida(j), vista = vistas.get(j.ev)?.get(x.tipo === "pen" ? `d${x.i}` : `${x.i}`); if (vista) return vista;
  return x.tipo === "gol" ? roteiroGol(G, P, x.i) : x.tipo === "pp" ? roteiroPenaltiPerdido(G, P, x.i) : roteiroCobranca(G, P, x.i);
}
/** o nome do botão: "Rever os gols (3)", ou "Rever os lances (7)" se há mais do que gols */
export const nomeDoRever = (l: readonly LanceRever[]): string => `Rever ${l.every(x => x.tipo === "gol") ? l.length === 1 ? "o gol" : "os gols" : l.length === 1 ? "o lance" : "os lances"} (${l.length})`;
