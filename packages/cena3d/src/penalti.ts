// O pênalti no campinho, da falta na área até a batida: o árbitro aponta a marca, quem fez a falta e os companheiros reclamam, um
// companheiro ajuda quem caiu, todos saem da área e da meia-lua, o batedor põe a bola na marca e toma distância, o goleiro vai para a linha
// e o árbitro confere. Aqui ficam as horas de cada coisa, o lugar de cada um e o que os corpos fazem; quem move todos e diz quando a cobrança
// sai é jogadas.ts, e a cobrança é a do motor (lance.ts). Tempos em segundos de bola rolando, a partir da falta.
import {CAMPINHO, PENALTI_MS, lugaresNoPenalti} from "@jogo/motor/campo";
import type {Id, Lado} from "@jogo/motor/tipos";
import type {Atleta} from "./jogadas.ts";
import {com, lim, suave} from "./postura.ts";

const {larg: W, alt: H, area, marca, raio} = CAMPINHO, MEIO = H / 2;
/** levanta: quando quem caiu começa a se levantar; reclama: até quando cercam o árbitro; aponta: desde quando, e até quando, ele aponta a
 *  marca; busca: quando o batedor vai pegar a bola; pronto: quando a cobrança já pode começar; limite: quando ela começa de qualquer jeito */
export const HORA = {levanta: 2.5, reclama: 3.7, aponta: [0.95, 3.6], busca: 1.1, pronto: PENALTI_MS / 1000, limite: PENALTI_MS / 1000 + 6} as const;
/** o pênalti em curso. caiu e fez: quem sofreu e quem fez a falta; bate: quem cobra; gol: o goleiro; ajuda: quem ajuda o que caiu; reclamam:
 *  os que cercam o árbitro; lugar: o de cada um na cobrança; maos: quando o batedor pega a bola; pos: quando a põe na marca (null: ainda não);
 *  costas: ele volta de costas, sem tirar os olhos dela */
export interface Penalti {t: number; l: Lado; marca: [number, number]; caiu: Atleta | null; fez: Atleta | null; bate: Atleta | null; gol: Atleta | null; ajuda: Atleta | null; reclamam: Atleta[] | null; lugar: Map<Id, [number, number]> | null; maos: number | null; pos: number | null; costas: boolean}
export const novoPenalti = (t: number, l: Lado, onde: [number, number], q: Partial<Pick<Penalti, "caiu" | "fez" | "bate" | "gol">> = {}): Penalti => ({t, l, marca: onde, caiu: null, fez: null, bate: null, gol: null, ajuda: null, reclamam: null, lugar: null, maos: null, pos: null, costas: true, ...q});
const d2 = (a: {x: number; z: number}, x: number, z: number) => Math.hypot(a.x - x, a.z - z), sentido = (l: Lado) => l === "h" ? 1 : -1;
/** (x, z) está na área que o time l ataca, ou na meia-lua dela? Na cobrança, só o batedor, o goleiro e o árbitro podem estar */
export const naAreaOuMeiaLua = (l: Lado, x: number, z: number, folga = 0): boolean => { const u = l === "h" ? W - x : x, v = Math.abs(z - MEIO); return (u < area[0] + folga && v < area[1] / 2 + folga) || Math.hypot(u - marca, v) < raio + folga; };
/** o lugar de todos na cobrança: cena, o dos que estão no lance do motor */
export const todosOsLugares = (l: Lado, gente: Iterable<Atleta>, cena: ReadonlyMap<Id, readonly [number, number]>): Map<Id, [number, number]> =>
  new Map([...lugaresNoPenalti(l, [...gente].map(g => ({id: g.id, l: g.l, s: g.s, x: g.x, y: g.z, ...(g.marca === "vm" ? {marca: "vm" as const} : {})})), cena), ...[...cena].map(([id, [x, z]]): [Id, [number, number]] => [id, [x, z]])]);
