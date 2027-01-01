// Os movimentos dos jogadores. Chutar, dominar, cabecear, defender e comemorar são posturas (ângulos das juntas) que se misturam
// com a de quem corre; as pernas seguem os pés, presos no chão (passada.ts). Quem usa: o campinho ao vivo (campo.ts), a cena do
// replay (elenco.ts) e a da substituição (troca.ts).
import {Euler, Quaternion, Vector3} from "three";
import {PERNA, type Jogador} from "./corpo.ts";
import type {Maos} from "./goleiro.ts";
import type {Osso} from "./malha.ts";
import {base, com, espelho, giro, janela, lim, mistura, sequencia, suave, type Postura} from "./postura.ts";
import {apoiar, criarMemoria, marcha, suavizar, type Contato, type Corpo, type Guia, type Memoria, type Passada} from "./passada.ts";

// a batida com a perna direita (o espelho para a esquerda): arma, bate e acompanha. Primeiro o chute forte, de peito de pé
const ARMA = com({tronco: 0.02, torce: -0.45, tomba: 0.1, cabeca: 0.25, omE: 0.65, omEa: 1.05, coE: 0.4, omD: -0.5, omDa: 0.55, coD: 0.7, qE: 0.32, qEa: 0.02, jE: 0.42, qD: -0.68, qDa: 0.2, jD: 1.65, tD: -0.6, y: -0.06});
const BATE = com({y: -0.045, tronco: 0.16, torce: 0.1, tomba: 0.16, cabeca: 0.3, omE: 0.1, omEa: 1.1, coE: 0.35, omD: 0.05, omDa: 0.65, coD: 0.5, qE: 0.1, qEa: -0.02, jE: 0.3, qD: 0.5, qDa: 0.12, jD: 0.3, tD: -0.6});
const SEGUE = com({tronco: 0.05, torce: 0.45, tomba: 0.1, cabeca: 0.05, omE: -0.45, omEa: 0.75, coE: 0.45, omD: 0.7, omDa: 0.45, coD: 0.5, qE: -0.05, qEa: 0, jE: 0.16, tE: -0.35, qD: 1.35, qDa: -0.08, jD: 0.28, tD: -0.4, y: 0.04});
// de chapa: o pé aberto, de lado para a bola, e o corpo por cima dela
const ARMA_C = com({tronco: 0.1, torce: -0.34, tomba: 0.09, cabeca: 0.32, omE: 0.45, omEa: 0.95, coE: 0.42, omD: -0.35, omDa: 0.55, coD: 0.6, qE: 0.28, qEa: 0.02, jE: 0.4, qD: -0.46, qDa: 0.34, jD: 1.15, tD: 0.05});
const BATE_C = com({tronco: 0.2, torce: 0.02, tomba: 0.12, cabeca: 0.34, omE: 0.15, omEa: 1, coE: 0.4, omD: -0.05, omDa: 0.6, coD: 0.5, qE: 0.14, qEa: -0.02, jE: 0.32, qD: 0.42, qDa: 0.36, jD: 0.3, tD: 0.15});
const SEGUE_C = com({tronco: 0.12, torce: 0.34, tomba: 0.06, cabeca: 0.1, omE: -0.3, omEa: 0.7, coE: 0.45, omD: 0.4, omDa: 0.45, coD: 0.5, qE: 0, qEa: 0, jE: 0.18, tE: -0.12, qD: 1.02, qDa: 0.08, jD: 0.24, tD: 0.1, y: 0.01});
// o passe: o mesmo pé aberto, num balanço curto, com os braços quase como os de quem anda
const ARMA_P = com({tronco: 0.12, torce: -0.2, tomba: 0.05, cabeca: 0.34, omE: 0.3, omEa: 0.6, coE: 0.55, omD: -0.25, omDa: 0.42, coD: 0.65, qE: 0.24, qEa: 0.02, jE: 0.36, qD: -0.26, qDa: 0.32, jD: 0.78, tD: 0.1});
const BATE_P = com({tronco: 0.18, torce: 0, tomba: 0.07, cabeca: 0.36, omE: 0.1, omEa: 0.6, coE: 0.5, omD: 0, omDa: 0.42, coD: 0.6, qE: 0.14, qEa: 0, jE: 0.3, qD: 0.34, qDa: 0.34, jD: 0.28, tD: 0.15});
const SEGUE_P = com({tronco: 0.12, torce: 0.16, tomba: 0.03, cabeca: 0.12, omE: -0.12, omEa: 0.5, coE: 0.55, omD: 0.24, omDa: 0.36, coD: 0.6, qE: 0.06, qEa: 0, jE: 0.2, qD: 0.66, qDa: 0.16, jD: 0.24, tD: 0.12});
// por baixo da bola (o lançamento, o cruzamento): o corpo vai para trás, e a perna sobe
const ARMA_A = com({...ARMA, tronco: -0.02, tomba: 0.18, omEa: 1.2, qDa: 0.3, jD: 1.45});
const BATE_A = com({...BATE, tronco: -0.08, tomba: 0.24, omEa: 1.25, qD: 0.56, qDa: 0.24, jD: 0.22, tD: -0.35});
const SEGUE_A = com({...SEGUE, tronco: -0.12, tomba: 0.16, qD: 1.5, qDa: -0.02, jD: 0.18, tD: -0.3});
// o voleio: a bola vem na altura da cintura; o corpo tomba para o lado contrário e a perna passa quase na horizontal
const ARMA_V = com({tronco: -0.02, torce: -0.55, tomba: 0.55, cabeca: 0.18, olha: -0.2, omE: 0.95, omEa: 1.25, coE: 0.3, omD: -0.35, omDa: 1.25, coD: 0.45, qE: 0.14, qEa: 0.02, jE: 0.32, qD: -0.15, qDa: 1.05, jD: 1.55, tD: -0.55, y: -0.05});
const BATE_V = com({tronco: -0.08, torce: 0.12, tomba: 0.85, cabeca: 0.2, omE: 0.45, omEa: 1.45, coE: 0.25, omD: 0.15, omDa: 1.2, coD: 0.4, qE: 0.08, qEa: 0, jE: 0.24, qD: 0.95, qDa: 0.85, jD: 0.22, tD: -0.6, y: -0.03});
const SEGUE_V = com({tronco: 0, torce: 0.7, tomba: 0.7, cabeca: 0.05, omE: -0.3, omEa: 1.2, coE: 0.35, omD: 0.8, omDa: 0.9, coD: 0.5, qE: 0, qEa: 0, jE: 0.3, tE: -0.3, qD: 1.45, qDa: 0.35, jD: 0.45, tD: -0.5, y: 0.02});
// a cavadinha e a cobertura: uma cutucada curta por baixo da bola, e a perna para ali
const ARMA_K = com({...ARMA_P, tronco: 0.16, qD: -0.34, jD: 1.05, tD: 0.05, y: -0.04});
const BATE_K = com({...BATE_P, tronco: 0.06, qD: 0.4, qDa: 0.1, jD: 0.34, tD: 0.3, omEa: 0.8, omDa: 0.7, y: -0.03});
const SEGUE_K = com({...SEGUE_P, tronco: -0.12, cabeca: -0.05, qD: 0.72, qDa: 0.08, jD: 0.62, tD: 0.4, omE: 0.3, omEa: 0.95, omD: 0.3, omDa: 0.95});
/** como se bate na bola: forte (de peito de pé), de chapa, num passe, por baixo dela, para ir pelo alto, de voleio ou de cavadinha */
export type Batida = "forte" | "chapa" | "passe" | "alto" | "voleio" | "cava";
// as três posturas e quando o movimento começa, está todo na postura, começa a acabar e acaba (s, a partir do toque)
const BATIDAS: Record<Batida, {q: [Postura, Postura, Postura]; j: [number, number, number, number]}> = {forte: {q: [ARMA, BATE, SEGUE], j: [-0.36, -0.17, 0.2, 0.5]}, chapa: {q: [ARMA_C, BATE_C, SEGUE_C], j: [-0.34, -0.16, 0.17, 0.46]}, passe: {q: [ARMA_P, BATE_P, SEGUE_P], j: [-0.3, -0.13, 0.12, 0.38]}, alto: {q: [ARMA_A, BATE_A, SEGUE_A], j: [-0.36, -0.17, 0.2, 0.52]}, voleio: {q: [ARMA_V, BATE_V, SEGUE_V], j: [-0.4, -0.2, 0.2, 0.55]}, cava: {q: [ARMA_K, BATE_K, SEGUE_K], j: [-0.3, -0.14, 0.12, 0.42]}};
const SOBE = com({tronco: -0.3, cabeca: -0.3, omE: 0.5, omEa: 0.95, coE: 1, omD: 0.5, omDa: 0.95, coD: 1, qE: -0.2, jE: 0.95, tE: -0.5, qD: 0.1, jD: 0.75, tD: -0.5});
const CABECEIA = com({tronco: 0.42, cabeca: 0.25, omE: -0.5, omEa: 0.8, coE: 1.1, omD: -0.5, omDa: 0.8, coD: 1.1, qE: 0.35, jE: 0.4, tE: -0.5, qD: 0.2, jD: 0.55, tD: -0.5});
// o goleiro na espera, com os joelhos dobrados e as mãos na frente (o lance dele está em goleiro.ts)
export const ESPERA = com({tronco: 0.42, cabeca: -0.32, omE: 0.35, omEa: 0.5, coE: 1.05, omD: 0.35, omDa: 0.5, coD: 1.05, qE: 0.62, qEa: 0.24, jE: 0.98, tE: 0.36, qD: 0.62, qDa: 0.24, jD: 0.98, tD: 0.36});
export const VIBRA = com({tronco: -0.12, cabeca: -0.22, omE: 2.55, omEa: 0.5, coE: 0.4, omD: 2.55, omDa: 0.5, coD: 0.4});
// correndo de braços abertos; o soco no ar, que sobe e desce; e o abraço
export const ABERTOS = com({tronco: -0.08, cabeca: -0.2, omE: 0.35, omEa: 1.5, coE: 0.15, omD: 0.35, omDa: 1.5, coD: 0.15});
const SOCO_A = com({tronco: 0.02, torce: 0.12, cabeca: -0.08, omE: 0.35, omEa: 0.35, coE: 1.5, omD: 1.35, omDa: 0.35, coD: 2.1}), SOCO_B = com({tronco: -0.1, torce: -0.12, cabeca: -0.22, omE: 0.1, omEa: 0.35, coE: 1.3, omD: 2.65, omDa: 0.2, coD: 0.55});
export const soco = (s: number): Postura => mistura(SOCO_A, SOCO_B, 0.5 + 0.5 * Math.sin(s * 8.5));
export const ABRACA = com({tronco: 0.16, cabeca: 0.05, omE: 1.35, omEa: 0.6, coE: 0.65, omD: 1.35, omDa: 0.6, coD: 0.65});
export const CABISBAIXO = com({tronco: 0.2, cabeca: 0.62, omE: 0, omEa: 0.12, coE: 0.2, omD: 0, omDa: 0.12, coD: 0.2});
export const LAMENTA = com({tronco: 0.12, cabeca: 0.42, omE: 2.15, omEa: 0.75, coE: 2.25, omD: 2.15, omDa: 0.75, coD: 2.25});
/** o que alguém sente com um gol, de longe ou de perto: os companheiros vibram, cada um do seu jeito; quem sofreu põe a mão na cintura ou na cabeça, ou
 *  baixa a cabeça (i: quem é; s: desde o gol) */
