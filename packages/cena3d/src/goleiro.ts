// O goleiro no lance: o que ele faz depende de onde a bola vai e de quanto tempo ele tem. Na ponte, carrega na perna do lado
// da bola, empurra o chão e voa; o quadril faz uma curva só, do impulso à queda, e as mãos chegam à bola na hora em que ela
// passa (movimento.ts leva os braços até lá). No gol, a bola passa a um palmo das luvas: ele se joga sempre para o lado dela,
// atrasado. Para o outro lado, só quando a narração diz que ele foi enganado (no contrapé, no desvio, na paradinha, no drible). Fora do
// gol, cara a cara, cai aos pés de quem chuta, com o braço esticado para onde a bola passa. De lado, ele só anda devagar: para chegar
// longe, salta. Tempos em segundos da cena; distâncias em metros do corpo.
import type {Roteiro} from "@jogo/motor/replay";
import type {P3} from "./estadio.ts";
import {com, espelho, lim, mistura, sequencia, suave, type Postura} from "./postura.ts";
import type {Voo} from "./voo.ts";

// FRENTE: ele não passa para trás da linha do gol nem da trave; ALCANCE: do quadril até a mão, com o braço esticado ao longo
// do corpo; DEITADO: a altura do quadril no chão; GRAV: a queda; REAGE: quanto ele demora para sair depois do chute
const FRENTE = 1, ALCANCE = 1.02, DEITADO = 0.19, GRAV = 9.81, REAGE = 0.2;
// ini: quando ele sai; leva: quanto demora do começo do salto até o corpo todo esticado
interface Ponte {tipo: "ponte"; lado: 1 | -1; x0: number; z0: number; x: number; z: number; alto: number; giro: number; ini: number; leva: number; alvo: P3; uma: boolean; pega: boolean; /** saltou para o lado errado */ erra: boolean}
interface EmPe {tipo: "empe"; pega: boolean; x0: number; z0: number; x: number; z: number; alto: number; ini: number; alvo: P3}
/** a bola passa por cima dele, em quando: ele se estica e não alcança */
interface Encobre {tipo: "encobre"; ini: number; quando: number; alvo: P3}
/** pega a bola no alto, de costas para o gol, e fica com ela no peito */
interface Segura {tipo: "segura"; ini: number; /** salta para pegá-la (m) */ pulo?: number}
/** sai do gol e soca a bola no alto, com os dois punhos */
interface Soca {tipo: "soca"; ini: number}
interface Olha {tipo: "olha"}
export type Plano = Ponte | EmPe | Encobre | Segura | Soca | Olha;
/** o instante do lance dele (0 a 1): o do gol ou da defesa; no chute que dá rebote, o da primeira defesa */
export const lanceDele = (rot: Pick<Roteiro, "tGol" | "salto">) => rot.salto?.bola ?? rot.tGol;
/** a narração diz que ele foi para o outro lado */
const ENGANA = /:(ctr|desvio)\b|^pen:(desloca|meio|cav|parad)\b/, /** e que nem deu tempo de se mexer: o salto sai tarde, e curto */ TARDE = /^pen:alto\b|^fal:cima\b/, /** a partir de quanto do gol ele está cara a cara com quem chuta */ FORA = 4.6;
/** o quanto ele fica à frente da linha, pela distância da bola ao meio do gol (m): perto, colado; com ela longe, quase fora da área */
const ADIANTA: readonly (readonly [bola: number, sai: number])[] = [[0, 1.2], [8, 1.9], [16, 2.7], [24, 4], [32, 6.4], [42, 8.6], [55, 11.6], [70, 14.4], [110, 15]];
export const adiantado = (m: number): number => { let i = 1; while (i < ADIANTA.length - 1 && m > ADIANTA[i][0]) i++; const [a, b] = [ADIANTA[i - 1], ADIANTA[i]]; return a[1] + (b[1] - a[1]) * lim((m - a[0]) / (b[0] - a[0])); };
/** cara a cara com quem leva a bola, a m metros do gol: ele sai para fechar o ângulo */
export const fechaOAngulo = (m: number): number => lim(m * 0.42 + 0.9, 1.8, 6.2);
type Dele = Pick<Roteiro, "tGol" | "fim" | "segura" | "salto"> & Partial<Pick<Roteiro, "dribles" | "jogada">>;
const enganado = (rot: Dele) => ENGANA.test(rot.jogada ?? "") || !!rot.dribles?.some(d => d.de === "g");
/** por onde a bola passa por ele: na linha do gol (ou onde ele a defende) ou, com ele fora do gol, na altura dele. [x, z, altura, quando] */
function passa(rot: Dele, voo: Pick<Voo, "chute" | "bola">, pos: (t: number) => [number, number]): [number, number, number, number] {
  const tg = lanceDele(rot), z0 = pos(voo.chute)[1]; if (z0 > FORA && !rot.salto && rot.fim !== "def") for (let k = 1; k < 48; k++) { const t = voo.chute + (tg - voo.chute) * k / 48, [x, z, h] = voo.bola(t); if (z <= pos(t)[1]) return [x, z, h, t]; }
  return [...voo.bola(tg) as [number, number, number], tg];
}
/** no gol, a bola não passa por dentro dele: o passo que ele dá antes do chute, para ter de se jogar nela (no x da cena) */
export function passoDoGoleiro(rot: Dele, voo: Pick<Voo, "chute" | "bola">, pos: (t: number) => [number, number], E: number): number {
  if (rot.fim === "def" || rot.segura || rot.salto?.bola != null || enganado(rot)) return 0; const [bx, , bh] = passa(rot, voo, pos), falta = (bx - pos(rot.salto ? Math.min(rot.salto.t, voo.chute) : voo.chute)[0]) / E;
  return (bh / E > 1.7 && !TARDE.test(rot.jogada ?? "")) || Math.abs(falta) > 0.95 ? 0 : (falta - (falta >= 0 ? 0.95 : -0.95)) * E;
}
/** o que o goleiro faz. pos: onde ele está em cada instante no roteiro (x, z), até o salto; dur: a duração da cena (s);
 *  antes: quanto antes do chute ele já pode sair (s) */
