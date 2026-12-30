// O que se ouve na partida, quando e em que volume, na versão web e no app: a torcida ao fundo, os barulhos do campinho, os de uma cena
// (o replay ou a que se revê depois) e os do relógio (apitos, e o gol que não tem cena). Só lê o que já aconteceu: não sorteia nem muda
// nada no jogo. Os sons: sons.ts
import {foiFalta, temCasos, type AoVivo, type Passo} from "@jogo/motor/aovivo";
import type {Roteiro} from "@jogo/motor/replay";
import type {Jogo, JogoFeito, Lado, Partida} from "@jogo/motor/tipos";
import type {NomeSom} from "./sons.ts";

/** um som para tocar: em que volume (0 a 1), quanto mais agudo (acima de 1) ou mais grave, e daqui a quantos ms */
export interface Toca {som: NomeSom; vol: number; tom?: number; em?: number}
/** o que fez barulho no campinho, e com que força (0 a 1). l: o time que chutou */
export interface Barulho {tipo: "toque" | "chute" | "luva" | "quase" | "falta" | "autoriza"; forca: number; l?: Lado}

type Jogando = Partial<Pick<Partida, "pub" | "cap"> & Pick<JogoFeito, "pu" | "cp">> & {neutro?: unknown};
/** quanto do estádio está cheio (0 a 1) */
export const cheio = (P: Jogando): number => { const n = P.pub ?? P.pu, c = P.cap ?? P.cp; return n && c ? Math.max(0.1, Math.min(1, n / c)) : 0.55; };
/** a torcida ao fundo (0 a 1): mais alta com o estádio cheio e com o ataque perto do gol (perigo: 0 a 1) */
export const fundo = (P: Jogando, perigo: number): number => (0.09 + 0.11 * cheio(P)) * (1 + 0.8 * Math.max(0, Math.min(1, perigo)));
/** quanto o estádio vibra com o time l: a arquibancada é do mandante, e no campo neutro as duas torcidas se dividem */
const vibra = (P: Jogando, l: Lado) => (P.neutro ? 0.85 : l === "h" ? 1 : 0.32) * (0.6 + 0.4 * cheio(P));
const gol = (P: Jogando, l: Lado, em = 0): Toca => ({som: "gol", vol: vibra(P, l), ...(em ? {em} : {})});
// o "uuh" é de quem quase marcou, e do alívio de quem quase levou
const uuh = (P: Jogando, l: Lado, k = 1, em = 0): Toca => ({som: "uuh", vol: 0.5 * k * (0.55 + 0.45 * vibra(P, l)), ...(em ? {em} : {})});
/** n apitos seguidos, o último comprido (um só: curto) */
export const apitos = (n: number): Toca[] => Array.from({length: n}, (_, i): Toca => ({som: n > 1 && i === n - 1 ? "apitao" : "apito", vol: 0.3, em: i * 520}));
/** o começo de um tempo */
export const APITA: readonly Toca[] = [{som: "apitao", vol: 0.28}];
/** o árbitro marca uma falta ou um pênalti */
export const MARCA: readonly Toca[] = [{som: "apitao", vol: 0.26}];
/** em 4x o jogo passa depressa demais: só a torcida, o apito e o gol */
export const cabe = (G: Pick<Jogo, "vel">, l: readonly Toca[]): readonly Toca[] => (G.vel || 1) < 4 ? l : l.filter(x => x.som === "gol" || x.som === "apito" || x.som === "apitao");

// dois toques seguidos nunca soam iguais
const TONS = [1, 0.93, 1.06, 0.97, 1.11, 0.9];
/** o som do n-ésimo barulho do campinho */
export function doCampo(P: Jogando, b: Barulho, n: number): Toca {
  const tom = TONS[n % TONS.length], f = Math.max(0, Math.min(1, b.forca));
  switch (b.tipo) {
    case "toque": return {som: "toque", vol: 0.12 + 0.2 * f, tom};
    case "chute": return {som: "chute", vol: 0.36 + 0.22 * f, tom};
    case "luva": return {som: "luva", vol: 0.5, tom};
    case "quase": return uuh(P, b.l ?? "h", 0.45 + 0.55 * f);
    case "falta": return MARCA[0];
    case "autoriza": return {som: "apito", vol: 0.22};
  }
}