export const comemora = (i: number, s: number): Postura => i % 3 === 0 ? soco(s + i) : i % 3 === 1 ? VIBRA : ABERTOS;
export const sofre = (i: number): Postura => [CINTURA, LAMENTA, CABISBAIXO][i % 3];
export const CINTURA = com({tronco: 0.12, cabeca: 0.42, omE: -0.42, omEa: 0.72, coE: 1.5, omD: -0.42, omDa: 0.72, coD: 1.5});

const PARADO = com({tronco: 0.12, qE: 0.2, jE: 0.36, tE: 0.16, qD: 0.2, jD: 0.36, tD: 0.16, qEa: 0.12, qDa: 0.12, coE: 0.6, coD: 0.6, omEa: 0.24, omDa: 0.24, y: 0});
/** a postura p com a batida, u segundos depois do toque (antes dele, arma), com a perna direita ou a esquerda */
export function chutando(p: Postura, u: number, forca: number, direita: boolean, jeito: Batida = "forte"): Postura {
  if (u < -0.4 || u > 0.55) return p;
  const [a, b, c] = BATIDAS[jeito].q, mov = sequencia([[-0.14, a], [0, b], [0.17, c]], u);
  return mistura(p, direita ? mov : espelho(mov), noChute(u, forca, jeito));
}
// os gestos do campinho ao vivo (campo.ts), com a perna direita (o espelho para a esquerda)
const DOMINA = com({tronco: 0.1, torce: -0.12, cabeca: 0.38, omE: 0.2, omEa: 0.75, coE: 0.5, omD: -0.1, omDa: 0.6, coD: 0.6, qE: 0.2, qEa: 0.02, jE: 0.42, tE: 0.18, qD: 0.62, qDa: 0.16, jD: 0.5, tD: 0.15});
const ESTICA = com({tronco: 0.34, torce: 0.2, tomba: 0.12, cabeca: 0.1, omE: 0.9, omEa: 0.85, coE: 0.5, omD: -0.7, omDa: 0.7, coD: 0.5, qE: 0.55, qEa: 0.12, jE: 1.35, tE: 0.3, qD: 1.12, qDa: 0.06, jD: 0.2, tD: -0.1});
const SEGURA = com({tronco: 0.12, cabeca: 0.12, omE: 0.75, omEa: 0.12, coE: 1.35, omD: 0.75, omDa: 0.12, coD: 1.35, qE: 0.14, jE: 0.24, qD: 0.14, jD: 0.24});
/** quem segura a bola acima da cabeça, no lateral */
export const NAS_MAOS = com({tronco: -0.1, cabeca: 0.05, omE: 2.3, omEa: 0.1, coE: 1.1, omD: 2.3, omDa: 0.1, coD: 1.1});
const ERGUE = com({tronco: -0.04, cabeca: -0.08, omE: 2.75, omEa: 0.16, coE: 0.35, omD: 2.75, omDa: 0.16, coD: 0.35, qEa: 0.12, qDa: 0.12});
const daPerna = (p: Postura, direita: boolean) => direita ? p : espelho(p);
/** amortece a bola que chega em u = 0, com o lado de dentro do pé */
export const dominando = (p: Postura, u: number, direita: boolean) => mistura(p, daPerna(DOMINA, direita), janela(u, -0.24, -0.03, 0.06, 0.3) * 0.85);
/** estica a perna para tomar a bola em u = 0 */
export const dividindo = (p: Postura, u: number, direita: boolean) => mistura(p, daPerna(ESTICA, direita), janela(u, -0.2, -0.02, 0.12, 0.45));
/** sobe e cabeceia em u = 0 */
export function cabeceando(p: Postura, u: number, pulo = 0.34): Postura {
  const q = mistura(p, sequencia([[-0.12, SOBE], [0.01, CABECEIA]], u), janela(u, -0.34, -0.14, 0.12, 0.42)); return {...q, y: q.y + pulo * Math.max(0, 1 - (u / 0.32) ** 2)};
}
/** com a bola nas mãos (o goleiro); k: quanto (0 a 1) */
export const segurando = (p: Postura, k: number, alto = false) => { const q = mistura(p, alto ? NAS_MAOS : SEGURA, k); return {...q, qE: p.qE, jE: p.jE, tE: p.tE, qD: p.qD, jD: p.jD, tD: p.tD}; };
/** andando e batendo palmas para a torcida, com as mãos na altura do rosto */
export const aplaudindo = (p: Postura, t: number, k: number): Postura => { const a = 0.07 + 0.2 * Math.abs(Math.sin(t * 9)), b = {...p, omE: 1.55, omEa: a - 0.3, coE: 1.15, omD: 1.55, omDa: a - 0.3, coD: 1.15}; return mistura(p, b, k); };
/** de pé, com a placa erguida acima da cabeça */
export const erguendo = (k: number) => mistura(PARADO, ERGUE, k);
// o empurrão numa disputa: os braços no adversário, o corpo na frente
const EMPURRA = com({tronco: 0.3, torce: 0.22, cabeca: 0.1, omE: 1.15, omEa: 0.3, coE: 0.75, omD: 1.4, omDa: 0.12, coD: 0.35});
/** o árbitro: apita correndo, mostra o cartão no alto e chama o atendimento; e quem reclama com ele, de braços abertos */
export const APITA = com({cabeca: -0.05, omD: 1.15, omDa: -0.1, coD: 2.35}), MOSTRA = com({tronco: -0.02, cabeca: -0.08, omE: 0.05, omEa: 0.16, coE: 0.35, omD: 2.72, omDa: 0.16, coD: 0.16}), CHAMA = com({cabeca: -0.1, omE: 0.1, omEa: 0.2, coE: 0.4, omD: 2.3, omDa: 0.5, coD: 0.5});
export const RECLAMA = com({tronco: 0.14, cabeca: -0.12, omE: 0.75, omEa: 0.75, coE: 0.85, omD: 0.75, omDa: 0.75, coD: 0.85});
/** a postura q da cintura para cima (as pernas seguem na passada), o quanto k */
export const deCima = (p: Postura, q: Postura, k: number): Postura => { const r = mistura(p, q, k); return {...r, qE: p.qE, qEa: p.qEa, jE: p.jE, tE: p.tE, qD: p.qD, qDa: p.qDa, jD: p.jD, tD: p.tD, y: p.y}; };
const PEITO = com({tronco: -0.3, cabeca: 0.42, omE: -0.35, omEa: 0.95, coE: 0.9, omD: -0.35, omDa: 0.95, coD: 0.9, qE: 0.05, jE: 0.3, qD: 0.05, jD: 0.3});
/** o que o corpo faz além de correr; u: quantos segundos depois do toque (antes dele, negativo) */
export interface Gesto {tipo: "chute" | "domina" | "cabeca" | "bote" | "peito" | "tranco"; u: number; direita: boolean; forca?: number; jeito?: Batida; /** no cabeceio, a altura do salto (m) */ pulo?: number}
// a postura com o gesto, e o quanto cada perna (esquerda e direita) sai da passada para fazê-lo
function comGesto(p: Postura, {tipo, u, direita, forca = 1, jeito, pulo}: Gesto): [Postura, [number, number]] {
  const uma = (k: number): [number, number] => direita ? [0, k] : [k, 0];
  if (tipo === "chute") return [chutando(p, u, forca, direita, jeito), uma(noChute(u, forca, jeito))];
  if (tipo === "domina") return [dominando(p, u, direita), uma(janela(u, -0.24, -0.03, 0.06, 0.3) * 0.7)];
  if (tipo === "bote") return [dividindo(p, u, direita), uma(janela(u, -0.2, -0.02, 0.12, 0.45))];
  if (tipo === "tranco") return [deCima(p, direita ? EMPURRA : espelho(EMPURRA), janela(u, -0.28, -0.04, 0.16, 0.5)), [0, 0]];
  if (tipo === "peito") return [mistura(p, PEITO, janela(u, -0.28, -0.04, 0.08, 0.34)), [0, 0]];
  const k = janela(u, -0.24, -0.1, 0.14, 0.34); return [cabeceando(p, u, pulo), [k, k]];
}
/** o corpo de quem está em pé: a corrida, o gesto e as pernas nos pés da passada. por: muda a postura antes de as pernas serem
 *  resolvidas; chave: o gesto em curso (quando muda, um passa ao outro aos poucos). Devolve a postura e a altura do quadril (m) */
