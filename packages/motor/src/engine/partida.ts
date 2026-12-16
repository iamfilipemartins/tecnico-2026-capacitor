// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import type {Escalacao, Id, Jogador, Jogo, Lado, Partida, PorId, PorSetor, Setor, Sigla} from "../tipos.ts";
import {disp, elenco, escalarAuto, fe, idadeEm, rng} from "./nucleo.ts";
import {EST, estInicialIA} from "./estrategia.ts";
import {escUsuario} from "./rodada.ts";
import {classicoDe} from "./lances.ts";

// ---------- partida minuto a minuto ----------
// Substituições como no futebol real: até 5 trocas, em até 3 paradas; as do intervalo não contam
// como parada. Lesão obriga a trocar; sem troca possível, o time fica com um a menos.
export const SUB = {max: 5, paradas: 3};
export function planoSubs(): number[] {  // paradas da IA: às vezes no intervalo e duas no 2º tempo
  const p = [58 + Math.floor(rng() * 10), 70 + Math.floor(rng() * 12)];
  if (rng() < 0.3) p.unshift(45);
  return p;
}
// capitão automático: o mais experiente entre os titulares (idade, e um pouco a força)
export const capitaoAuto = (G: Jogo, ids: Id[]): Id | null => ids.slice().sort((x, y) => ((idadeEm(G.P[y], G.temp) ?? 25) + G.P[y].ce / 10) - ((idadeEm(G.P[x], G.temp) ?? 25) + G.P[x].ce / 10))[0] ?? null;
export function novaPartida(G: Jogo, h: Sigla, a: Sigla, neutro?: boolean): Partida {
  const lado = (s: Sigla): Omit<Escalacao, "est"> => {
    let ids: Id[];
    if (s === G.clube) { const u = escUsuario(G); G.completou = u.completou; ids = u.ids; } else ids = escalarAuto(G, s, "4-4-2");
    // cobradores: os escolhidos pelo técnico; a IA usa o melhor batedor em campo
    const en: PorId<number> = {}; for (const p of G.P) if (p.c === s && p.dg) en[p.id] = 100 - p.dg;
    const cap = s === G.clube && G.cap != null && ids.includes(G.cap) ? G.cap : capitaoAuto(G, ids);
    return {on: [...ids], ini: [...ids], saiu: [], fora: [], sub: 0, par: 0, aberta: false, plano: s === G.clube ? [] : planoSubs(), cob: s === G.clube ? {pen: G.cob?.pen ?? null, fal: G.cob?.fal ?? null} : null, en, cap};
  };
  // a estratégia (est) de cada lado entra logo abaixo
  const P: Partida = {h, a, neutro: !!neutro, gh: 0, ga: 0, ev: [], am: [], L: {h: lado(h), a: lado(a)} as Partida["L"], pend: [], cl: classicoDe(h, a)};
  // estratégia de cada lado: a escolhida pelo técnico; a IA decide pela força dos dois times
  // (G.est!: sem estratégia escolhida, EST[undefined] é falso e vale "equilibrado")
  for (const l of ["h", "a"] as const) P.L[l].est = clubeDo(P, l) === G.clube ? (EST[G.est!] ? G.est! : "equilibrado") : estInicialIA(G, P.L[l], P.L[l === "h" ? "a" : "h"], l === "h" && !P.neutro);
  return P;
}
export const clubeDo = (P: Pick<Partida, "h" | "a">, l: Lado): Sigla => l === "h" ? P.h : P.a;
export const intervalo = (m: number): boolean => m === 45;
export function banco(G: Jogo, P: Partida, l: Lado): Jogador[] {
  const L = P.L[l], usados = new Set([...L.on, ...L.saiu, ...L.fora.map(x => x[0])]);
  return elenco(G, clubeDo(P, l)).filter(p => disp(p) && !usados.has(p.id));
}
export function podeTrocar(P: Partida, l: Lado, m: number): boolean { const L = P.L[l]; return L.sub < SUB.max && (intervalo(m) || L.aberta || L.par < SUB.paradas); }
// posição de cada um nesta partida: o jogador de linha improvisado no gol passa a contar como goleiro
export const papel = (G: Jogo, L: Pick<Escalacao, "gol">, id: Id): Setor => id === L.gol ? "G" : G.P[id].s;
export const temGoleiro = (G: Jogo, L: Escalacao): boolean => L.on.some(id => papel(G, L, id) === "G");
// mínimo em campo: 1 goleiro, 3 defensores e 2 meio-campistas. Uma troca pode mudar a posição (e a formação, e com ela
// o ataque e a defesa), mas não pode tirar alguém de uma posição que já está no mínimo (ou abaixo, depois de expulsões
// e lesões sem troca) para entrar jogador de outra posição. Goleiro só troca com goleiro.
export const MINIMO: PorSetor = {G: 1, D: 3, M: 2, A: 0};
export const contar = (G: Jogo, L: Escalacao): PorSetor => { const c = {G: 0, D: 0, M: 0, A: 0}; for (const id of L.on) c[papel(G, L, id)]++; return c; };
export function trocaPermitida(G: Jogo, L: Escalacao, sai: Id, entra: Id): boolean {
  const s = papel(G, L, sai), e = G.P[entra].s;
  if (s === e) return true;
  if (s === "G" || e === "G") return false;  // a exceção é a troca obrigatória do goleiro expulso (trocarPorGoleiro)
  return contar(G, L)[s] > MINIMO[s];
}
// a troca em si: conta 1 das 5 e, fora do intervalo, abre uma parada (as trocas do mesmo minuto cabem nela)
export function fazerTroca(P: Partida, l: Lado, sai: Id, entra: Id, m: number): void {
  const L = P.L[l];
  if (!intervalo(m) && !L.aberta) { L.par++; L.aberta = true; }
  L.sub++; L.on[L.on.indexOf(sai)] = entra; L.saiu.push(sai);
  P.ev.push([m, "sub", entra, l, sai]);
}
export function trocar(G: Jogo, P: Partida, l: Lado, sai: Id, entra: Id, m: number): boolean {
  const L = P.L[l];
  // entra jogador de qualquer posição, desde que o time continue com o mínimo em campo
  if (!podeTrocar(P, l, m) || !L.on.includes(sai) || !G.P[entra] || !trocaPermitida(G, L, sai, entra) || !banco(G, P, l).some(p => p.id === entra)) return false;
  fazerTroca(P, l, sai, entra, m);
  return true;
}
export function ficarSem(P: Partida, l: Lado, id: Id, motivo: "vm" | "les"): void { const L = P.L[l]; L.on = L.on.filter(x => x !== id); L.fora.push([id, motivo]); }
// substituto: o melhor reserva da mesma posição; sem ninguém dela no banco, o melhor de outra posição que o mínimo em
// campo permita (sem ninguém, não há troca)
export function reservaPara(G: Jogo, P: Partida, l: Lado, id: Id): Jogador | null {
  const L = P.L[l], s = papel(G, L, id);
  // (x.s !== s) - (y.s !== s): boolean menos boolean (em JS, 1 ou 0): da mesma posição primeiro
  return banco(G, P, l).filter(x => trocaPermitida(G, L, id, x.id)).sort((x, y) => ((x.s !== s) as unknown as number) - ((y.s !== s) as unknown as number) || fe(y) - fe(x))[0] || null;
}
