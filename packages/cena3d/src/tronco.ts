// A camisa em volta do corpo e o que sai por cima dela: a abertura do pescoço, de cada corte de gola, a gola costurada na borda e
// a pele do peito, que aparece na abertura
import type {Corte} from "@jogo/motor/camisa";
import type {Porte} from "./aparencia.ts";
import {an, Malha, type Anel, type Largura, type Peso} from "./malha.ts";

// a camisa: a frente, as costas (cada uma com a sua metade da textura) e as mangas. A textura (camisa.ts): a frente em u de
// 0 a FAIXA, as costas até 2×FAIXA e as mangas no resto; v de cima (0) para baixo (1)
export const FAIXA = 0.40625;
export const TOPO = 1.5, BARRA = 0.875, MEIA = 0.205;
/** a manga na textura: onde ela começa e quantas vezes ela aparece maior que o corpo */
export const MANGA = {topo: 1.47, vezes: 2} as const;
/** o quanto cada porte alarga ou estreita cada parte do corpo */
export const LARGURA: Record<Porte, Largura> = {medio: {}, magro: {pescoco: 0.93, peito: 0.95, coluna: 0.93, quadril: 0.95, ombroE: 0.9, ombroD: 0.9, cotoveloE: 0.92, cotoveloD: 0.92, coxaE: 0.93, coxaD: 0.93, joelhoE: 0.95, joelhoD: 0.95},
  forte: {pescoco: 1.12, peito: 1.07, coluna: 1.07, quadril: 1.05, ombroE: 1.14, ombroD: 1.14, cotoveloE: 1.11, cotoveloD: 1.11, coxaE: 1.08, coxaD: 1.08, joelhoE: 1.06, joelhoD: 1.06}};
