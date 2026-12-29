// A substituição no campinho ao vivo, como na TV: a câmera vai para a lateral, o quarto árbitro ergue a placa com os números,
// quem sai chega andando, bate na mão de quem entra e vai para o banco; quem entra corre para o campo. Com mais de uma troca
// na mesma parada, uma dupla atrás da outra. Daqui sai onde cada um está e o que faz; quem desenha é campo.ts.
import type {Id, Lado} from "@jogo/motor/tipos";
import {BANCOS} from "./arena.ts";
import {aparenciaDe} from "./aparencia.ts";
import {aplaudindo, emPe} from "./movimento.ts";
import {andar, criarMemoria, criarPassada, type Memoria, type Passada} from "./passada.ts";
import {base, giro, lim, suave, janela, type Postura} from "./postura.ts";
import type {P3} from "./estadio.ts";

/** uma troca: quem entra e quem sai, e se cada um é goleiro (a camisa é outra) */
export interface Dupla {l: Lado; entra: {id: Id; gol: boolean}; sai: {id: Id; gol: boolean}}
/** o meio da cena, na lateral; onde fica o quarto árbitro (x, z) e a altura do meio da placa (nas medidas do corpo) */
export const BEIRA = 51, QUARTO = {x: BEIRA - 0.7, z: -0.65, placa: 2.3} as const;
const ENTRE = 0.9, CHEGA = 1.25;
/** quanto dura a cena de n trocas, no ritmo dela (s) */
export const duraTroca = (n: number) => 3.1 + ENTRE * (n - 1);
export interface NaTroca {id: Id; gol: boolean; l: Lado; x: number; z: number; dir: number; vx: number; vz: number; e: number; passos: Passada; mem: Memoria; postura: Postura; /** a altura do quadril (m) */ alt: number; /** a mão que bate na do outro: onde, e quanto (0 a 1) */ mao: [P3, number]}

/** a cena das duplas; E: quantas unidades vale 1 m do corpo; altura: a de cada um (1: 1,82 m) */
export function encenarTroca(duplas: readonly Dupla[], E: number, altura: (id: Id) => number = id => aparenciaDe(id).altura) {
  let t = 0; const lugar = (k: number) => BEIRA + (1.02 + k * 0.78) * E;
  const novo = (q: {id: Id; gol: boolean}, l: Lado, x: number, z: number, dir: number): NaTroca => ({...q, l, x, z, dir, vx: 0, vz: 0, e: E * altura(q.id), passos: criarPassada(q.id), mem: criarMemoria(), postura: base, alt: 0.95, mao: [[0, 0, 0], 0]});
  const pares = duplas.map((d, k) => ({d, k, sai: novo(d.sai, d.l, lugar(0) - (3.3 + k * 0.36) * E, (3.3 + k * 0.36) * E, 2.6), entra: novo(d.entra, d.l, lugar(k), -0.42 * E, -0.9)}));
  // corre até (ax, az), no máximo a v; olha: para onde vira quando está parado
  const vai = (g: NaTroca, ax: number, az: number, v: number, olha: number, dt: number) => {
    const dx = ax - g.x, dz = az - g.z, d = Math.hypot(dx, dz), vm = Math.min(v, d * 3), k = 1 - Math.exp(-dt * 7); g.vx += ((d > 0.01 ? dx / d * vm : 0) - g.vx) * k; g.vz += ((d > 0.01 ? dz / d * vm : 0) - g.vz) * k; g.x += g.vx * dt; g.z += g.vz * dt;
    const w = Math.hypot(g.vx, g.vz) / E, alvo = olha + giro(Math.atan2(g.vx, g.vz) - olha) * suave((w - 0.5) / 0.7); g.dir += lim(giro(alvo - g.dir) * (1 - Math.exp(-dt * 9)), -6.5 * dt, 6.5 * dt); return w;
  };
  return {pares, dur: duraTroca(duplas.length),
    get tempo() { return t; },
    /** a dupla que está na placa, e quanto a placa está erguida (0 a 1) */
    placa(): [number, number] { const k = Math.max(0, Math.min(pares.length - 1, Math.floor((t + 0.1) / ENTRE))); return [k, 0.72 + 0.28 * suave(t / 0.3)]; },
    passo(dt: number) {
      t += dt;
      for (const {k, sai, entra} of pares) {
        const u = t - ENTRE * k, x = lugar(k), px = x - 0.73 * E, pz = 0.22 * E, bate = janela(u, CHEGA - 0.2, CHEGA + 0.02, CHEGA + 0.12, CHEGA + 0.4), foi = u > CHEGA + 0.3;
        const de = Math.atan2(entra.x - sai.x, entra.z - sai.z), // vai para o banco por trás do quarto árbitro; quem está na dupla seguinte espera a vez dele
          w = !foi ? vai(sai, u < -0.15 ? sai.x : px, u < -0.15 ? sai.z : pz, (3.4 + k * 0.76) * E, de, dt) : sai.z > -1.1 * E && sai.l === "h" ? vai(sai, px - 0.1 * E, -1.6 * E, 1.9 * E, 0, dt) : vai(sai, BANCOS[sai.l] + k * 0.7 * E, -1.6 * E, 1.9 * E, 0, dt);
        // quem espera dá uns pulinhos para aquecer; depois do cumprimento, corre para o campo
        const v = u > CHEGA + 0.2 ? vai(entra, x + 7 * E, 6 * E, 6 * E, 0, dt) : vai(entra, x, -0.42 * E, 1.35 * E, Math.atan2(sai.x - entra.x, sai.z - entra.z), dt), pulo = v < 0.4 && u < CHEGA - 0.35 ? 0.09 * Math.abs(Math.sin(t * 8 + k)) : 0;
        for (const g of [sai, entra]) andar(g.passos, g, g.e, dt);
        const ps = emPe(sai.passos, sai.mem, sai, sai.e, t, null, null, null, p => aplaudindo(p, t, foi ? 0.9 * suave((u - CHEGA - 0.45) / 0.3) : 0)), pe = emPe(entra.passos, entra.mem, entra, entra.e, t, null, null, null, p => ({...p, y: p.y + pulo})); sai.postura = ps.postura; sai.alt = ps.alt; entra.postura = pe.postura; entra.alt = pe.alt;
        const m: P3 = [(sai.x + entra.x) / 2, 1.42 * E, (sai.z + entra.z) / 2]; sai.mao = [m, bate]; entra.mao = [m, bate];
      }
      // ninguém passa por dentro do outro (nem do quarto árbitro, que não sai do lugar)
      const todos = pares.flatMap(p => [p.sai, p.entra]), longe = 0.55 * E;
      const afasta = (g: NaTroca, x: number, z: number, parte: number) => { const dx = g.x - x, dz = g.z - z, d = Math.hypot(dx, dz); if (d < longe) { const f = (longe - d) * parte * (1 - Math.exp(-dt * 16)) / (d || 1); g.x += dx * f; g.z += (d ? dz : 1) * f; } };
      todos.forEach((g, i) => { afasta(g, QUARTO.x, QUARTO.z, 1); for (const o of todos.slice(i + 1)) { const {x, z} = g; afasta(g, o.x, o.z, 0.5); afasta(o, x, z, 0.5); } });
    }};
}
export type CenaDaTroca = ReturnType<typeof encenarTroca>;