export function planoDoGoleiro(rot: Dele, voo: Pick<Voo, "chute" | "bola">, pos: (t: number) => [number, number], dur: number, E: number, antes = 0.3): Plano {
  const pulo = rot.salto, tg = lanceDele(rot), [bx, bz, bh, tb] = passa(rot, voo, pos), [x0, z0] = pos(pulo ? Math.min(pulo.t, voo.chute) : voo.chute), [x1, z1] = pulo ? [pulo.x, pulo.y] : pos(Math.min(1, tg + 0.08 / dur)), pega = rot.fim === "def" || pulo?.bola != null, tempo = pulo?.bola != null ? (tg - pulo.t) * dur + 0.1 : (tg - voo.chute) * dur;
  if (rot.segura) return {tipo: "segura", ini: -0.5};
  if (z0 > FORA && !pulo && !pega && tb < tg) {
    // fora do gol: se a bola vai por cima, ele estica os braços quando ela passa; senão, cai aos pés de quem chuta, para o lado dela
    const quando = (tb - tg) * dur; if (bh > 1.9 * E) return {tipo: "encobre", ini: quando - 0.5, quando, alvo: [bx, bh - 0.45 * E, bz]};
    const falta = (bx - x0) / E, lado: 1 | -1 = falta >= 0 ? 1 : -1, H = lim(bh / E, 0.1, 1.5), giro = 1.78 - 0.92 * suave((H - 0.25) / 1.75), dx = Math.max(0.5, Math.abs(falta) - 0.4), sai = -tempo - 0.1, leva = lim(quando + 0.05 - sai, 0.34, 0.5);
    return {tipo: "ponte", lado, x0, z0, x: x0 + lado * lim(dx - ALCANCE * Math.sin(giro), -0.25, 2.2) * E, z: z0, alto: lim(H - ALCANCE * Math.cos(giro), 0.24, 1.55), giro, ini: sai, leva, alvo: [x0 + lado * dx * E, Math.max(0.12 * E, bh - 0.1 * E), bz], uma: false, pega, erra: false};
  }
  // quanto mais longe a bola, mais demorado o salto: ele reage ao chute, mas, para chegar a tempo num chute de perto, sai antes
  const vai = (x1 - x0) / E, falta = (bx - x0) / E, L = lim(Math.max(tempo - REAGE, 0.34 + 0.13 * Math.hypot(falta, (z0 - Math.max(FRENTE, bz)) / E)), 0.34, Math.min(0.68, Math.max(0.34, tempo + antes))), alto = lim(bh / E, 0.1, 2.35);
  // em cima dele: defende em pé (ou agachado); no gol, chega atrasado e a bola passa por cima (ou por baixo) das mãos
  // (cara a cara, com a bola no chão, ele se joga nela)
  const pes = pega && z0 > FORA && alto < 0.6 && !pulo; if (pega && Math.abs(falta) < 0.55 && !pes) return {tipo: "empe", pega, x0, z0, x: bx, z: Math.max(FRENTE, bz - 0.42 * E), alto, ini: -L, alvo: [bx, bh, bz]};
  // por cima dele, a bola passa das mãos
  const erra = !pega && enganado(rot), tarde = !pega && TARDE.test(rot.jogada ?? ""), cima = alto > 1.7 && !tarde; if (!pega && !erra && cima && Math.abs(falta) < 0.8) return {tipo: "empe", pega, x0, z0, x: x0 + (bx - x0) * 0.6, z: Math.max(FRENTE, z0 - 0.4 * E), alto, ini: -Math.max(L, 0.55), alvo: [bx, bh - 0.12 * E, FRENTE + 0.35 * E]};
  // para o lado da bola; enganado, para onde o roteiro o manda (se não é o dela) ou para o outro
  const outro = Math.abs(vai) >= 0.35 && (Math.sign(vai) !== Math.sign(falta) || Math.abs(vai) > Math.abs(falta) + 0.9), lado: 1 | -1 = (!erra ? falta : outro ? vai : -falta) >= 0 ? 1 : -1, H = !erra ? alto : 0.62;
  // para baixo, o corpo cai deitado (um pouco além da horizontal); para o ângulo, sobe inclinado
  const giro = 1.78 - 0.92 * suave((H - 0.25) / 1.75), dx = erra ? lim(Math.abs(vai) + 0.35, 1.3, 2.05) : tarde ? lim(Math.abs(falta) - 0.47, 0.5, 1.5) : Math.max(pes ? 0 : 0.5, Math.abs(falta) - (pega ? 0 : 0.47));
  const x = lim(dx - ALCANCE * Math.sin(giro), pes ? -0.9 : -0.25, 2.2), y = lim(H - ALCANCE * Math.cos(giro), 0.24, 1.55), z = !erra ? Math.max(FRENTE, bz - 0.3 * E) : pulo ? Math.max(FRENTE, z1) : z0;
  // quando sai: para pegar, a tempo de chegar com a bola; no gol, depois de ver o chute, e chega um nada depois dela; enganado, na hora
  // em que o roteiro diz (na paradinha, antes do chute)
  const leva = erra ? 0.52 : L, sai = pulo ? (pulo.t - tg) * dur : 0.12 - tempo, ini = pega ? -L : erra ? (pulo && outro ? sai : Math.min(sai, -0.5)) : lim(sai, 0.05 - L, 0.2 - L) + (tarde ? 0.12 : 0);
  return {tipo: "ponte", lado, x0, z0, x: x0 + lado * x * E, z, alto: y, giro, ini, leva, alvo: !erra ? [pega ? bx : x0 + lado * dx * E, pega ? bh : Math.max(0.12 * E, bh - 0.1 * E), bz] : [x0 + lado * dx * E, H * E, z + 0.3 * E], uma: H > 1.45, pega, erra};
}

