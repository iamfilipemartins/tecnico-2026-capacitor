// De onde o replay do gol é visto. De lado, baixa, as jogadas que atravessam a área (o cruzamento, a cabeçada, a bola empurrada); de trás de quem
// chuta, a falta e o chute de longe; e de trás do gol as outras (o pênalti, o cara a cara). Tudo nas medidas do gol do lance: a, ao longo da
// linha, a partir do meio dele; a altura; e b, para dentro do campo.
import {CAMPO, finalizacao, lugarEm, trechoDoGol, type Roteiro} from "@jogo/motor/replay";
import {KX, KZ} from "./lance.ts";
import {lim, suave} from "./postura.ts";

type P3 = [number, number, number];
export type Angulo = "lado" | "atras" | "gol";
export interface Vista {de: P3; mira: P3; graus: number}
/** o que se precisa do lance: a bola em cada instante (s), e quando ela entra */
interface Bola {noGol(s: number): P3; readonly tGol: number}

/** daqui para trás (m), o chute é de longe */
const LONGE = 16;
/** a câmera do replay, pela jogada do roteiro */
export function anguloDe(rot: Pick<Roteiro, "jogada" | "dur" | "tGol" | "toques" | "bola">): Angulo {
  const {jogada} = rot; if (/^cruz:|x:(cab|peixe|emp|toque|carr)/.test(jogada)) return "lado"; if (jogada.startsWith("pen")) return "gol";
  return jogada.startsWith("fal:") || finalizacao(rot).metros >= LONGE ? "atras" : "gol";
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k, mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], giro = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const POSTE = (CAMPO.gol[1] - CAMPO.gol[0]) / 2 * KX, TRAVE = 2.5, PASSO = 0.05, MARGEM = 0.8, /* de trás de quem chuta, a bola fica embaixo na tela, onde vai o rodapé */ RODAPE = 0.64;
/** quantos graus (na vertical) a câmera em de, virada para mira, precisa abrir para os pontos caberem, com uma folga */
function abre(de: P3, mira: P3, pontos: P3[], proporcao: number, embaixo = MARGEM): number {
  const rumo = Math.atan2(mira[0] - de[0], mira[2] - de[2]), n = Math.hypot(mira[0] - de[0], mira[2] - de[2]), cai = Math.atan2(mira[1] - de[1], n); let t = 0;
  for (const [a, h, b] of pontos) { const d = Math.hypot(a - de[0], b - de[2]), g = giro(Math.atan2(a - de[0], b - de[2]) - rumo); if (Math.abs(g) > 1.4) { t = 11; continue; } t = Math.max(t, Math.abs(Math.tan(g)) / proporcao / MARGEM, (v => v < 0 ? -v / embaixo : v / MARGEM)(Math.tan(Math.atan2(h - de[1], d) - cai))); }
  return Math.atan(t) * 360 / Math.PI;
}
/** a câmera atrás do gol, por cima das placas: olha para a bola e, quando ela chega, para o gol. Fica do lado contrário ao da bola, para a trave
 *  não passar na frente dela */
