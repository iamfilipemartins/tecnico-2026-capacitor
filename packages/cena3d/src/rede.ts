// A rede do gol: um pano só (o teto, o fundo e os dois lados), preso ao travessão, às traves e às hastes de trás; a barra dele, no
// chão, não sobe, mas corre um pouco. Cada nó é puxado pelos vizinhos e pela corda que o segura no lugar: a bola empurra os que
// encontra, eles levam os outros, e a onda corre pela rede toda até ela sossegar. O fio não estica além de um pouco, então o pano
// inteiro vai junto com a bola.
// Medidas em unidades do campo; m: quantas vale 1 m.
export type P3 = [number, number, number];
/** as medidas de um gol: de onde a onde vão as traves (x), a altura do travessão, a profundidade e quantas unidades vale 1 m */
export interface MedidasGol {p0: number; p1: number; alt: number; fundo: number; m: number}
/** um pedaço plano da rede, para desenhar: os nós dele em fileiras de nu + 1, e a posição de cada um no pano aberto (unidades) */
export interface Face {nu: number; nv: number; no: Uint16Array; fio: Float32Array}
export interface Pano {
  /** onde está cada nó (x, y, z) */
  pos: Float32Array; faces: Face[];
  /** anda dt segundos, com a bola (centro) dentro do gol ou sem ela */
  passo(dt: number, bola: P3 | null): void;
  /** volta ao repouso */
  volta(): void;
  /** o quanto o nó mais longe do lugar dele se afastou (m) */
  agito(): number;
}
// a onda corre a ONDA m/s; a corda puxa o nó de volta (1/s²) e o ar o freia (1/s); o fio estica até FOLGA
const ONDA = 7, CORDA = 30, AR = 1.5, FIO = 0.012, FOLGA = 1.09, PASSO = 1 / 120;
/** leve: menos nós, para o app */
export function criarPano({p0, p1, alt, fundo, m}: MedidasGol, raio: number, leve = false): Pano {
  const vao = (leve ? 0.5 : 0.25) * m, nx = Math.round((p1 - p0) / vao), nz = Math.round(fundo / vao), ny = Math.round(alt / vao), S = Math.PI, fila = nx + 1;
  const ini: number[] = [], livre: number[] = [], novo = (x: number, y: number, z: number, preso: boolean) => { ini.push(x, y, z); livre.push(preso ? 0 : 1); return livre.length - 1; };
  // o teto e o fundo: do travessão para trás e, dali, até o chão. Solta entre as hastes, a beira de trás cede um pouco
  for (let r = 0; r <= nz + ny; r++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, barriga = Math.sin(S * u) ** 0.7, v = r / nz, w = (r - nz) / ny;
    novo(p0 + (p1 - p0) * u, r <= nz ? alt - 0.07 * m * barriga * Math.sin(S / 2 * v) - 0.04 * m * Math.sin(S * v) * barriga : alt * (1 - w) - 0.07 * m * barriga * (1 - w), -fundo * Math.min(1, v), r === 0 || ((r === nz || r === nz + ny) && (i === 0 || i === nx)));
  }
  // os lados: a beira de cima é a do teto, e a de trás, a do fundo
  const lado = (s: 0 | 1) => { const q: number[] = [], x = s ? p1 : p0; for (let b = 0; b <= ny; b++) for (let a = 0; a <= nz; a++) q.push(b === 0 ? a * fila + s * nx : a === nz ? (nz + b) * fila + s * nx : novo(x, alt * (1 - b / ny), -fundo * a / nz, a === 0)); return q; };
  const L = lado(0), R = lado(1), n = livre.length, repouso = Float32Array.from(ini), pos = Float32Array.from(ini), vel = new Float32Array(n * 3), era = new Float32Array(n * 3), forca = new Float32Array(n * 3), fora = new Float32Array(n * 3), solto = Uint8Array.from({length: n * 3}, (_, i) => livre[Math.floor(i / 3)]);
  // a barra da rede, no chão: não sobe, mas corre para trás e para os lados quando a bola a leva
  const barra = livre.map((v, k) => v && ini[k * 3 + 1] === 0);
  // os fios: de cada nó ao vizinho, em cada face, uma vez só
  const fios = new Map<number, [number, number]>(), liga = (a: number, b: number) => { if (livre[a] || livre[b]) fios.set(Math.min(a, b) * n + Math.max(a, b), [a, b]); };
  const malha = (q: (i: number, j: number) => number, nu: number, nv: number) => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { if (i < nu) liga(q(i, j), q(i + 1, j)); if (j < nv) liga(q(i, j), q(i, j + 1)); } };
  malha((i, j) => j * fila + i, nx, nz + ny); for (const q of [L, R]) malha((i, j) => q[j * (nz + 1) + i], nz, ny);
  const F = Int32Array.from([...fios.values()].flat()), max = Float32Array.from([...fios.values()].map(([a, b]) => FOLGA * Math.hypot(ini[a * 3] - ini[b * 3], ini[a * 3 + 1] - ini[b * 3 + 1], ini[a * 3 + 2] - ini[b * 3 + 2])));
  const face = (nu: number, nv: number, q: (i: number, j: number) => number, fio: (i: number, j: number) => [number, number]): Face => { const no: number[] = [], f: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { no.push(q(i, j)); f.push(...fio(i, j)); } return {nu, nv, no: Uint16Array.from(no), fio: Float32Array.from(f)}; };
  const larg = p1 - p0, faces = [face(nx, nz, (i, j) => j * fila + i, (i, j) => [larg * i / nx, fundo * (j / nz - 1)]), face(nx, ny, (i, j) => (nz + j) * fila + i, (i, j) => [larg * i / nx, alt * j / ny]), ...[L, R].map(q => face(nz, ny, (i, j) => q[j * (nz + 1) + i], (i, j) => [fundo * i / nz, alt * j / ny]))];
  // quem a bola empurra, e para onde: o fundo para trás, o teto para cima, cada lado para fora
  const paineis: {nos: number[]; eixo: 0 | 1 | 2; s: 1 | -1}[] = [{nos: [...faces[1].no], eixo: 2, s: -1}, {nos: [...faces[0].no], eixo: 1, s: 1}, {nos: L, eixo: 0, s: -1}, {nos: R, eixo: 0, s: 1}].map(p => ({...p, nos: p.nos.filter(k => livre[k])} as {nos: number[]; eixo: 0 | 1 | 2; s: 1 | -1}));
  const nariz = 0.6 * vao, bico = 0.4 * m, ate = nariz + 0.5 * m;
  function empurra(b: P3) {
    for (const {nos, eixo, s} of paineis) {
      const p = eixo === 0 ? 1 : 0, q = eixo === 2 ? 1 : 2, fora = b[eixo] * s + raio;
      for (const k of nos) { const o = k * 3, dp = pos[o + p] - b[p], dq = pos[o + q] - b[q], dd = dp * dp + dq * dq; if (dd > ate * ate) continue; const e = Math.max(0, Math.sqrt(dd) - nariz), quer = fora - e * e / bico; if (pos[o + eixo] * s < quer) pos[o + eixo] = quer * s; }
    }
  }
  const mola = (ONDA * m / vao) ** 2, atrito = FIO * mola, max2 = max.map(v => v * v);
  function anda(h: number, bola: P3 | null) {
    // cada nó: a corda, o ar e os quatro vizinhos (o quanto cada um saiu do lugar)
    for (let i = 0; i < n * 3; i++) { fora[i] = mola * (pos[i] - repouso[i]) + atrito * vel[i]; forca[i] = -CORDA * (pos[i] - repouso[i]) - AR * vel[i]; }
    for (let f = 0; f < F.length; f += 2) { const a = F[f] * 3, b = F[f + 1] * 3; for (let e = 0; e < 3; e++) { const k = fora[b + e] - fora[a + e]; forca[a + e] += k; forca[b + e] -= k; } }
    era.set(pos); for (let i = 0; i < n * 3; i++) if (solto[i]) pos[i] += (vel[i] + forca[i] * h) * h;
    for (let v = 0; v < 3; v++) {
      if (bola) empurra(bola);
      // o fio não estica mais do que a folga: puxa os dois lados
      for (let f = 0; f < max.length; f++) { const i = F[f * 2], j = F[f * 2 + 1], a = i * 3, b = j * 3, dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], dd = dx * dx + dy * dy + dz * dz; if (dd <= max2[f]) continue; const k = (1 - max[f] / Math.sqrt(dd)) / (livre[i] + livre[j]), p = k * livre[i], q = k * livre[j]; pos[a] += dx * p; pos[a + 1] += dy * p; pos[a + 2] += dz * p; pos[b] -= dx * q; pos[b + 1] -= dy * q; pos[b + 2] -= dz * q; }
    }
    if (bola) empurra(bola);
    for (let k = 0; k < n; k++) { const o = k * 3; if (livre[k] && (barra[k] || pos[o + 1] < 0.015 * m)) pos[o + 1] = barra[k] ? 0 : 0.015 * m; for (let e = o; e < o + 3; e++) vel[e] = (pos[e] - era[e]) / h; }
  }
  return {pos, faces,
    passo(dt, bola) { const v = Math.max(1, Math.round(dt / PASSO)); for (let i = 0; i < v; i++) anda(dt / v, bola); },
    volta() { pos.set(repouso); vel.fill(0); },
    agito() { let q = 0; for (let i = 0; i < n * 3; i++) q = Math.max(q, Math.abs(pos[i] - repouso[i])); return q / m; }
  };
}
/** a rede de uma cena já conhecida: onde ela está em cada instante (s), feita quadro a quadro desde a batida e guardada, para sair
 *  igual em qualquer ordem. bola: onde ela está em cada instante; de: quando ela bate; ate: até quando vai a cena */
export function filmar(p: Pano, bola: (s: number) => P3, de: number, ate: number): (s: number) => boolean {
  const FPS = 60, quadros: Float32Array[] = [], tudo = Math.ceil((ate - de) * FPS) + 1; let parada = true;
  p.volta(); const repouso = p.pos.slice(); let vez = 0;
  return s => {
    const k = Math.min(tudo, (s - de) * FPS); if (k <= 0) { if (parada) return false; p.pos.set(repouso); parada = true; return true; }
    parada = false; const i = Math.ceil(k);
    if (vez < i) { if (quadros.length) p.pos.set(quadros[vez - 1]); for (; vez < i; vez++) { p.passo(1 / FPS, bola(de + (vez + 1) / FPS)); quadros.push(p.pos.slice()); } }
    const b = quadros[i - 1], a = i > 1 ? quadros[i - 2] : repouso, f = k - (i - 1); for (let j = 0; j < b.length; j++) p.pos[j] = a[j] + (b[j] - a[j]) * f;
    return true;
  };
}