// as posturas da ponte, para +x (o lado esquerdo dele): a perna de baixo empurra e fica esticada para trás, a de cima dobra
const CARGA = com({tronco: 0.5, tomba: -0.18, cabeca: -0.3, omE: 0.5, omEa: 0.75, coE: 0.95, omD: 0.75, omDa: 0.3, coD: 1.1, qE: 0.95, qEa: 0.42, jE: 1.42, tE: 0.45, qD: 0.55, qDa: 0.42, jD: 0.8, tD: 0.25});
const EMPURRA = com({tronco: 0.24, tomba: -0.22, cabeca: -0.2, omE: 1.75, omEa: 0.5, coE: 0.7, omD: 1.65, omDa: 0.05, coD: 0.8, qE: 0.2, qEa: 0.1, jE: 0.35, tE: -0.35, qD: 0.95, qDa: 0.3, jD: 1.3, tD: -0.1});
const VOO = com({tronco: -0.02, tomba: -0.1, cabeca: -0.25, olha: 0.1, omE: 2.75, omEa: 0.12, coE: 0.18, omD: 2.7, omDa: 0.02, coD: 0.22, qE: -0.12, qEa: 0.02, jE: 0.28, tE: -0.65, qD: 0.62, qDa: 0.16, jD: 1.05, tD: -0.5});
const VOO1 = com({...VOO, omE: 1.7, omEa: 0.2, coE: 0.9});
const QUEDA = com({tronco: 0.1, tomba: -0.16, cabeca: -0.1, omE: 2.5, omEa: 0.05, coE: 0.4, omD: 2.1, omDa: 0.05, coD: 0.7, qE: 0.22, qEa: 0.05, jE: 0.55, tE: -0.5, qD: 0.7, qDa: 0.12, jD: 1.1, tD: -0.4, rola: 0.3});
// depois: apoiado no braço de baixo, olhando a bola; no gol, de bruços, a cabeça baixa
const APOIO = com({tronco: -0.05, tomba: -0.5, cabeca: -0.25, omE: 1.3, omEa: 0.25, coE: 0.95, omD: 0.9, omDa: 0.1, coD: 0.9, qE: 0.3, qEa: 0.05, jE: 0.75, tE: -0.45, qD: 0.85, qDa: 0.16, jD: 1.35, tD: -0.3, rola: 0.55});
const ABATE = com({tronco: 0.05, tomba: -0.1, cabeca: 0.3, omE: 2, omEa: 0.2, coE: 1, omD: 1.7, omDa: 0.05, coD: 1, qE: 0.15, qEa: 0.08, jE: 0.5, tE: -0.6, qD: 0.45, qDa: 0.12, jD: 0.9, tD: -0.6, rola: 0.95});
const AGACHA = com({tronco: 1.05, cabeca: -0.45, omE: 0.95, omEa: 0.1, coE: 0.35, omD: 0.95, omDa: 0.1, coD: 0.35, qE: 1.25, qEa: 0.32, jE: 1.95, tE: 0.6, qD: 0.95, qDa: 0.3, jD: 1.9, tD: 0.3});
const PEITO = com({tronco: 0.3, cabeca: 0.05, omE: 1.2, omEa: 0.05, coE: 0.75, omD: 1.2, omDa: 0.05, coD: 0.75, qE: 0.5, qEa: 0.2, jE: 0.8, tE: 0.3, qD: 0.5, qDa: 0.2, jD: 0.8, tD: 0.3});
const ALTA = com({tronco: -0.08, cabeca: -0.35, omE: 2.75, omEa: 0.12, coE: 0.25, omD: 2.75, omDa: 0.12, coD: 0.25, qE: 0.1, qEa: 0.08, jE: 0.3, tE: -0.4, qD: 0.35, qDa: 0.08, jD: 0.75, tD: -0.4});
// os punhos juntos na altura do rosto, um joelho à frente
const PUNHOS = com({tronco: 0.16, cabeca: -0.3, omE: 1.5, omEa: 0.02, coE: 2, omD: 1.5, omDa: 0.02, coD: 2, qE: 0.2, qEa: 0.08, jE: 0.5, tE: -0.2, qD: 0.85, qDa: 0.1, jD: 1.3, tD: -0.2});
const NO_PEITO = com({tronco: 0.12, cabeca: 0.1, omE: 0.75, omEa: 0.1, coE: 1.5, omD: 0.75, omDa: 0.1, coD: 1.5, qE: 0.16, qEa: 0.12, jE: 0.3, tE: 0.12, qD: 0.16, qDa: 0.12, jD: 0.3, tD: 0.12});

