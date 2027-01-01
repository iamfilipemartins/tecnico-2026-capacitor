// O que se escreve em volta da cena de um lance: o número nas camisas, o nome de quem a frase do narrador cita, o rodapé e o grito de
// quando a jogada se resolve. O mesmo ao vivo e depois do jogo (rever.ts), na versão web e no app
import {nomeCurto} from "./consultas.ts";
import {artC, doC} from "./engine/pretemporada.ts";
import {comoDoGol} from "./narrador.ts";
import {finalizacao, inicioDaCena, type BolaParada, type FimLance, type Inicio, type Roteiro} from "./replay.ts";
import {nomeC} from "./texto.ts";
import type {Jogador, Jogo, Partida} from "./tipos.ts";

/** o nome de cada bola parada: no aviso do campinho, antes da cena dela, e no rodapé da cena */
export const PARADAS: Record<BolaParada, string> = {esc: "Escanteio", fal: "Falta", lat: "Lateral", pen: "Pênalti"};
/** o aviso do campinho antes da cena de um lance que sai da bola parada: qual é e, no pênalti, quem vai bater */
export const avisoDaParada = (G: Pick<Jogo, "P">, i: Inicio): string | null => !i.parada ? null : i.parada === "pen" && i.id != null && G.P[i.id] ? `${PARADAS.pen} · ${nomeCurto(G.P[i.id].n)}` : PARADAS[i.parada];
/** o que aparece na cena quando a jogada se resolve */
export const GRITOS: Record<FimLance, string> = {gol: "GOOOL!", def: "DEFENDEU!", trave: "NA TRAVE!", fora: "PRA FORA!", linha: "TIROU!"};

export interface Rotulos {
  autor: Jogador;
  /** o minuto do lance (0 numa cobrança da disputa) */
  min: number;
  /** o número na camisa e o nome junto dela, pela chave do ator */
  numeros: Record<string, number>;
  nomes: Record<string, string>;
  /** o rodapé até a jogada se resolver, que só diz de quem é o ataque, e o de depois */
  ataque: string;
  fim: string;
  grito: string;
  /** no gol, de onde foi o chute e a velocidade dele: "22 m · 94 km/h" (na cabeçada e na bola empurrada, "a 6 m do gol") */
  medida: string | null;
}
/** a distância do chute e, quando conta, a velocidade */
const medidaDoGol = (rot: Roteiro) => { const {metros, kmh} = finalizacao(rot); const m = `${Math.round(metros)} m`; return kmh == null ? `a ${m} do gol` : `${m} · ${Math.round(kmh)} km/h`; };
/** os textos da cena rot, um lance da partida P (null: a partida não tem esse lance). O nome aparece só em quem a frase do narrador cita:
 *  na disputa e no pênalti perdido, o cobrador e o goleiro; na grande chance, quem finalizou e, se ele defendeu, o goleiro */
export function rotulosDaCena(G: Jogo, P: Partida, rot: Roteiro): Rotulos | null {
  const cob = rot.disp != null ? P.pen?.seq?.[rot.disp] : null, cha = rot.ch != null ? P.ch?.[rot.ch] : null, e = rot.i >= 0 ? P.ev[rot.i] : null; if (!cob && !cha && !e) return null;
  const s = P[rot.l], pp = e?.[1] === "pp", min = cha ? cha[0] : e ? e[0] : 0, autor = G.P[cob ? cob[1] : cha ? cha[3] : e![2]];
  const goleiro = !!cob || pp || (cha ? cha[2] === "def" : comoDoGol(G, P, rot.i).modelo.includes("{g}")), numeros: Record<string, number> = {}, nomes: Record<string, string> = {};
  for (const a of rot.atores) if (a.id != null) { const p = G.P[a.id]; if (p.cam) numeros[a.k] = p.cam; if (a.papel === "a" || a.papel === "b" || (a.papel === "g" && goleiro)) nomes[a.k] = nomeCurto(p.n); }
  const ini = cob ? null : inicioDaCena(rot).parada, quem = `${nomeCurto(autor.n)} (${nomeC(s)})`;
  return {autor, min, numeros, nomes, ataque: ini ? `${PARADAS[ini]} para ${artC(s)}` : `Ataque ${doC(s)}`, grito: GRITOS[rot.fim || "gol"], medida: rot.fim && rot.fim !== "gol" ? null : medidaDoGol(rot),
    fim: cob ? `Pênaltis · ${quem}` : cha ? `Chance · ${min}' · ${quem}` : pp ? `Pênalti · ${min}' · ${quem}` : `Replay · ${min}' · gol ${doC(s)}`};
}
