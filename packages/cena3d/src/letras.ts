// Os números e as letras pintados ponto a ponto nas camisas e na placa, sem canvas (o app não tem um): os contornos (letras.ts, no
// motor) viram um mapa da distância até a borda, guardado para as próximas vezes. Com ele saem a letra e o contorno, lisos em
// qualquer tamanho
import {ENTRE, larguraDe, letra} from "@jogo/motor/letras";
type Cor = readonly [number, number, number];
/** a folga do mapa em volta da letra, para o contorno e os acentos (em alturas de letra) */
const PERTO = 0.13, FOLGA = 0.12, ALTO = 0.32, BAIXO = 0.24;
interface Mapa {larg: number; w: number; h: number; d: Float32Array}
const mapas = new Map<string, Mapa>();
/** o mapa de uma letra com px pontos de altura e a largura vezes k */
function mapa(c: string, px: number, k: number): Mapa {
  const ch = `${c}${px}|${k}`, pronto = mapas.get(ch); if (pronto) return pronto;
  const gl = letra(c), {formas, acentos} = gl, w = Math.ceil((gl.larg * k + 2 * FOLGA) * px) + 1, topo = acentos.length ? ALTO : FOLGA, pe = acentos.length ? BAIXO : FOLGA, h = Math.ceil((1 + topo + pe) * px) + 1, d = new Float32Array(w * h);
  // cada traço só mexe nos pontos perto dele (até PERTO da borda; mais longe não faz diferença), e as linhas que ele cruza dizem o que é dentro
  d.fill(9); const q = new Float32Array(w * h), vira = new Uint8Array(w * h), aX = (i: number) => ((i + 0.5) / px - FOLGA) / k, aY = (j: number) => (j + 0.5) / px - topo, deX = (x: number) => (x * k + FOLGA) * px - 0.5, deY = (y: number) => (y + topo) * px - 0.5, cabe = (v: number, n: number) => Math.max(0, Math.min(n, v));
  [...formas, ...acentos].forEach((f, nf) => {
    q.fill(PERTO * PERTO); vira.fill(0);
    for (const v of f) for (let e = 0, o = v.length - 1; e < v.length; o = e++) {
      const [ax, ay] = v[o], [bx, by] = v[e], ux = bx - ax, uy = by - ay, c = 1 / (ux * ux + uy * uy || 1), i0 = cabe(Math.ceil(deX(Math.min(ax, bx) - PERTO)), w), i1 = cabe(Math.floor(deX(Math.max(ax, bx) + PERTO)) + 1, w), j0 = cabe(Math.ceil(deY(Math.min(ay, by) - PERTO)), h), j1 = cabe(Math.floor(deY(Math.max(ay, by) + PERTO)) + 1, h);
      for (let j = j0; j < j1; j++) {
        const y = aY(j) - ay; for (let i = i0; i < i1; i++) { const x = aX(i) - ax; let t = (x * ux + y * uy) * c; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = x - ux * t, dy = y - uy * t, z = dx * dx + dy * dy; if (z < q[j * w + i]) q[j * w + i] = z; }
        if (y < 0 !== y < uy) { const i = Math.ceil(deX(ax + ux * y / uy)); if (i < w) vira[j * w + Math.max(0, i)] ^= 1; }
      }
    }
    for (let j = 0, o = 0; j < h; j++) for (let i = 0, dentro = 0; i < w; i++, o++) {
      dentro ^= vira[o]; let z = Math.sqrt(q[o]); if (dentro) z = -z;
      if (nf < formas.length) { const y = aY(j), x = aX(i); z = Math.max(z, -y, y - 1); if (gl.reta) z = Math.max(z, -x, x - gl.larg); }  // as pontas dos traços acabam na linha
      if (z < d[o]) d[o] = z;
    }
  });
  const m = {larg: gl.larg * k, w, h, d}; if (mapas.size > 160) mapas.clear(); mapas.set(ch, m); return m;
}
const ajuste = (k: number) => Math.max(0.05, Math.round(k * 40) / 40);
/** escreve na pintura d (RGBA, LARG × ALT pontos), com o meio em cx, cy e as letras com alt pontos de altura; se passar de cabe
 *  pontos, as letras se estreitam. borda: a cor do contorno, com a grossura (em alturas de letra); prop: quantas vezes um ponto é mais
 *  estreito do que alto */
export function escreve(d: Uint8Array, LARG: number, ALT: number, texto: string, cx: number, cy: number, alt: number, cabe: number, tinta: Cor, borda?: readonly [Cor, number] | null, prop = 1) {
  const l = [...texto], px = Math.round(alt), k = ajuste(prop * Math.min(1, cabe / (larguraDe(l) * px * prop))); let x = cx - larguraDe(l) * k * px / 2;
  const partes = l.map(c => { const m = mapa(c, px, k), x0 = x - FOLGA * px; x += (m.larg + ENTRE * k) * px; return {m, x0, y0: cy - px / 2 - (letra(c).acentos.length ? ALTO : FOLGA) * px}; });
  // primeiro todos os contornos, para o de uma letra não entrar na outra
  const pinta = (cor: Cor, sai: number) => { for (const {m, x0, y0} of partes) { const ox = Math.round(x0), oy = Math.round(y0); for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const q = (sai - m.d[j * m.w + i]) * px + 0.5, X = ox + i, Y = oy + j; if (q <= 0 || X < 0 || Y < 0 || X >= LARG || Y >= ALT) continue; const o = (Y * LARG + X) * 4, a = Math.min(1, q); for (let e = 0; e < 3; e++) d[o + e] += (cor[e] - d[o + e]) * a; } } };
  if (borda) pinta(borda[0], borda[1]); pinta(tinta, 0);
}
/** faz antes os mapas dos números, em passos curtos */
export const passosDosNumeros = (alt: number, prop: number): (() => void)[] => Array.from({length: 10}, (_, i) => () => { mapa(String(i), Math.round(alt), ajuste(prop)); });