/** onde o árbitro fica: primeiro ao lado da marca, apontando para ela; depois na beira da área, do lado de lá da câmera, vendo a linha do gol */
export const lugarDoJuiz = (p: Penalti, u: number): [number, number] => { const [x, z] = p.marca, f = sentido(p.l); return u < 4.1 ? [x - f * 1.5, z - 2.5] : [x - f * 1.2, z - 8.6]; };
/** para onde vai cada um, no instante t, com todos parados por causa da falta */
export function arrumaPenalti(p: Penalti, t: number, gente: Iterable<Atleta>, bola: {x: number; z: number}, juiz: {x: number; z: number}, cena: ReadonlyMap<Id, readonly [number, number]>, pique: number) {
  const u = t - p.t, todos = [...gente].filter(g => g.marca !== "vm"), f = sentido(p.l), [mx, mz] = p.marca, {bate, caiu, gol} = p;
  // no susto, cada um acaba a passada em que vinha
  if (u < 0.45) { for (const g of todos) { g.ax = g.x + g.vx * 0.3; g.az = g.z + g.vz * 0.3; g.rapido = 2.4; } return; }
  p.lugar ??= todosOsLugares(p.l, todos, cena);
  p.ajuda ??= caiu && u < 1 ? todos.filter(g => g.l === p.l && g !== caiu && g !== bate && g.s !== "G").sort((a, b) => d2(a, caiu.x, caiu.z) - d2(b, caiu.x, caiu.z))[0] ?? null : null;
  p.reclamam ??= todos.filter(g => g.l !== p.l && g.s !== "G").sort((a, b) => d2(a, juiz.x, juiz.z) - (a === p.fez ? 6 : 0) - d2(b, juiz.x, juiz.z) + (b === p.fez ? 6 : 0)).slice(0, 2 + Math.abs(p.fez?.id ?? 0) % 2);
  for (const g of todos) {
    g.arranca = 0; const lugar = p.lugar.get(g.id) ?? [g.x, g.z], q = p.reclamam.indexOf(g), i = Math.abs(g.id) % 5;
    if (g === caiu && u < HORA.levanta + 0.9) { g.ax = g.x; g.az = g.z; g.rapido = 1.4; continue; }
    if (g === p.ajuda && caiu && u < HORA.levanta + 0.7) { const d = d2(g, caiu.x, caiu.z) || 1; g.ax = caiu.x + (g.x - caiu.x) / d * 1.25; g.az = caiu.z + (g.z - caiu.z) / d * 1.25; g.rapido = 4.6; continue; }
    // em volta do árbitro, do lado do campo, sem ficar entre ele e a marca
    if (q >= 0 && u < HORA.reclama) { const a = (q - (p.reclamam.length - 1) / 2) * 0.95 - 0.35, x = juiz.x - f * Math.cos(a) * 1.75, z = juiz.z + Math.sin(a) * 1.75; g.ax = x; g.az = z; g.rapido = u < 0.8 + 0.2 * q ? 2 : 5.2; continue; }
    if (g === bate) {
      // pega a bola, leva-a com as mãos até a marca e volta para o lugar de onde vai correr
      if (p.pos != null && t > p.pos + 0.35) { [g.ax, g.az] = lugar; const d = d2(g, ...lugar), v = d / Math.max(0.5, HORA.pronto - 0.5 - u); if (v > 2.2 && d > 1) p.costas = false; g.rapido = lim(v * 1.2, p.costas ? 1.75 : 2.6, 5); continue; }
      if (p.maos != null) { if (t > p.maos + 0.3) { g.ax = mx - f * 0.56; g.az = mz; g.rapido = Math.max(2.5, d2(g, mx, mz) / Math.max(0.8, 6.3 - u)); } else { g.ax = g.x; g.az = g.z; g.rapido = 1; } continue; }
      if (u < HORA.busca) { g.ax = g.x; g.az = g.z; g.rapido = 1.5; continue; } const d = d2(g, bola.x, bola.z) || 1; g.ax = bola.x + (g.x - bola.x) / d * 0.5; g.az = bola.z + (g.z - bola.z) / d * 0.5; g.rapido = lim(d / Math.max(0.6, 4 - u) * 1.15, 3, pique); continue;
    }
    if (g === gol) {
      // em cima da linha: anda de um lado para o outro e, no fim, volta ao meio
      const anda = suave((u - 6.3) / 0.8) * (1 - suave((u - HORA.pronto + 1.3) / 0.5)); [g.ax, g.az] = lugar; g.az += Math.sin((u - 6.3) * 1.55) * 1.5 * anda; g.rapido = anda > 0.05 ? 2 : 3.2; continue;
    }
    // os outros: andando, e mais depressa quem ainda está longe do lugar quando a bola já está na marca
    const d = d2(g, ...lugar), dentro = naAreaOuMeiaLua(p.l, g.x, g.z, 0.4); if (u < 0.55 + i * 0.22) { g.ax = g.x + g.vx * 0.3; g.az = g.z + g.vz * 0.3; g.rapido = 1.8; continue; }
    [g.ax, g.az] = lugar; g.rapido = lim(d / Math.max(0.9, 7.4 - 0.25 * i - u) * 1.15, d > 1.5 ? dentro ? 2 : 1.5 : 1.1, dentro && u > 6 ? pique : 5.6);
  }
}
/** por que a cobrança ainda não pode sair (null: pode): a bola e o batedor no lugar, o goleiro na linha e ninguém na área nem na meia-lua */
export function falta(p: Penalti, t: number, gente: Iterable<Atleta>): string | null {
  const {bate, gol, lugar} = p, u = t - p.t; if (u >= HORA.limite) return null; if (u < HORA.pronto) return "hora"; if (p.pos == null || t < p.pos) return "bola";
  for (const g of gente) {
    if (g.marca === "vm") continue; const o = lugar?.get(g.id);
    if (g === bate || g === gol) { if (o && (d2(g, ...o) > (g === bate ? 0.5 : 0.6) || Math.hypot(g.vx, g.vz) > 1)) return g === bate ? "batedor" : "goleiro"; } else if (naAreaOuMeiaLua(p.l, g.x, g.z)) return "área";
  }
  return null;
}
// ---------- os corpos ----------
/** o árbitro aponta a marca; quem pega (ou põe) a bola no chão se abaixa; e o goleiro abre os braços em cima da linha */
export const APONTA = com({cabeca: 0.12, omE: 0.02, omEa: 0.2, coE: 0.35, omD: 0.95, omDa: 0.06, coD: 0.06}), ABAIXA = com({tronco: 1.15, cabeca: 0.1, omE: 1.2, omEa: 0.05, coE: 0.3, omD: 1.2, omDa: 0.05, coD: 0.3, qE: 0.9, jE: 1.4, qD: 0.5, jD: 1.3}), ABRE = com({tronco: 0.12, cabeca: -0.05, omE: 0.35, omEa: 1.5, coE: 0.18, omD: 0.35, omDa: 1.5, coD: 0.18});
const janela = (u: number, a: number, b: number, c: number, d: number) => suave((u - a) / (b - a)) * (1 - suave((u - c) / (d - c)));
export const aponta = (p: Penalti, t: number): number => { const [a, b] = HORA.aponta, u = t - p.t; return janela(u, a, a + 0.35, b, b + 0.4); };
/** o quanto o batedor está abaixado (0 a 1) */
export const abaixado = (p: Penalti, t: number): number => Math.max(p.maos == null ? 0 : janela(t - p.maos, -0.34, -0.02, 0.06, 0.42), p.pos == null ? 0 : janela(t - p.pos, -0.38, -0.04, 0.08, 0.5));
/** o quanto o goleiro está de braços abertos */
export const deBracosAbertos = (p: Penalti, t: number): number => { const u = t - p.t; return Math.max(janela(u, 7.2, 7.6, 8.7, 9.1), janela(u, 10.1, 10.5, 12.1, 12.6)); };
/** o quanto o i-ésimo que reclama abre os braços para o árbitro */
export const reclama = (p: Penalti, t: number, i: number): number => { const u = t - p.t; return janela(u, 1.1 + i * 0.25, 1.5 + i * 0.25, HORA.reclama - 0.3 + i * 0.2, HORA.reclama + 0.2 + i * 0.2); };
