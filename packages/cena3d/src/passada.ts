// A passada: de onde o corpo está e da velocidade dele saem os passos. Cada pé pisa num ponto do campo e fica preso ali até
// sair do chão; no ar, vai até o ponto onde o corpo estará quando ele pisar de novo. A perna é resolvida a partir do pé (o
// quadril desce o quanto a perna mais esticada pede), então ninguém patina: nem na curva, nem de lado, nem de costas.
// Um passo depende do anterior: a passada anda para a frente no tempo (andar) e guarda onde cada pé está.
// Lugares no mundo da cena; alturas, comprimentos e velocidades em metros do corpo (E: quantas unidades vale 1 m).
import {PERNA} from "./corpo.ts";
import {base, com, giro, lim, mistura, suave, type Postura} from "./postura.ts";

/** o lado do corpo: 0 é o esquerdo (+x de quem olha para +z) */
export type Pe = 0 | 1;
/** onde o corpo está, para onde olha e a velocidade dele (unidades por segundo) */
export interface Corpo {x: number; z: number; dir: number; vx: number; vz: number}
/** um pé: onde está o apoio dele (a sola, embaixo dos dedos) e a altura (m); o calcanhar levantado (rad); no chão ou no ar. No ar:
 *  de onde saiu (a partir do corpo, com o calcanhar e o ponto da passada) */
interface UmPe {x: number; z: number; y: number; c: number; chao: boolean; dx: number; dz: number; dc: number; de: number; /** onde vai pisar, a partir do corpo; null: acabou de sair do chão */ ate: [number, number] | null}
/** um encontro marcado: no instante t, o pé estará no ponto fase da passada dele (0 a 1: de 0 a APOIO pisando, depois no ar) e,
 *  se x e z vêm, ele pisa ali antes disso */
export interface Encontro {t: number; pe: Pe; fase: number; x?: number; z?: number}
/** o jeito de estar em pé: quanto os pés abrem para cada lado e quanto o quadril desce (m) */
export interface Jeito {abre: number; baixa: number}
export const SOLTO: Jeito = {abre: 0.105, baixa: 0}, NA_ESPERA: Jeito = {abre: 0.25, baixa: 0.115};
export interface Passada {
  fase: number; pes: [UmPe, UmPe];
  /** a altura do quadril (m), a aceleração (m/s², suavizada) e o quanto o corpo anda (m/s) */
  alt: number; ax: number; az: number; v: number;
  vx: number; vz: number; marcado: Encontro | null; nova: boolean;
}

// do tornozelo ao ponto em que a sola pisa (embaixo dos dedos), a perna esticada e a altura do quadril de pé
const DEDO_Y = 0.08, DEDO_Z = 0.115, L1 = PERNA.coxa, L2 = PERNA.canela, ESTICADA = (L1 + L2) * 0.992, QUADRIL = 0.95, BACIA = 0.095;
// perto de esticar, o joelho cede: a perna nunca trava nem destrava de repente. Nos últimos MOLE metros, ela vai ficando mais devagar
const MOLE = 0.045, cede = (d: number, mole: number) => { const m = ESTICADA - mole; return d < m ? d : ESTICADA - mole * Math.exp((m - d) / mole); };
// os ossos não são retos: o joelho e o tornozelo ficam um pouco à frente e atrás da linha da perna
const TORTO_COXA = 0.012, TORTO_CANELA = 0.041;
const frac = (v: number) => v - Math.floor(v), quinta = (s: number) => s * s * s * (s * (s * 6 - 15) + 10);
/** quantos metros o corpo anda numa volta (dois passos) */
export const volta = (v: number) => 0.62 + 0.52 * v;
/** que parte da volta cada pé passa no chão */
export const apoio = (v: number) => Math.min(v < 1.5 ? 0.6 : v < 3.5 ? 0.6 - 0.125 * (v - 1.5) : 0.35, 0.84 / volta(v));

export function criarPassada(n = 0): Passada {
  const pe = (): UmPe => ({x: 0, z: 0, y: 0, c: 0, chao: true, dx: 0, dz: 0, dc: 0, de: 0, ate: null});
  return {fase: frac(n * 0.37), pes: [pe(), pe()], alt: QUADRIL, ax: 0, az: 0, v: 0, vx: 0, vz: 0, marcado: null, nova: true};
}
/** o ponto da passada do pé (0 a 1): 0 é a hora em que ele pisa */
export const pontoDo = (s: Passada, pe: Pe) => frac(s.fase + pe * 0.5);
/** quantas voltas por segundo a passada dá, na velocidade v */
export const cadencia = (v: number) => v / volta(v);