function deTras(p: Bola, proporcao: number): (s: number) => Vista {
  const g = p.noGol(p.tGol)[0], l = g >= 0 ? -1 : 1;
  return s => {
    let a = 0, b = 0; for (let k = -4; k <= 4; k++) { const q = p.noGol(s + k * PASSO); a += q[0] / 9; b += Math.max(0, q[2]) / 9; }
    const perto = suave(1 - b / 14), de: P3 = [l * 3.4 + a * 0.12, mix(7.4, 5.8, perto), -19], mira: P3 = [mix(a * 0.5, g * 0.4, perto), mix(0.9, 1.35, perto), mix(b * 0.8, 1, perto)], vira = Math.abs(giro(Math.atan2(a - de[0], b - de[2]) - Math.atan2(mira[0] - de[0], mira[2] - de[2])));
    // e abre até a bola caber, quando ela vem da ponta
    return {de, mira, graus: lim(Math.atan(Math.tan(vira) / MARGEM / proporcao) * 360 / Math.PI, 20, 34)};
  };
}
/** de onde o replay do gol do roteiro é visto, em cada instante dele (s) */
export function angulo(rot: Roteiro, p: Bola, proporcao: number): (s: number) => Vista {
  const qual = anguloDe(rot); if (qual === "gol") return deTras(p, proporcao);
  const S = rot.dur / 1000, antes = p.tGol - rot.tGol * S, t = trechoDoGol(rot), ini = t.de * S + antes, fim = t.ate * S + antes, chute = finalizacao(rot).t * S + antes, c = p.noGol(chute), g = p.noGol(p.tGol), n = Math.ceil((fim - ini) / PASSO) + 1, l: Vista[] = [];
  // de trás de quem chuta: mais atrás ainda, se o passe vem de lá, e para o lado em que o corpo dele não tapa o gol
  const ux = c[0] - g[0] * 0.5, uz = c[2], d = Math.hypot(ux, uz) || 1, [fx, fz] = [ux / d, uz / d]; let atras = 0; for (let s = ini; s < chute; s += PASSO) { const q = p.noGol(s); atras = Math.max(atras, (q[0] - c[0]) * fx + (q[2] - c[2]) * fz); }
  const lado = (c[0] - g[0]) * fz - c[2] * fx > 0 ? -1 : 1, recuo = 11 + Math.min(9, atras);
  // de lado: do outro lado daquele de onde a bola vem
  const vem = p.noGol(ini)[0], m = Math.abs(vem) > 6 ? -Math.sign(vem) : g[0] >= 0 ? 1 : -1, meio = lim(c[2] * 0.5 + 6, 9, 14);
  // (um pouco mais para cá ou para lá, se alguém fica na frente da bola)
  const tapam = (de: P3) => { let x = 0; for (let s = ini; s < p.tGol; s += PASSO) { const q = p.noGol(s), n = Math.hypot(q[0] - de[0], q[2] - de[2]), vx = (q[0] - de[0]) / n, vz = (q[2] - de[2]) / n; for (const o of rot.atores) { const [ox, oy] = lugarEm(o.q, (s - antes) / S), dx = (ox - 50) * KX - de[0], dz = oy * KZ - de[2], k = dx * vx + dz * vz; if (k < n - 0.9 && Math.abs(dx * vz - dz * vx) < 0.4 && mix(de[1], q[1], k / n) < 1.95) { x += s > chute - 0.3 ? 3 : 1; break; } } } return x; };
  let fundo = meio; if (qual === "lado") { let menos = 1e9; for (const d of [0, 3, -3, 6, -6]) { const x = tapam([m * 27, 3.6, meio + d]) + Math.abs(d) * 0.3; if (x < menos) { menos = x; fundo = meio + d; } } }
  for (let k = 0; k < n; k++) {
    const s = ini + k * PASSO, q = p.noGol(s), foi = suave((s - chute) / Math.max(0.3, p.tGol - chute)), bola: P3 = [q[0], q[1], Math.max(-2, q[2])], gol: P3 = [g[0] * 0.4, 1.3, 0.5];
    if (qual === "atras") { const r = recuo - 2.5 * suave((s - ini) / (fim - ini)), de: P3 = [c[0] + fx * r + fz * lado * 2.6, 4.6, c[2] + fz * r - fx * lado * 2.6], mira = mix3(mix3(bola, gol, 0.42), gol, foi * 0.9); l.push({de, mira, graus: lim(abre(de, mira, [bola, [-POSTE, 0, 0], [POSTE, 0, 0], [POSTE, TRAVE, 0]], proporcao, RODAPE), 15, 42)}); }
    else { const de: P3 = [m * 27, 3.6, fundo], mira = mix3(mix3(bola, [c[0], 1.4, c[2]], 0.6), [g[0] * 0.3, 1.5, 1.5], foi); l.push({de, mira, graus: lim(abre(de, mira, [bola, ...(foi < 0.5 ? [[c[0], 2, c[2]] as P3] : []), ...(foi > 0.2 ? [[-POSTE, TRAVE, 0] as P3, [POSTE, TRAVE, 0] as P3] : [])], proporcao), 15, 42)}); }
  }
  // sem trancos: cada instante é a média do que vem perto dele
  const J = 7, macia = l.map((_, k) => { const r: Vista = {de: [0, 0, 0], mira: [0, 0, 0], graus: 0}; let w = 0; for (let j = -J; j <= J; j++) { const v = l[lim(k + j, 0, n - 1)], x = 1 + Math.cos(j / (J + 1) * Math.PI); w += x; for (let i = 0; i < 3; i++) { r.de[i] += v.de[i] * x; r.mira[i] += v.mira[i] * x; } r.graus += v.graus * x; } for (let i = 0; i < 3; i++) { r.de[i] /= w; r.mira[i] /= w; } r.graus /= w; return r; });
  return s => { const k = lim((s - ini) / PASSO, 0, n - 1), i = Math.min(n - 2, Math.floor(k)), a = macia[i], b = macia[i + 1], u = k - i; return {de: mix3(a.de, b.de, u), mira: mix3(a.mira, b.mira, u), graus: mix(a.graus, b.graus, u)}; };
}