export function emPe(s: Passada, m: Memoria, c: Corpo, E: number, agora: number, gesto: Gesto | null = null, toque: Contato | null = null, chave: unknown = null, por?: (p: Postura) => Postura, guia: Guia | null = null): {postura: Postura; alt: number} {
  let p = marcha(s, c.dir), solta: [number, number] = [0, 0]; if (por) p = por(p); if (gesto) [p, solta] = comGesto(p, gesto);
  const r = suavizar(m, p, chave, solta, agora), postura = apoiar(r.postura, s, c, E, r.solta, toque, agora, guia); m.ultima = postura; m.alt = s.alt; return {postura, alt: s.alt};
}
/** o goleiro na espera, de frente para a bola (as pernas são as da passada dele) */
export const naEspera = (p: Postura): Postura => ({...ESPERA, torce: p.torce * 0.4, tomba: p.tomba * 0.6, omE: ESPERA.omE + p.omE * 0.15, omD: ESPERA.omD + p.omD * 0.15});
/** o quanto o corpo está na batida (0 a 1) */
export const noChute = (u: number, forca: number, jeito: Batida = "forte") => janela(u, ...BATIDAS[jeito].j) * lim(forca / 1.6, 0.25, 1);

// o quadril na altura da perna de apoio
const daPernaDe = (q: number, a: number, joelho: number) => Math.cos(a) * (PERNA.coxa * Math.cos(q) + PERNA.canela * Math.cos(q - joelho)) + PERNA.pe;
const naPerna = (p: Postura) => Math.max(daPernaDe(p.qE, p.qEa, p.jE), daPernaDe(p.qD, p.qDa, p.jD)) + PERNA.encaixe;
/** a altura do quadril (m) de quem está na postura p, sem a passada: de pé, a da perna de apoio; deitado, a largura do corpo */
export const alturaDe = (p: Postura) => { const d = Math.min(1, Math.abs(p.deita) / 1.5) * Math.PI / 2; return naPerna(p) * Math.cos(d) + 0.17 * Math.sin(d); };
const pq = new Quaternion(), pk = new Quaternion(), pr = new Euler();
/** põe o corpo na postura, com o pé de apoio no chão; ou o quadril na altura dada: pés, a da passada, já resolvida com as
 *  pernas. solo: o quanto o corpo está no chão (chao.ts): aí o pé não procura o gramado */
