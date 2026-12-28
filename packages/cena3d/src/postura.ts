// A postura de um corpo: os ângulos das juntas, e as contas para misturar, espelhar e encadear posturas no tempo.
/** as juntas, em radianos: para a frente é positivo no quadril, no ombro, no joelho e no cotovelo (dobrar) e no tronco
 *  (inclinar); "a" afasta do corpo. y e lado: o corpo sai do chão (m) e deita para +x (rad); rola: deitado, vira o peito para o chão */
const JUNTAS = ["tronco", "torce", "tomba", "cabeca", "olha", "omE", "omEa", "coE", "omD", "omDa", "coD", "qE", "qEa", "jE", "tE", "qD", "qDa", "jD", "tD", "y", "deita", "rola"] as const;
type Junta = typeof JUNTAS[number];
export type Postura = Record<Junta, number>;
export const base: Postura = {tronco: 0.06, torce: 0, tomba: 0, cabeca: 0, olha: 0, omE: 0.02, omEa: 0.1, coE: 0.3, omD: 0.02, omDa: 0.1, coD: 0.3, qE: 0.08, qEa: 0.07, jE: 0.14, tE: 0.06, qD: 0.08, qDa: 0.07, jD: 0.14, tD: 0.06, y: 0, deita: 0, rola: 0};
export const com = (p: Partial<Postura>): Postura => ({...base, ...p});
export const mistura = (a: Postura, b: Postura, k: number): Postura => { if (k <= 0) return a; const r = {} as Postura; for (const j of JUNTAS) r[j] = a[j] + (b[j] - a[j]) * k; return r; };
export const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const suave = (k: number) => { const v = lim(k); return v * v * (3 - 2 * v); };
/** sobe de 0 a 1 entre a e b e desce entre c e d */
export const janela = (t: number, a: number, b: number, c: number, d: number) => Math.min(suave((t - a) / (b - a || 1e-6)), 1 - suave((t - c) / (d - c || 1e-6)));
/** quadros [instante, postura], com passagem suave entre eles */
export function sequencia(q: [number, Postura][], t: number): Postura { if (t <= q[0][0]) return q[0][1]; for (let i = 1; i < q.length; i++) if (t < q[i][0]) return mistura(q[i - 1][1], q[i][1], suave((t - q[i - 1][0]) / (q[i][0] - q[i - 1][0]))); return q[q.length - 1][1]; }
/** a mesma postura do outro lado */
export const espelho = (p: Postura): Postura => ({...p, torce: -p.torce, tomba: -p.tomba, olha: -p.olha, deita: -p.deita, omE: p.omD, omEa: p.omDa, coE: p.coD, omD: p.omE, omDa: p.omEa, coD: p.coE, qE: p.qD, qEa: p.qDa, jE: p.jD, tE: p.tD, qD: p.qE, qDa: p.qEa, jD: p.jE, tD: p.tE});
export const giro = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
