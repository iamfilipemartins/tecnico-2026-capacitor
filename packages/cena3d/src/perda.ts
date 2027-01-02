// Como um time perde a bola com ela nos pés: o passe para um companheiro que um adversário corta no caminho, o que sai errado e fica para o
// marcador, a bola longa que o zagueiro ganha de cabeça e, apertado, o chutão. Ninguém entrega a bola no pé do outro time. Aqui só se acha
// o jeito mais natural, pelo lugar de cada um; quem o encena é jogadas.ts. Quando perdê-la, é o motor que diz.
import {lim} from "./postura.ts";

/** o passe cortado no caminho (ou, já no ar, a bola em que alguém se antecipa), o que sai errado, a bola longa disputada pelo alto, o chutão de
 *  quem está apertado, o domínio que escapa, o drible que não passa, o desarme e a bola que sai pela lateral */
export type JeitoDaPerda = "corte" | "antecipa" | "errado" | "aerea" | "chutao" | "dominio" | "drible" | "desarme" | "fora" | /* a bola comprida demais, que o goleiro pega */ "goleiro";
/** alguém em campo */
export interface EmCampo {x: number; z: number; vx: number; vz: number; s: string}
/** quem: quem fica com ela (ou a ganha de cabeça); alvo: o companheiro para quem ela ia; (px, pz): onde, dur segundos depois do toque */
export interface Perda<T> {jeito: JeitoDaPerda; quem: T; alvo: T | null; px: number; pz: number; dur: number; nota: number}

/** quanto do tempo total D de um passe rasteiro a bola leva até a parte k do caminho: a grama a segura aos poucos (p por segundo) */
export const ateAParte = (k: number, D: number, p: number): number => -Math.log(1 - k * (1 - Math.exp(-p * D))) / p;

export interface Situacao<T extends EmCampo> {
  /** de onde ela sai, e quanto falta até o toque (s) */
  x: number; z: number; espera: number;
  /** quem passa não vem aqui; o goleiro dos outros também não */
  meus: readonly T[]; deles: readonly T[];
  /** quanto alguém demora até um ponto, e onde ele estará daqui a s segundos */
  demora(g: T, x: number, z: number): number; depois(g: T, s: number): [number, number];
  /** o avanço de um ponto para quem passa (0 a 100) */
  avanco(x: number): number;
  /** quanto dura um passe rasteiro e uma bola longa de n unidades, e o quanto a grama segura a rasteira */
  rasteira(n: number): number; longa(n: number): number; grama: number;
  /** a que distância está o adversário mais perto de quem passa, e se é o goleiro: ele quase nunca erra um passe curto */
  aperto: number; goleiro?: boolean;
  /** o quanto a mais se aceita, com a hora passando: 0, só o que é bem natural; 1, quase tudo */
  pressa: number;
  /** o que mais pesa na escolha: depois, a bola é de o, em (x, z) */
  custo(o: T, x: number, z: number, T: number): number;
  /** o sorteio, e se o ponto está dentro do campo */
  sorte(): number; dentro(x: number, z: number): boolean;
}