/** para onde o corpo fica de frente ao bater na bola na direção dir: correndo, só um pouco virado em relação à corrida; a perna
 *  é que vai na direção da bola. vx e vz em m/s */
export const virado = (dir: number, vx: number, vz: number) => { const v = Math.hypot(vx, vz), k = suave((v - 1) / 2.6); if (!k) return dir; const vai = Math.atan2(vx, vz), d = giro(dir - vai), m = Math.PI + (0.6 - Math.PI) * k; return vai + lim(d, -m, m); };
/** a passada anda dt segundos; c: o corpo já no lugar novo; agora: o instante, para o encontro marcado */
export function andar(s: Passada, c: Corpo, E: number, dt: number, agora = 0, j: Jeito = SOLTO) {
  const vx = c.vx / E, vz = c.vz / E, v = Math.hypot(vx, vz), S = Math.sin(c.dir), C = Math.cos(c.dir);
  // o lugar dos pés parado (dos lados do corpo), a partir do quadril: para o lado (esquerdo é +) e para a frente
  const lugar = (lado: number, frente: number): [number, number] => [c.x + (lado * C + frente * S) * E, c.z + (frente * C - lado * S) * E];
  if (s.nova) {
    s.nova = false; s.v = v; s.vx = vx; s.vz = vz; s.ax = s.az = 0; s.alt = QUADRIL - j.baixa;
    s.pes.forEach((p, i) => { const f = v > 0.4 ? (0.3 - 0.6 * frac(s.fase + i * 0.5)) : 0; [p.x, p.z] = lugar(i ? -j.abre : j.abre, 0.1 + f); p.chao = true; p.y = p.c = 0; });
  }
  if (!(dt > 0)) return;  // o tempo não andou: o corpo fica como estava
  const ka = 1 - Math.exp(-dt * 7); s.ax += ((vx - s.vx) / dt - s.ax) * ka; s.az += ((vz - s.vz) / dt - s.az) * ka; s.vx = vx; s.vz = vz; s.v = v;
  // de lado e de costas o passo é mais curto
  const ux = v > 0.05 ? vx / v : S, uz = v > 0.05 ? vz / v : C, reto = ux * S + uz * C, lado = Math.sqrt(Math.max(0, 1 - reto * reto)), curto = 1 - 0.34 * lado - (reto < 0 ? -0.25 * reto : 0), L = volta(v) * curto, B = apoio(v), X = B * L;
  // ---------- o ritmo ----------
  // parado, os pés só se mexem quando estão fora do lugar
  const fora = s.pes.some((p, i) => { const [x, z] = lugar(i ? -j.abre : j.abre, 0.1); return Math.hypot(p.x - x, p.z - z) > 0.17 * E; }), noAr = s.pes.some(p => !p.chao);
  let f = v / L; if (v < 0.5) f = fora || noAr ? Math.max(f, 1.5) : v < 0.2 ? 0 : f; f = Math.min(f, 2.4);
  // com um encontro marcado, a passada se apressa ou se demora para chegar nele no pé certo
  const m = s.marcado; if (m && agora > m.t + 0.02) s.marcado = null;
  if (m && agora < m.t) {
    const falta = m.t - agora, d = frac(m.fase - pontoDo(s, m.pe)), calma = Math.max(f, 1), quer = calma * falta; f = lim((d + Math.max(0, Math.round(quer - d))) / Math.max(falta, dt), calma * (0.2 + 0.5 * suave((v - 1) / 2.5)), calma * (2.4 - 0.9 * suave((v - 1) / 2.5)));
  }
  // parado, o primeiro passo é o do pé que está mais fora do lugar
  if (!m && v < 0.5 && fora && !noAr) { const d = s.pes.map((p, i) => { const [x, z] = lugar(i ? -j.abre : j.abre, 0.1); return Math.hypot(p.x - x, p.z - z); }), i = d[1] > d[0] ? 1 : 0; s.fase = B - i * 0.5 + 1; }
  const era = s.fase; s.fase = era + f * dt;
  // ---------- os pés ----------
  s.pes.forEach((p, i) => {
    const pe = i as Pe, q = frac(s.fase + i * 0.5), ladoDele = i ? -j.abre : j.abre, corre = suave((v - 1.6) / 2.6);
    // o quadril até o apoio: longe demais para a perna, o pé solta antes
    const [hx, hz] = lugar(i ? -BACIA : BACIA, 0), longe = Math.hypot(p.x - hx, p.z - hz) / E, [px, pz] = lugar(ladoDele, 0.1);
    const queda = p.chao && (q >= B || (longe > 0.66 && q > 0.06)), pisa = !p.chao && (q < B && q < p.de);
    if (queda && (f > 0 || longe > 0.66)) { p.chao = false; p.dx = p.x - c.x; p.dz = p.z - c.z; p.dc = p.c; p.de = q; p.ate = null; }
    if (pisa) { p.chao = true; p.y = 0; p.c = 0; }
    // onde ele vai pisar: embaixo do corpo no meio do apoio seguinte; na arrancada, mais atrás, e na freada, mais à frente
    if (!p.chao) {
      const h = lim((q - p.de) / Math.max(0.04, 1 - p.de)), F = Math.max(f, 0.6), resta = (1 - q) / F, T = (1 - p.de) / F;
      const a = (0.5 - 0.13 * corre) * X * suave((v - 0.2) / 0.7), k = 0.028 * suave(v / 1.5); let rx = px - c.x + (ux * a - s.ax * k) * E, rz = pz - c.z + (uz * a - s.az * k) * E;
      if (m && m.x != null && m.pe === pe && agora + resta <= m.t + 0.02 && agora + resta + 0.75 / F > m.t) { const mx = m.x - c.x - vx * resta * E, mz = m.z! - c.z - vz * resta * E, d = Math.hypot(mx, mz), g = Math.min(1, 0.72 * E / (d || 1)); rx = mx * g; rz = mz * g; }
      // o lugar do passo muda aos poucos, para o pé não saltar no ar
      if (p.ate) { const e = 1 - Math.exp(-dt * 16); rx = p.ate[0] + (rx - p.ate[0]) * e; rz = p.ate[1] + (rz - p.ate[1]) * e; } p.ate = [rx, rz];
      // o caminho dele é visto do corpo: fica um pouco para trás ao sair, passa por baixo e espera o chão chegar
      const h2 = h * h, h3 = h2 * h, m0 = -Math.min(1, v * T * (1 - 0.5 * corre)) * E, m1 = -Math.min(0.8, v * T * (1 - 0.65 * corre)) * E, A = 2 * h3 - 3 * h2 + 1, M = (h3 - 2 * h2 + h) * m0 + (h3 - h2) * m1, passo = Math.hypot(rx - p.dx, rz - p.dz) / E;
      p.x = c.x + p.dx * A + rx * (1 - A) + ux * M; p.z = c.z + p.dz * A + rz * (1 - A) + uz * M;
      // sai do chão sem tranco, sobe logo e desce devagar até pisar; correndo, o calcanhar vai quase até a coxa
      const sobe = (0.055 + 0.2 * suave((v - 0.9) / 3.2)) * lim(passo / 0.5, 0.25, 1); p.y = sobe * Math.sin(Math.PI * h ** 0.72) ** 1.7;
      p.c = p.dc + (-0.08 - p.dc) * suave(h / 0.85) + 0.5 * corre * Math.sin(Math.PI * lim(h / 0.7)) ** 1.6 * (h < 0.7 ? 1 : 0);
    } else {
      // no fim do apoio, o calcanhar sai do chão e o pé empurra
      const u = v > 0.25 ? q / B : 0, alvo = (0.42 + 0.5 * corre) * suave((u - 0.45) / 0.6) * suave(v / 1.2); p.c += (alvo - p.c) * (1 - Math.exp(-dt * 40)); p.y = 0;
    }
  });
  // ---------- a altura do quadril ----------
  // correndo, o corpo desce no meio do apoio e sobe no ar; e nunca fica mais alto do que a perna alcança
  const corre = suave((v - 1.8) / 2.2), quer = QUADRIL - j.baixa - 0.045 * corre - 0.024 * corre * Math.cos(4 * Math.PI * (frac(s.fase) - B / 2)); let teto = quer;
  s.pes.forEach((p, i) => {
    // o pé que está no ar só conta quando está para pisar
    const [ty, tx, tz] = tornozelo(p, S, C, E), [hx, hz] = lugar(i ? -BACIA : BACIA, 0), d = Math.hypot(tx - hx, tz - hz) / E, h = p.chao ? 1 : lim((frac(s.fase + i * 0.5) - p.de) / Math.max(0.04, 1 - p.de));
    teto = Math.min(teto, quer + (Math.min(quer, ty + Math.sqrt(Math.max(0.12, (ESTICADA - MOLE * 0.6 * lim(1.2 - 1.8 * d)) ** 2 - d * d)) + PERNA.encaixe) - quer) * suave((h - 0.6) / 0.35));
  });
  s.alt += (teto - s.alt) * (1 - Math.exp(-dt * (teto < s.alt ? 45 : 16)));
  // no fim do apoio, com a perna já quase esticada, o calcanhar sobe o que for preciso para a ponta do pé não escorregar
  s.pes.forEach((p, i) => {
    if (!p.chao) return; const [hx, hz] = lugar(i ? -BACIA : BACIA, 0), falta = (k: number) => { const [ty, tx, tz] = tornozelo({...p, c: k}, S, C, E); return Math.hypot(Math.hypot(tx - hx, tz - hz) / E, s.alt - PERNA.encaixe - ty) - (ESTICADA - MOLE); };
    if (falta(p.c) > 0) { let a = p.c, b = Math.min(1.15, p.c + 7 * dt); for (let n = 0; n < 5; n++) { const m = (a + b) / 2; if (falta(m) > 0) a = m; else b = m; } p.c = b; }
  });
}
// o tornozelo de um pé: a altura (m) e o lugar, com o calcanhar levantado
function tornozelo(p: {x: number; z: number; y: number; c: number}, S: number, C: number, E: number): [number, number, number] {
  const tras = DEDO_Z * Math.cos(p.c) - DEDO_Y * Math.sin(p.c); return [p.y + DEDO_Y * Math.cos(p.c) + DEDO_Z * Math.sin(p.c) + 0.005, p.x - S * tras * E, p.z - C * tras * E];
}