export function posar(j: Jogador, p: Postura, quadril?: [number, number], pes?: number, solo = 0) {
  const o = j.ossos; o.quadril.position.y = (pes ?? alturaDe(p)) + p.y;
  // fora do chão, na altura dada; os pés nunca entram na grama
  if (quadril && solo) o.quadril.position.y += (quadril[0] - o.quadril.position.y) * quadril[1];
  else if (quadril) o.quadril.position.y = Math.max(o.quadril.position.y + (quadril[0] - o.quadril.position.y) * quadril[1], (naPerna(p) + 0.05) * Math.cos(Math.min(1.5, Math.abs(p.deita))));
  o.quadril.rotation.set(p.tronco * 0.25 + p.rola, p.torce * -0.3, -p.deita);
  o.coluna.rotation.set(p.tronco * 0.45, p.torce * 0.6, -p.tomba * 0.5); o.peito.rotation.set(p.tronco * 0.3, p.torce * 0.7, -p.tomba * 0.5);
  o.pescoco.rotation.set(p.cabeca * 0.4, p.olha * 0.5, 0); o.cabeca.rotation.set(p.cabeca * 0.6, p.olha * 0.5, 0);
  for (const [s, E] of [[1, "E"], [-1, "D"]] as const) {
    const q = E === "E" ? [p.omE, p.omEa, p.coE, p.qE, p.qEa, p.jE, p.tE] : [p.omD, p.omDa, p.coD, p.qD, p.qDa, p.jD, p.tD];
    o[`ombro${E}`].rotation.set(-q[0], 0, s * q[1]); o[`cotovelo${E}`].rotation.set(-q[2], 0, 0); o[`punho${E}`].rotation.set(-0.08, 0, 0);
    // o quadril inclinado com o tronco não leva a perna junto
    o[`coxa${E}`].rotation.set(-q[3] - p.tronco * 0.25, 0, s * q[4]); o[`joelho${E}`].rotation.set(q[5], 0, 0); if (pes == null) o[`pe${E}`].rotation.set(-q[6], 0, 0);
    else {
      // a sola fica de cara para o chão e aponta para a frente do corpo, por mais que a perna abra ou a bacia gire
      const abre = s * (q[4] - lim(q[4], -0.6, 0.6)); pq.setFromEuler(pr.set(p.tronco * 0.25 + p.rola, p.torce * -0.3, 0)).multiply(o[`coxa${E}`].quaternion).multiply(o[`joelho${E}`].quaternion).invert();
      o[`pe${E}`].quaternion.copy(pq).multiply(pk.setFromEuler(pr.set(p.rola + q[5] - q[3] - q[6], 0, abre)));
      if (solo) o[`pe${E}`].quaternion.slerp(pk.setFromEuler(pr.set(-q[6], 0, 0)), solo);
    }
  }
}
// o que encosta no gramado e a que distância do osso fica a pele (m)
const ENCOSTA: [Osso, number, number, number][] = [["peE", 0, 0, 0.045], ["peD", 0, 0, 0.045], ["peE", -0.08, 0.13, 0], ["peD", -0.08, 0.13, 0], ["peE", -0.07, -0.05, 0], ["peD", -0.07, -0.05, 0], ["joelhoE", 0, 0.02, 0.055], ["joelhoD", 0, 0.02, 0.055], ["quadril", -0.02, -0.03, 0.12], ["peito", 0.08, 0, 0.13], ["ombroE", 0, 0, 0.06], ["ombroD", 0, 0, 0.06], ["cotoveloE", 0, 0, 0.045], ["cotoveloD", 0, 0, 0.045], ["punhoE", -0.05, 0, 0.035], ["punhoD", -0.05, 0, 0.035], ["cabeca", 0.1, 0, 0.1]];
const PC = new Vector3();
/** o corpo que está no chão se assenta nele: a parte mais baixa encosta no gramado. k: quanto (0 a 1); livre: quanto ele ainda está no
 *  ar (aí só sobe, se algo entraria no chão) */