/** o jeito mais natural de perder a bola agora; null: nenhum que convença */
export function ondePerde<T extends EmCampo>(q: Situacao<T>): Perda<T> | null {
  const {x, z, espera, meus, deles, demora, pressa} = q, perto = q.aperto < 3.2, /* livre, quem passa raramente erra: melhor esperar alguém apertar */ solto = 0.7 * lim((q.aperto - 3.5) / 4), curto = q.goleiro ? 1.2 : 0, u0 = q.avanco(x); let melhor: Perda<T> | null = null;
  const tenta = (jeito: JeitoDaPerda, quem: T, alvo: T | null, px: number, pz: number, dur: number, pena: number) => { const nota = pena + q.custo(quem, px, pz, dur + (jeito === "aerea" ? 0.8 : 0)) + q.sorte() * 0.5; if (!melhor || nota < melhor.nota) melhor = {jeito, quem, alvo, px, pz, dur, nota}; };
  for (const r of meus) {
    const n0 = Math.hypot(r.x - x, r.z - z); if (n0 < 6 || n0 > 42 || r.s === "G") continue;
    const D0 = q.rasteira(n0), [rx, rz] = q.depois(r, espera + D0), n = Math.hypot(rx - x, rz - z) || 1, ux = (rx - x) / n, uz = (rz - z) / n, atras = q.avanco(rx) < u0 - 3;
    if (n < 31) {
      // no caminho: o adversário sai do lugar dele, chega à linha do passe junto com a bola e antes do companheiro. Quem já está parado em cima
      // dela, a olhos vistos, não conta: ninguém passa ali. Ela vai como iria até o companheiro
      const D = q.rasteira(n);
      for (const o of deles) {
        const a = (o.x - x) * ux + (o.z - z) * uz, lado = Math.abs((o.x - x) * uz - (o.z - z) * ux); if (a < 1 || a > n + 5 || lado > 7) continue;
        for (const k of [0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.93]) {
          if (n * k < 3.2) continue; const px = x + ux * n * k, pz = z + uz * n * k, T = ateAParte(k, D, q.grama), chega = demora(o, px, pz) - espera, falta = chega - T; if (falta > 0.03 + 0.1 * pressa || demora(r, px, pz) < chega + espera + 0.08) continue;
          tenta("corte", o, r, px, pz, Math.max(T, chega), (lado < 0.7 && k < 0.7 ? 0.7 : 0) + Math.max(0, lado - 4) * 0.15 + (atras && !perto ? 0.35 : 0) + solto + curto + Math.max(0, -falta - 0.5) * 0.4); break;
        }
      }
      // o passe que sai errado (curto, comprido ou para o lado): fica para o marcador dele
      for (const o of deles) if (Math.hypot(o.x - rx, o.z - rz) < 6) for (const [e, l] of [[-2.8, 0], [2.6, 0], [0.6, 2.4], [0.6, -2.4]] as const) {
        const px = rx + ux * e - uz * l, pz = rz + uz * e + ux * l, d = n + e; if (d < 5 || !q.dentro(px, pz)) continue;
        const T = q.rasteira(d), chega = demora(o, px, pz) - espera; if (chega > T + 0.12 + 0.25 * pressa || demora(r, px, pz) - espera < Math.max(T, chega) + 0.1) continue; tenta("errado", o, r, px, pz, Math.max(T, chega), 0.5 + (perto ? -0.15 : 0) + solto + curto + n * 0.012);
      }
    }
    // a bola longa para quem está marcado: os dois sobem, e o marcador ganha
    if (n > 21 && !atras) for (const o of deles) {
      const e = Math.hypot(o.x - rx, o.z - rz); if (e > 5.5) continue; const px = rx - ux * 0.9, pz = rz - uz * 0.9, T = q.longa(n), chega = demora(o, px, pz) - espera; if (chega > T + 0.1 || demora(r, px, pz) - espera > T + 0.6) continue;
      tenta("aerea", o, r, px, pz, T, (perto || u0 < 20 ? 0.35 : 0.6) + solto * 0.6 + (n - 21) * 0.012);
    }
  }
  // o chutão de quem está apertado atrás: para longe, sem dono, e quem chega é do outro time
  if (perto && u0 < 55) for (const o of deles) {
    const T0 = q.longa(Math.hypot(o.x - x, o.z - z)), [px, pz] = q.depois(o, espera + T0), n = Math.hypot(px - x, pz - z), T = q.longa(n); if (n < 22 || n > 44 || q.avanco(px) < u0 + 14 || demora(o, px, pz) - espera > T) continue;
    tenta("chutao", o, null, px, pz, T, 0.75 - 0.25 * lim((30 - u0) / 20));
  }
  return melhor;
}
/** por onde a bola escapa de quem a domina mal: um pouco à frente do corpo dele, puxada para o lado de quem aperta. Devolve o ponto */
export const escapada = (x: number, z: number, vx: number, vz: number, ox: number, oz: number, n: number): [x: number, z: number] => { const d = Math.hypot(ox - x, oz - z) || 1, v = Math.hypot(vx, vz) || 1, ux = vx / v * 0.55 + (ox - x) / d * 0.75, uz = vz / v * 0.55 + (oz - z) / d * 0.75, m = Math.hypot(ux, uz) || 1; return [x + ux / m * n, z + uz / m * n]; };