type P3 = [number, number, number];
const T: Anel[] = [
  an(0, 0.875, 0, 0.203, 0.143, ["quadril"], 2.3), an(0, 0.9, 0, 0.198, 0.14, ["quadril"], 2.3), an(0, 0.96, 0, 0.183, 0.13, ["quadril", "coluna", 0.3], 2.3), an(0, 1.03, 0.003, 0.169, 0.119, ["quadril", "coluna", 0.7], 2.3),
  an(0, 1.1, 0.006, 0.16, 0.112, ["coluna"], 2.3), an(0, 1.17, 0.006, 0.165, 0.115, ["coluna", "peito", 0.4], 2.3), an(0, 1.24, 0.006, 0.174, 0.121, ["coluna", "peito", 0.8], 2.35), an(0, 1.31, 0.006, 0.183, 0.126, ["peito"], 2.4),
  an(0, 1.37, 0.002, 0.189, 0.122, ["peito"], 2.4), an(0, 1.405, -0.003, 0.187, 0.115, ["peito"], 2.35), an(0, 1.435, -0.006, 0.176, 0.105, ["peito"], 2.25), an(0, 1.46, -0.009, 0.152, 0.094, ["peito"], 2.15), an(0, 1.48, -0.011, 0.122, 0.084, ["peito"], 2.05), an(0, 1.497, -0.012, 0.092, 0.074, ["peito"]), an(0, 1.51, -0.012, 0.066, 0.063, ["peito"])
];
const mede = (w: Peso, l: Largura) => { const g = l[w[0]] ?? 1; return w[1] ? g + ((l[w[1]] ?? 1) - g) * (w[2] ?? 0) : g; }, entre = (a: number, b: number, k: number) => a + (b - a) * k;
/** o ponto da camisa na altura y, na direção a em volta do corpo (0: o lado esquerdo dele; π/2: a frente); dentro: a que distância por baixo do pano */
function pano(a: number, y: number, l: Largura, dentro = 0): P3 {
  let i = 0; while (i < T.length - 2 && T[i + 1].c[1] < y) i++;
  const p = T[i], q = T[i + 1], k = Math.max(0, Math.min(1, (y - p.c[1]) / (q.c[1] - p.c[1]))), g = entre(mede(p.w, l), mede(q.w, l), k), e = 2 / entre(p.n ?? 2, q.n ?? 2, k), pot = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  return [(entre(p.rx, q.rx, k) - dentro) * g * pot(Math.cos(a)), y, entre(p.c[2], q.c[2], k) + (entre(p.rz, q.rz, k) - dentro) * g * pot(Math.sin(a))];
}
/** a ponta da abertura na frente (m, do chão) e a metade da largura dela em cima, nas golas em bico */
export const BICO: Record<Exclude<Corte, "redonda">, {y: number; meia: number}> = {v: {y: 1.432, meia: 0.062}, polo: {y: 1.452, meia: 0.046}};
const ALTO = 1.5055;
/** até que altura vai o pano em cada direção */
function boca(a: number, corte: Corte): number {
  const d = Math.abs(((a - Math.PI / 2 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);  // quanto falta para a frente
  if (corte === "redonda") { const k = Math.min(1, d / 1.35); return entre(1.478, ALTO, k * k * (3 - 2 * k)); }
  // os dois lados do bico, retos para quem olha de frente
  const {y, meia} = BICO[corte]; if (d > 1.4) return ALTO; let lo = y, hi = ALTO; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (pano(Math.PI / 2 - d, m, {})[0] > meia * (m - y) / (ALTO - y)) lo = m; else hi = m; } return lo;
}
const VOLTA = 28;
export function malhaCamisa(porte: Porte, corte: Corte, leve: boolean) {
  const l = LARGURA[porte], m = new Malha(leve, l), v = (y: number) => Math.max(0.01, Math.min(0.99, (TOPO - y) / (TOPO - BARRA))), h = (x: number) => Math.max(0.01, Math.min(0.99, 0.5 + x / (2 * MEIA))), n = leve ? VOLTA / 2 : VOLTA;
  // o que passaria da abertura para na borda dela
  for (const costas of [false, true]) m.rede(T.map(t => ({w: t.w, p: Array.from({length: n + 1}, (_, j): P3 => { const a = Math.PI * (j / n + (costas ? 1 : 0)); return pano(a, Math.min(t.c[1], boca(a, corte)), l); })})), "pele", ([x, y]) => [costas ? FAIXA + h(-x) * FAIXA : h(x) * FAIXA, v(y)]);
  for (const [s, o] of [[1, "ombroE"], [-1, "ombroD"]] as const) {
    const M = [an(s * 0.158, 1.459, -0.007, 0.012, 0.018, ["peito", o, 0.5]), an(s * 0.163, 1.456, -0.007, 0.027, 0.036, ["peito", o, 0.55]), an(s * 0.17, 1.446, -0.007, 0.043, 0.053, ["peito", o, 0.65]), an(s * 0.177, 1.428, -0.007, 0.055, 0.065, ["peito", o, 0.78]), an(s * 0.184, 1.4, -0.007, 0.063, 0.071, ["peito", o, 0.9]), an(s * 0.191, 1.36, -0.007, 0.065, 0.071, [o]), an(s * 0.197, 1.32, -0.007, 0.065, 0.07, [o]),
      an(s * 0.203, 1.27, -0.008, 0.067, 0.071, [o]), an(s * 0.208, 1.21, -0.009, 0.07, 0.074, [o]), an(s * 0.208, 1.205, -0.009, 0.062, 0.066, [o])];
    m.tubo(M, 22, "pele", {ini: true, uv: (_x, y, z) => [2 * FAIXA + (1 - 2 * FAIXA) * Math.max(0.04, Math.min(0.96, 0.5 + z / 0.16)), v(TOPO - (MANGA.topo - y) * MANGA.vezes)]});
  }
  return m;
}
const menos = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vezes = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], um = (a: P3): P3 => { const d = Math.hypot(...a) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };
/** a pele do peito e do pescoço e a gola, na malha do corpo */
export function poeGola(m: Malha, corte: Corte) {
  const l = m.largura, W: Peso = ["peito"], n = m.leve ? VOLTA : 2 * VOLTA, volta = Array.from({length: n + 1}, (_, j) => 2 * Math.PI * j / n), pg = l.pescoco ?? 1;
  // a pele: o peito por baixo do pano, o alto dos ombros e o pescoço
  const pescoco = (y: number, rx: number, rz: number, z: number, w: Peso) => ({w, p: volta.map((a): P3 => [rx * pg * Math.cos(a), y, z + rz * pg * Math.sin(a)])}), por = (y: number, d: number) => ({w: W, p: volta.map(a => pano(a, y, l, d))});
  m.rede([por(1.395, 0.012), por(1.43, 0.009), por(1.455, 0.009), por(1.476, 0.009), por(1.49, 0.01), pescoco(1.503, 0.0635, 0.059, -0.0125, ["peito", "pescoco", 0.4]), pescoco(1.522, 0.0545, 0.0545, -0.01, ["peito", "pescoco", 0.8]), pescoco(1.55, 0.0505, 0.0535, -0.0075, ["pescoco"]), pescoco(1.6, 0.0495, 0.055, -0.004, ["pescoco", "cabeca", 0.7]), pescoco(1.622, 0.047, 0.052, 0.002, ["cabeca"]), pescoco(1.65, 0.036, 0.038, 0.012, ["cabeca"])], "pele");
  // em cada ponto da borda: para fora do pano (f) e, pelo pano, para dentro da abertura (d)
  const naBorda = (a: number) => {
    const q = (b: number) => pano(b, boca(b, corte), l), p = q(a), bico = corte !== "redonda" && Math.abs(a - Math.PI / 2) < 1e-6, e = 0.02, ao = um(menos(q(a + e), q(a - e))), y = boca(a, corte), f = um(vezes(menos(pano(a, y + 0.004, l), pano(a, y - 0.004, l)), menos(pano(a + 0.02, y, l), pano(a - 0.02, y, l)))), d = bico ? um(menos(pano(a, y + 0.004, l), pano(a, y - 0.004, l))) : um(vezes(ao, f));
    // perto do pescoço ela fica em pé, encostada nele
    const sobe = Math.max(0, Math.min(1, (y - 1.468) / 0.03)), dd = um([d[0] * (1 - 0.45 * sobe), d[1] + 0.75 * sobe, d[2] * (1 - 0.45 * sobe)]);
    return {p, f, d: dd, largo: bico ? 1.55 : 1};
  }, borda = volta.map(naBorda);
  const linha = (dentro: number, fora: number) => ({w: W, p: borda.map(({p, f, d, largo}): P3 => [0, 1, 2].map(i => p[i] + d[i] * dentro * largo + f[i] * fora) as P3)});
  if (corte !== "polo") {
    // a tira de malha canelada, com a borda de dentro na outra cor
    const L = corte === "v" ? 0.017 : 0.0155;
    m.rede([linha(-0.0035, 0.0004), linha(-0.002, 0.003), linha(L * 0.5, 0.0042), linha(L * 0.78, 0.0036)], "gola"); m.rede([linha(L * 0.78, 0.0036), linha(L, 0.002), linha(L, -0.002), linha(L * 0.5, -0.003)], "vivo"); return;
  }
  // a gola polo: o pé em volta do pescoço e as duas abas, que dobram para fora e acabam em ponta, com um vão na frente
  m.rede([linha(-0.003, 0.0006), linha(0.004, 0.003), linha(0.017, 0.003), linha(0.021, 0.001)], "gola");
  // a dobra fica no alto do pé da gola; a barra da aba desce mais na frente, até a ponta, e fica encostada no pano
  const vao = 0.26, na = m.leve ? 18 : 40, abas = Array.from({length: na + 1}, (_, j) => Math.PI / 2 + vao + (2 * Math.PI - 2 * vao) * j / na), suave = (k: number) => k * k * (3 - 2 * k);
  const aba = (fora: number, cai: number) => ({w: W, p: abas.map((a): P3 => {
    const lado = a < 1.5 * Math.PI ? 1 : -1, longe = lado > 0 ? a - Math.PI / 2 : 2.5 * Math.PI - a, frente = 1 - suave(Math.min(1, longe / 1.5)), baixo = entre(1.477, 1.452, frente);
    // em cima, a dobra; embaixo, no pano, com a ponta para o lado
    const b = naBorda(a), topo = [0, 1, 2].map(i => b.p[i] + b.d[i] * 0.0185) as P3, pe = pano(a + lado * 0.12 * frente * frente, baixo, l), f = um([Math.cos(a), 0.6, Math.sin(a)]), k = cai;
    return [0, 1, 2].map(i => entre(topo[i], pe[i], k) + f[i] * (fora + 0.007 * Math.sin(Math.PI * Math.min(1, k)))) as P3;
  })});
  m.rede([aba(0.0012, 1), aba(0.0052, 1), aba(0.0062, 0.66), aba(0.006, 0.33), aba(0.004, 0), aba(0.0005, -0.02)], "gola");
}