export interface NaCena extends Toca {/** quando, na cena (0 a 1) */ t: number}
/** os sons de uma cena da partida P, na ordem: os toques, o chute, a defesa ou a trave, e a torcida */
export function daCena(P: Jogando, rot: Pick<Roteiro, "l" | "jogada" | "toques" | "tGol" | "fim" | "salto" | "disp">): NaCena[] {
  const o: NaCena[] = [], fim = rot.fim || "gol", antes = rot.toques.filter(t => t < rot.tGol - 1e-3), bate = antes.at(-1) ?? 0, penal = rot.disp != null || /^pen/.test(rot.jogada);
  // o árbitro autoriza a cobrança
  if ((penal || /^fal/.test(rot.jogada)) && bate > 0.1) o.push({t: 0.02, som: "apito", vol: 0.22});
  antes.forEach((t, i) => o.push(t === bate ? {t, som: "chute", vol: 0.55} : {t, som: "toque", vol: 0.26, tom: TONS[i % TONS.length]}));
  // o chute que dá rebote bate antes no goleiro
  if (rot.salto?.bola != null && rot.salto.bola < rot.tGol - 1e-3) o.push({t: rot.salto.bola, som: "luva", vol: 0.5});
  if (fim === "gol") o.push({t: rot.tGol, ...gol(P, rot.l)});
  else {
    if (fim === "def") o.push({t: rot.tGol, som: "luva", vol: 0.6}); if (fim === "trave") o.push({t: rot.tGol, som: "trave", vol: 0.6}); if (fim === "linha") o.push({t: rot.tGol, som: "chute", vol: 0.4});
    o.push({t: rot.tGol, ...uuh(P, rot.l, fim === "trave" ? 1.25 : 1, fim === "fora" ? 0 : 90)});
  }
  return o.sort((a, b) => a.t - b.t);
}
/** a torcida ao fundo durante uma cena: cresce até a jogada se resolver (t: 0 a 1) */
export const fundoDaCena = (P: Jogando, rot: Pick<Roteiro, "tGol">, t: number): number => fundo(P, t < rot.tGol ? 0.3 + 0.7 * t / rot.tGol : 1);
/** toca os sons de uma cena à medida que ela anda. ate(t): a cena chegou a t (0 a 1); os de antes de desde já passaram. pula(): ela foi
 *  pulada, e o gol que ninguém viu entrar ainda se ouve */
export function trilhaDaCena(P: Jogando, rot: Parameters<typeof daCena>[1], toca: (l: Toca[]) => void, desde = 0) {
  const l = daCena(P, rot).filter(x => x.t >= desde);
  const sai = (n: number) => { if (n) toca(l.splice(0, n).map(({t: _, ...x}) => x)); };
  return {ate(t: number) { let n = 0; while (n < l.length && l[n].t <= t) n++; sai(n); }, pula() { const g = l.find(x => x.som === "gol"); l.length = 0; if (g) { const {t: _, ...x} = g; toca([x]); } }};
}

/** o que se anota antes de um disparo do relógio, para saber o que aconteceu nele */
export interface Era {cartoes: number; penK: number}
const cartoes = (P: Partida) => { let n = 0; for (const e of P.ev) if (e[1] === "am" || e[1] === "vm") n++; return n; };
export const eraDe = (P: Partida | null | undefined): Era | null => P ? {cartoes: cartoes(P), penK: P.penK ?? 0} : null;
/** os sons do que o relógio acaba de contar no seu jogo P (r: a volta de passo): os apitos do intervalo e do fim, o gol e a cobrança
 *  que não têm cena (nem acontecem no campinho), e o cartão que não passa no campinho */
export function doPasso(G: Jogo, vv: AoVivo, P: Partida, era: Era, r: Passo): Toca[] {
  if (r.o === "fim") return apitos(3);
  if (r.o === "intervalo") return apitos(2);
  if (r.o === "cobranca") {
    const c = (P.penK ?? 0) > era.penK && !vv.penLer ? P.pen?.seq?.[era.penK] : null;
    return c ? [{som: "chute", vol: 0.5}, c[2] ? gol(P, c[0], 380) : uuh(P, c[0], 1, 380)] : [];
  }
  const o: Toca[] = []; if (r.gol && !vv.gol?.rep && !vv.gol?.campo) o.push(gol(P, r.gol));
  if (cartoes(P) > era.cartoes && !temCasos(G, vv)) o.push({som: "apito", vol: 0.24});
  return o;
}
/** o apito de um caso no campinho visto de cima, quando a falta acontece */
export const doCaso = (c: Parameters<typeof foiFalta>[0]): Toca[] => foiFalta(c) || c.tipo !== "les" ? [...MARCA] : [{som: "apito", vol: 0.24}];