export function assentar(j: Jogador, k: number, livre: number) {
  j.raiz.updateMatrixWorld(true); const e = j.raiz.scale.x; let m = 9; for (const [o, y, z, r] of ENCOSTA) m = Math.min(m, j.ossos[o].localToWorld(PC.set(0, y, z)).y / e - r);
  j.ossos.quadril.position.y -= m < 0 ? m * k : m * k * (1 - livre);
}
const S = new Vector3(), A = new Vector3(), H0 = new Vector3(), QP = new Quaternion(), QM = new Quaternion(), ES = new Vector3();
/** leva as mãos até o alvo (no mundo): dobra o cotovelo o quanto a distância pede e vira o ombro, a partir da postura em que
 *  o braço já está. Depois de posar e de pôr o corpo no lugar */
export function alcancar(j: Jogador, m: Maos) {
  j.raiz.updateMatrixWorld(true);
  for (const [[alvo, k], lado, E] of [[m.E, 1, "E"], [m.D, -1, "D"]] as const) {
    if (k <= 0.001) continue;
    const o = j.ossos, om = o[`ombro${E}`], co = o[`cotovelo${E}`], pu = o[`punho${E}`]; om.getWorldPosition(S); om.parent!.getWorldQuaternion(QP); om.getWorldScale(ES);
    // cada mão de um lado da bola, um pouco atrás dela
    A.set(...alvo).sub(S).divideScalar(ES.x).applyQuaternion(QP.invert()); if (m.bola) { A.x += lado * 0.075 * m.bola; A.z -= 0.1 * m.bola; }
    const L1 = co.position.length(), L2 = pu.position.length() + 0.085, d = Math.min(A.length(), (L1 + L2) * 0.992), dobra = Math.PI - Math.acos(lim((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    H0.set(0, -Math.cos(dobra) * L2, Math.sin(dobra) * L2).add(co.position).normalize().applyQuaternion(om.quaternion); A.normalize();
    QM.setFromUnitVectors(H0, A).multiply(om.quaternion); om.quaternion.slerp(QM, k); co.rotation.x += (-dobra - co.rotation.x) * k;
  }
}