/** o que cada mão procura (no mundo) e quanto (0 a 1): a esquerda e a direita dele. bola: as duas em volta dela (0 a 1) */
export interface Maos {E: [P3, number]; D: [P3, number]; bola: number}
export interface NoLance {x: number; z: number; postura: Postura; /** a altura do quadril (m) e quanto ela vale sobre a da perna de apoio */ quadril?: [number, number]; maos?: Maos; /** 0: segue a bola com o corpo; 1: de frente para o campo */ frente: number}
// a mão acompanha a bola um pouco no tapa, e não vai atrás dela
function tapa(pl: Ponte | EmPe, u: number, bola: P3): P3 {
  if (u <= 0 || !pl.pega) return pl.alvo;
  const d = bola.map((v, i) => v - pl.alvo[i]), k = Math.min(1, 0.45 / (Math.hypot(...d) || 1)); return pl.alvo.map((v, i) => v + d[i] * k) as P3;
}
/** o goleiro u segundos depois do lance; p: a postura de espera; bola: onde ela está no mundo (x, altura, z). null: ainda (ou só) na espera */
export function goleiroEm(pl: Plano, u: number, p: Postura, bola: P3, E: number): NoLance | null {
  if (pl.tipo === "olha") return null;
  if (u < pl.ini) return null;
  if (pl.tipo === "encobre") {
    const d = u - pl.quando, k = suave((u - pl.ini) / 0.4) * (1 - suave((d - 0.12) / 0.5)), m = suave((d + 0.3) / 0.25) * (1 - suave((d - 0.05) / 0.2));
    return {x: NaN, z: NaN, postura: {...mistura(p, ALTA, k), y: 0.1 * Math.max(0, 1 - (d / 0.16) ** 2)}, maos: {E: [pl.alvo, m], D: [pl.alvo, m], bola: 1}, frente: 0};
  }
  if (pl.tipo === "segura") {
    const k = suave((u - pl.ini) / 0.42), m = suave((u + 0.24) / 0.2), peito = suave(u / 0.45);
    const q = mistura(p, mistura(ALTA, NO_PEITO, peito), k); return {x: NaN, z: NaN, postura: pl.pulo ? {...q, y: pl.pulo * Math.max(0, 1 - ((u + 0.02) / 0.26) ** 2)} : q, maos: {E: [bola, m], D: [bola, m], bola: 1}, frente: pl.pulo ? 0 : k};
  }
  if (pl.tipo === "soca") {
    const k = suave((u - pl.ini) / 0.3), bate = suave((u + 0.13) / 0.12), m = suave((u + 0.12) / 0.09) * (1 - suave((u - 0.02) / 0.06));
    return {x: NaN, z: NaN, postura: {...mistura(mistura(p, mistura(PUNHOS, ALTA, bate), k), p, suave((u - 0.14) / 0.42)), y: 0.3 * Math.max(0, 1 - ((u + 0.01) / 0.26) ** 2)}, maos: {E: [bola, m], D: [bola, m], bola: 1}, frente: 0};
  }
  if (pl.tipo === "empe") {
    const k = suave((u - pl.ini) / (-pl.ini * 0.68)), q = pl.alto < 0.75 ? mistura(AGACHA, PEITO, suave((pl.alto - 0.35) / 0.5)) : mistura(PEITO, ALTA, suave((pl.alto - 1.35) / 0.5)), pulo = Math.max(0, pl.alto - 1.95) * Math.max(0, 1 - (u / 0.3) ** 2), volta = suave((u - 0.3) / 0.5), m = suave((u + 0.16) / 0.14) * (1 - suave((u - 0.05) / 0.22));
    return {x: pl.x0 + (pl.x - pl.x0) * k, z: pl.z0 + (pl.z - pl.z0) * k, postura: {...mistura(mistura(p, q, k), p, volta), y: pulo}, maos: {E: [tapa(pl, u, bola), m], D: [tapa(pl, u, bola), m], bola: 1}, frente: k * (1 - volta)};
  }
  const L = pl.leva, v = u - pl.ini - L, w = (v + L) / L, CG = 0.4, l = pl.lado, vira = (q: Postura) => l > 0 ? q : espelho(q);
  // o corpo: carrega, empurra o chão, voa esticado, cai de lado e escorrega. No alto, chega à bola já no fim da subida
  const h0 = 0.72, vh = (pl.x - pl.x0) / ((1 - CG * 0.55) * L), tv = (1 - CG) * L, vy = Math.min(0.5, (pl.alto - h0) / tv - GRAV * tv / 2), puxa = 2 * (pl.alto - h0 - vy * tv) / (tv * tv), antes = Math.min(tv, -v);
  const caiu = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAV * (pl.alto - DEITADO)))) / GRAV, yLivre = v < 0 ? pl.alto - vy * antes - puxa * antes * antes / 2 : pl.alto + vy * v - GRAV * v * v / 2;
  const freia = (s: number) => 0.2 * (1 - Math.exp(-s / 0.2));  // o tapa e a queda gastam o embalo
  const x = w <= CG ? pl.x0 + vh * L * CG * 0.45 * suave(w / CG) : v <= caiu ? pl.x + vh * (v < 0 ? v : freia(v)) : pl.x + vh * freia(caiu) + vh * 0.05 * (1 - Math.exp(-(v - caiu) / 0.12));
  const y = v <= caiu ? yLivre : DEITADO + 0.035 * Math.max(0, Math.sin((v - caiu) / 0.16 * Math.PI)) * (v - caiu < 0.16 ? 1 : 0);
  const deita = w <= 0 ? 0 : w <= CG ? 0.32 * suave(w / CG) : v <= 0 ? 0.32 + (pl.giro - 0.32) * 2 * suave((w - CG) / (1 - CG) / 2) : pl.giro + (1.5 - pl.giro) * suave(v / Math.max(0.12, caiu));
  const voo = pl.uma ? VOO1 : VOO, depois = pl.pega ? APOIO : pl.erra ? mistura(APOIO, ABATE, suave((u - 0.25) / 0.7)) : ABATE;  // enganado, ele ainda vê a bola entrar
  const q = sequencia([[-L, p], [-L * (1 - CG * 0.7), vira(CARGA)], [-L * (1 - CG) + 0.05, vira(EMPURRA)], [-0.03, vira(voo)], [0.1, vira(voo)], [Math.max(0.2, caiu), vira(QUEDA)], [caiu + (pl.erra ? 0.15 : 0.4), vira(QUEDA)], [caiu + (pl.erra ? 0.6 : 1), vira(depois)]], v);
  // as mãos: vão até a bola, acompanham o tapa e, na queda, chegam ao chão antes do corpo e ficam nele
  const m = suave((v + tv * 0.62) / (tv * 0.5)) * (1 - suave((v - (pl.pega ? 0.06 : 0.02)) / 0.2)), chao = suave((v - caiu + 0.12) / 0.22), z = pl.z0 + (pl.z - pl.z0) * suave(w), alvo = tapa(pl, u, bola);
  const longe: P3 = [x + l * 0.98 * E, 0.07 * E, z + 0.3 * E], perto: P3 = [x + l * 0.62 * E, 0.07 * E, z + 0.42 * E], baixo: [P3, number] = chao > 0 ? [longe, chao] : [alvo, pl.uma ? 0 : m], cimaDele: [P3, number] = chao > 0 ? [perto, chao] : [alvo, m];
  return {x, z, postura: {...q, deita: l * Math.min(deita, 1.85), y: 0}, quadril: [y, suave((w - CG) / 0.12)], maos: {E: l > 0 ? baixo : cimaDele, D: l > 0 ? cimaDele : baixo, bola: chao > 0 ? 0 : 1}, frente: suave(w * 1.6)};
}