// ---------- a perna, a partir do pé ----------
type P3 = [number, number, number];
// o quadril no mundo dele: o tronco leva um quarto da inclinação para a bacia (movimento.ts, posar)
const girar = (T: number, tr: number, [x, y, z]: P3): P3 => { const a = Math.cos(tr), b = Math.sin(tr), X = x * a + z * b, Z = -x * b + z * a, c = Math.cos(T), d = Math.sin(T); return [X, y * c - Z * d, y * d + Z * c]; };
const desgirar = (T: number, tr: number, [x, y, z]: P3): P3 => { const c = Math.cos(T), d = Math.sin(T), Y = y * c + z * d, Z = -y * d + z * c, a = Math.cos(tr), b = Math.sin(tr); return [x * a - Z * b, Y, x * b + Z * a]; };
const bacia = (p: Postura): [number, number] => [p.tronco * 0.25 + p.rola, p.torce * -0.3];
/** os ângulos da perna (quadril, abertura e joelho) para o tornozelo ficar em alvo (m: para a esquerda, altura e para a
 *  frente, a partir do chão embaixo do corpo), com o quadril na altura alt e o tronco da postura p */
export function pernaAte(p: Postura, alt: number, pe: Pe, alvo: P3, mole = 0.008): [q: number, a: number, j: number] {
  const s = pe ? -1 : 1, [T, tr] = bacia(p), o = girar(T, tr, [s * BACIA, -PERNA.encaixe, 0]), d = desgirar(T, tr, [alvo[0] - o[0], alvo[1] - alt - o[1], alvo[2] - o[2]]);
  const D = Math.max(0.26, cede(Math.hypot(...d), mole)), k = D / (Math.hypot(...d) || 1), [x, y, z] = [d[0] * k, d[1] * k, d[2] * k];
  const jj = Math.PI - Math.acos(lim((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)), Y = -L1 - L2 * Math.cos(jj), Z = -L2 * Math.sin(jj), sen = lim(-x / Y, -0.9, 0.9), y1 = Math.sqrt(1 - sen * sen) * Y;
  // a coxa vai de bem atrás do corpo até acima da cintura, sempre na mesma volta
  const al = giro(Math.atan2(z, y) - Math.atan2(Z, y1) + 0.6) - 0.6 + TORTO_COXA; return [-al - p.tronco * 0.25, s * Math.asin(sen), Math.max(0.02, jj - TORTO_COXA - TORTO_CANELA)];
}
/** o contrário: onde fica o tornozelo (m) com a perna nos ângulos da postura p */
export function tornozeloDe(p: Postura, alt: number, pe: Pe): P3 {
  const s = pe ? -1 : 1, [T, tr] = bacia(p), q = pe ? p.qD : p.qE, a = pe ? p.qDa : p.qEa, j = pe ? p.jD : p.jE, o = girar(T, tr, [s * BACIA, -PERNA.encaixe, 0]);
  const Y = -L1 * Math.cos(-TORTO_COXA) - L2 * Math.cos(j + TORTO_CANELA), Z = -L1 * Math.sin(-TORTO_COXA) - L2 * Math.sin(j + TORTO_CANELA), x = -Math.sin(s * a) * Y, y1 = Math.cos(s * a) * Y, al = -q - p.tronco * 0.25, y = y1 * Math.cos(al) - Z * Math.sin(al), z = y1 * Math.sin(al) + Z * Math.cos(al), v = girar(T, tr, [x, y, z]);
  return [v[0] + o[0], v[1] + o[1] + alt, v[2] + o[2]];
}
const comPerna = (p: Postura, pe: Pe, [q, a, j]: [number, number, number], t: number): Postura => pe ? {...p, qD: q, qDa: a, jD: j, tD: t} : {...p, qE: q, qEa: a, jE: j, tE: t};
/** a bola no instante do toque, para o pé chegar nela: onde (mundo) e para onde ela sai (ou de onde vem, no domínio) */
export interface Contato {t: number; pe: Pe; x: number; y: number; z: number; ux: number; uz: number; /** o raio da bola */ r: number}
/** um pé no ar que vai por um caminho dele: o tornozelo neste ponto (mundo; a altura em m), e o quanto isso vale */
export interface Guia {pe: Pe; x: number; y: number; z: number; k: number}
/** quanto o pé está indo à bola, u segundos depois do toque (0 a 1) */
export const noContato = (u: number) => u < 0 ? suave((u + 0.19) / 0.18) : 1 - suave((u - 0.01) / 0.08);
/** onde fica o tornozelo de quem toca na bola, no mundo: atrás dela, com a chuteira encostando (o bico, ou o lado do pé, para
 *  quem está de lado para ela). dir: para onde o corpo olha */
export function peNaBola(k: Contato, E: number, dir: number): P3 { const reto = Math.abs(k.ux * Math.sin(dir) + k.uz * Math.cos(dir)), d = k.r + (0.06 + 0.11 * reto) * E; return [k.x - k.ux * d, Math.max(0.1, k.y / E + 0.035), k.z - k.uz * d]; }

/** põe as pernas da postura p nos pés da passada. solta: o quanto cada perna fica com os ângulos de p (o gesto dela), de 0 a 1;
 *  contato: quem toca na bola neste instante; guia: o pé que segue o caminho dele no ar */
export function apoiar(p: Postura, s: Passada, c: Corpo, E: number, solta: [number, number], contato: Contato | null = null, agora = 0, guia: Guia | null = null): Postura {
  const S = Math.sin(c.dir), C = Math.cos(c.dir), alt = s.alt + p.y, local = (x: number, y: number, z: number): P3 => { const dx = (x - c.x) / E, dz = (z - c.z) / E; return [dx * C - dz * S, y, dx * S + dz * C]; }; let r = p;
  for (const pe of [0, 1] as const) {
    const w = solta[pe], u = s.pes[pe], q = pe ? p.qD : p.qE, a = pe ? p.qDa : p.qEa, j = pe ? p.jD : p.jE, t = pe ? p.tD : p.tE; let g: [number, number, number] = [q, a, j], tt = t;
    if (w < 1) {
      const [y, x, z] = tornozelo(u, S, C, E), n = pernaAte(p, alt, pe, local(x, y + Math.max(0, p.y), z), MOLE); g = [n[0] + (q - n[0]) * w, n[1] + (a - n[1]) * w, n[2] + (j - n[2]) * w];
      tt = lim(n[2] - n[0] - u.c, -0.75, 0.5); tt += (t - tt) * w;
    }
    // o pé do gesto não entra na grama
    if (w > 0) { const o = tornozeloDe(comPerna(p, pe, g, tt), alt, pe); if (o[1] < 0.088) { g = pernaAte(p, alt, pe, [o[0], 0.088, o[2]]); } tt += (lim(g[2] - g[0], -0.75, 0.5) - tt) * w * lim((0.14 - o[1]) / 0.06); }
    if (contato && contato.pe === pe) {
      const k = noContato(agora - contato.t); if (k > 0) { const b = pernaAte(p, alt, pe, local(...peNaBola(contato, E, c.dir))); g = [g[0] + (b[0] - g[0]) * k, g[1] + (b[1] - g[1]) * k, g[2] + (b[2] - g[2]) * k]; tt += (lim(b[2] - b[0] - 0.12, -0.7, 0.45) - tt) * k; }
    }
    if (guia && guia.pe === pe && guia.k > 0) { const b = pernaAte(p, alt, pe, local(guia.x, guia.y, guia.z)); g = [g[0] + (b[0] - g[0]) * guia.k, g[1] + (b[1] - g[1]) * guia.k, g[2] + (b[2] - g[2]) * guia.k]; tt += (lim(b[2] - b[0] - 0.1, -0.7, 0.45) - tt) * guia.k; }
    r = comPerna(r, pe, g, tt);
  }
  return r;
}

// ---------- o corpo em cima das pernas ----------
const PARADO = com({tronco: 0.12, tE: 0.16, tD: 0.16, coE: 0.6, coD: 0.6, omEa: 0.24, omDa: 0.24, y: 0});
/** o tronco, a cabeça e os braços de quem anda ou corre: os braços vão contra as pernas, e o corpo se inclina para a frente na
 *  arrancada, para trás na freada e para dentro na curva */
export function marcha(s: Passada, dir: number): Postura {
  const v = s.v, f = lim((v - 1) / 6), n = Math.sin((s.fase + 0.25) * Math.PI * 2), br = 0.3 + 0.5 * f, S = Math.sin(dir), C = Math.cos(dir), af = lim(s.ax * S + s.az * C, -9, 9), al = lim(s.ax * C - s.az * S, -9, 9), reto = v > 0.3 ? (s.vx * S + s.vz * C) / v : 1;
  const corre: Postura = {...base, tronco: 0.07 + 0.17 * f * reto, torce: 0.16 * n * (0.5 + 0.5 * f), tomba: 0.03 * Math.cos((s.fase + 0.25) * Math.PI * 2), cabeca: -0.05 - 0.1 * f, olha: -0.12 * n, omE: -0.05 - br * n, omD: -0.05 + br * n, omEa: 0.17, omDa: 0.17, coE: 0.8 + 0.75 * f - 0.25 * n, coD: 0.8 + 0.75 * f + 0.25 * n, y: 0};
  const p = mistura(PARADO, corre, suave((v - 0.35) / 1.1)); return {...p, tronco: lim(p.tronco + 0.026 * af, -0.12, 0.5), tomba: p.tomba + 0.034 * al, omEa: p.omEa + 0.012 * Math.max(0, -af), omDa: p.omDa + 0.012 * Math.max(0, -af)};
}

// ---------- a passagem de um gesto ao outro ----------
const DURA = 0.2;
/** a última postura desenhada de um corpo: quando o gesto muda de repente, o que sobra da diferença some aos poucos */
export interface Memoria {ultima: Postura | null; falta: Postura | null; t: number; chave: unknown; solta: [number, number]; quando: number; /** a última altura do quadril (m) */ alt: number}
export const criarMemoria = (): Memoria => ({ultima: null, falta: null, t: 0, chave: null, solta: [0, 0], quando: -1, alt: 0});
const JUNTAS = Object.keys(base) as (keyof Postura)[];
/** suaviza a postura p (sem as pernas de apoio, que vêm depois). chave: o gesto em curso; agora: o instante */
export function suavizar(m: Memoria, p: Postura, chave: unknown, solta: [number, number], agora: number): {postura: Postura; solta: [number, number]} {
  const dt = m.quando < 0 ? 1 : Math.max(0, agora - m.quando); m.quando = agora;
  if (chave !== m.chave && m.ultima) { const f = {} as Postura; for (const j of JUNTAS) f[j] = m.ultima[j] - p[j]; m.falta = f; m.t = agora - dt; }
  m.chave = chave;
  let r = p; if (m.falta) { const k = 1 - suave((agora - m.t) / DURA); if (k <= 0) m.falta = null; else { r = {} as Postura; for (const j of JUNTAS) r[j] = p[j] + m.falta[j] * k; } }
  m.ultima = r;
  // a perna passa do chão para o gesto (e volta) em pouco mais de um décimo de segundo
  const q = dt / 0.12; m.solta = [0, 1].map(i => m.solta[i] + lim(solta[i] - m.solta[i], -q, q)) as [number, number];
  return {postura: r, solta: m.solta};
}
