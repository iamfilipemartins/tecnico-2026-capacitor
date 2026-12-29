// Os sons da partida, criados por conta: nenhum é gravação. A torcida é feita de chiado e de muitas vozes (uma onda de garganta passada
// pelos filtros das vogais), a bola e a luva são baques curtos, a trave é um metal que ressoa, e o apito é o de bolinha. São sempre os
// mesmos, porque o acaso daqui é próprio e não gasta o do jogo. A versão web os cria ao abrir a primeira partida (apps/web/src/ui/som.js);
// o app leva os arquivos prontos (apps/mobile/scripts/sons.mjs). O que toca, quando e em que volume: trilha.ts
export const TAXA = 22050;
export const SONS = ["torcida", "gol", "uuh", "toque", "chute", "luva", "trave", "apito", "apitao"] as const;
export type NomeSom = typeof SONS[number];
type Onda = Float32Array<ArrayBuffer>;
/** um som sendo criado: devolve a vez de tempos em tempos, para a tela não engasgar */
type Fazendo = Generator<void, Onda>;

const PI2 = Math.PI * 2, vazio = (s: number): Onda => new Float32Array(Math.round(s * TAXA));
function acasoDe(semente: number) { let s = semente | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
type Acaso = ReturnType<typeof acasoDe>;
const chiado = (n: number, r: Acaso): Onda => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; };
/** soma em o o que passa pelo filtro (faixa em volta de f, mais estreita quanto maior q; ou só o que está abaixo ou acima dela) */
function filtra(x: Onda, tipo: "faixa" | "abaixo" | "acima", f: number, q: number, k = 1, o: Onda = new Float32Array(x.length)): Onda {
  const w = PI2 * f / TAXA, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  const b0 = (tipo === "faixa" ? al : tipo === "abaixo" ? (1 - c) / 2 : (1 + c) / 2) / a0, b1 = (tipo === "faixa" ? 0 : tipo === "abaixo" ? 1 - c : -(1 + c)) / a0, b2 = tipo === "faixa" ? -b0 : b0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; o[i] += y * k; }
  return o;
}
/** o eco de um estádio: as arquibancadas devolvem o som, cada vez mais fraco e mais abafado */
function* ecoa(x: Onda, quanto: number): Fazendo {
  const o = new Float32Array(x.length);
  for (const [ms, g] of [[47, 0.72], [61, 0.69], [73, 0.66], [89, 0.63]]) {
    const n = Math.round(ms * TAXA / 1000), l = new Float32Array(n); let k = 0, abafa = 0;
    for (let i = 0; i < x.length; i++) { const v = l[k]; o[i] += v * 0.25; abafa += (v - abafa) * 0.45; l[k] = x[i] + abafa * g; k = k + 1 === n ? 0 : k + 1; }
    yield;
  }
  for (let i = 0; i < x.length; i++) o[i] = x[i] * (1 - quanto * 0.4) + o[i] * quanto;
  return o;
}
/** soma n vozes: tom(t, k) é a nota de cada uma (Hz) e forca(t, k), o volume dela. Conferidas a cada 64 amostras */
function* vozes(o: Onda, n: number, r: Acaso, tom: (t: number, k: number) => number, forca: (t: number, k: number) => number): Generator<void, void> {
  for (let k = 0; k < n; k++) {
    let f = r(), a = forca(0, k), passo = 0, da = 0;
    for (let i = 0; i < o.length; i++) {
      if ((i & 63) === 0) { const t = i / TAXA; passo = tom(t, k) / TAXA; da = (forca(t + 64 / TAXA, k) - a) / 64; }
      a += da; f += passo; if (f >= 1) f -= 1;
      // a garganta abre devagar e fecha de repente
      o[i] += (f < 0.6 ? f * f * (1.8 - 2 * f) * 3.4 : (1 - f) * -0.55) * a;
    }
    if (k % 2) yield;
  }
}
// as vogais: por onde a voz ressoa (Hz), a largura e a força de cada lugar
const VOGAIS = {o: [[430, 5, 0.85], [820, 6, 0.8], [2500, 8, 0.14]], e: [[520, 5, 1], [1750, 8, 0.45], [2500, 9, 0.22]], a: [[730, 5, 1], [1180, 6, 0.65], [2550, 8, 0.16]], u: [[350, 4.5, 0.9], [780, 6, 0.7], [2300, 8, 0.05]]} as const;
function* vogal(x: Onda, v: keyof typeof VOGAIS, k: number, o: Onda): Generator<void, void> { for (const [f, q, a] of VOGAIS[v]) { filtra(x, "faixa", f, q, a * k, o); yield; } }
const suave = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
const nivel = (x: Onda) => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length) || 1; };
/** deixa o som no volume alto, sem passar de 0,89: os picos são arredondados (aperta: quanto) */
function acaba(x: Onda, aperta = 0): Onda {
  x = filtra(x, "acima", 45, 0.7); let m = 0;  // (sem os graves que ninguém ouve)
  if (aperta) { const g = aperta / nivel(x); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g); }
  for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= 0.89 / (m || 1); return x;
}
/** um baque: a nota cai de f0 para f1 enquanto ele some (cai: em quantos segundos) */
function baque(o: Onda, f0: number, f1: number, cai: number, k: number) { let f = 0; for (let i = 0; i < o.length; i++) { const t = i / TAXA; f += (f1 + (f0 - f1) * Math.exp(-t / (cai * 0.45))) / TAXA; o[i] += Math.sin(PI2 * f) * Math.exp(-t / cai) * k * Math.min(1, t / 0.0012); } }
/** um estalo: chiado em volta de f, que some em cai segundos */
function estalo(o: Onda, r: Acaso, f: number, q: number, cai: number, k: number) { const n = chiado(o.length, r); for (let i = 0; i < n.length; i++) n[i] *= Math.exp(-i / TAXA / cai); filtra(n, "faixa", f, q, k, o); }
/** o fim de todo som é silêncio (s segundos) */
const some = (o: Onda, s: number): Onda => { const n = Math.round(s * TAXA); for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; };

/** quanto dura a torcida ao fundo (s): o fim dela emenda no começo */
export const VOLTA = 9;
/** quanto dura cada som (ms) */
export const DURA: Readonly<Record<NomeSom, number>> = {torcida: VOLTA * 1000, gol: 5200, uuh: 2400, toque: 130, chute: 260, luva: 240, trave: 1100, apito: 870, apitao: 1600};
const FAZ: Record<NomeSom, () => Fazendo> = {
  // a arquibancada conversando e cantando ao longe, sem fim
  *torcida() {
    const r = acasoDe(11), emenda = 0.8, o = vazio(VOLTA + emenda), n = o.length, x = filtra(filtra(chiado(n, r), "abaixo", 1900, 0.7), "abaixo", 2600, 0.6); yield;  // (de longe, os agudos se perdem no ar)
    // cada faixa do chiado sobe e desce no seu tempo, como as ondas de uma arquibancada
    for (const [f, q, k] of [[340, 0.8, 0.7], [620, 0.9, 1], [1050, 1, 0.8], [1700, 1.1, 0.45]] as const) {
      const b = filtra(x, "faixa", f, q), fs = [r(), r(), r()], v = [0.13 + r() * 0.12, 0.4 + r() * 0.3, 1.1 + r() * 0.9];
      for (let i = 0; i < n; i++) { const t = i / TAXA; o[i] += b[i] * k * (1 + 0.22 * Math.sin(PI2 * (v[0] * t + fs[0])) + 0.14 * Math.sin(PI2 * (v[1] * t + fs[1])) + 0.08 * Math.sin(PI2 * (v[2] * t + fs[2]))); }
      yield;
    }
    const base = nivel(o);
    // as vozes, em três coros: cada uma fala em sílabas, com pausas
    for (const v of ["o", "a", "e"] as const) {
      const c = vazio(VOLTA + emenda), notas = Array.from({length: 10}, () => 105 + r() * r() * 230), ritmo = notas.map(() => [1.6 + r() * 2.4, r(), 0.12 + r() * 0.2, r()]);
      yield* vozes(c, notas.length, r, (t, k) => notas[k] * (1 + 0.06 * Math.sin(PI2 * (ritmo[k][2] * 2.3 * t + ritmo[k][1]))), (t, k) => { const [s, f, l, g] = ritmo[k]; return suave(0.5 + 0.9 * Math.sin(PI2 * (s * t + f))) * suave(0.45 + 0.9 * Math.sin(PI2 * (l * t + g))); });
      const d = vazio(VOLTA + emenda); yield* vogal(c, v, 1, d); const k = base * 0.5 / nivel(d); for (let i = 0; i < n; i++) o[i] += d[i] * k;
    }
    const e = yield* ecoa(o, 0.5), fim = Math.round(VOLTA * TAXA), m = e.length - fim, l = vazio(VOLTA);
    // o fim se mistura com o começo: a volta não tem emenda
    for (let i = 0; i < fim; i++) { const k = i < m ? i / m : 1; l[i] = e[i] * Math.sin(k * Math.PI / 2) + (i < m ? e[fim + i] * Math.cos(k * Math.PI / 2) : 0); }
    return acaba(l, 0.2);
  },
  // a explosão do gol
  *gol() {
    const r = acasoDe(23), T = 5.2, o = vazio(T), n = o.length, x = chiado(n, r), chi = filtra(x, "abaixo", 3400, 0.7), corpo = (t: number) => (0.62 * suave(t / 0.09) + 0.38 * suave((t - 0.12) / 0.5)) * (t < 2 ? 1 : Math.exp(-(t - 2) / 1.35)); yield;
    for (const [f, q, k] of [[560, 0.7, 0.7], [1050, 0.8, 1], [1800, 0.9, 0.7]] as const) { filtra(chi, "faixa", f, q, k, o); yield; }
    const base = nivel(o);
    for (const [v, forca] of [["o", 0.8], ["e", 0.7], ["a", 0.9]] as const) {
      const c = vazio(T), notas = Array.from({length: 14}, () => 165 + r() * 270), jeito = notas.map(() => [r() * 0.16, 4.5 + r() * 2, r(), 0.7 + r() * 0.6]);
      yield* vozes(c, notas.length, r, (t, k) => { const [d, w, f, s] = jeito[k], u = Math.max(0, t - d); return notas[k] * (0.82 + 0.26 * suave(u / 0.45) - 0.2 * suave((u - 0.9) / (2.6 * s))) * (1 + 0.014 * Math.sin(PI2 * (w * t + f))); }, (t, k) => suave((t - jeito[k][0]) / 0.12) * (1 - 0.6 * suave((t - 1.4 * jeito[k][3]) / 2)));
      const d = vazio(T); yield* vogal(c, v, 1, d); const k = base * forca / nivel(d); for (let i = 0; i < n; i++) o[i] += d[i] * k;
    }
    for (let i = 0; i < n; i++) o[i] *= corpo(i / TAXA);
    return some(acaba(yield* ecoa(o, 0.5), 0.24), 0.5);
  },
  // quase: o "uuh" que sobe e murcha
  *uuh() {
    const r = acasoDe(37), T = 2.4, o = vazio(T), n = o.length, corpo = (t: number) => suave(t / 0.2) * (t < 0.55 ? 1 : Math.exp(-(t - 0.55) / 0.46));
    const x = filtra(chiado(n, r), "abaixo", 2200, 0.7); for (const [f, q, k] of [[400, 0.9, 0.8], [820, 1, 0.8], [1400, 1, 0.25]] as const) { filtra(x, "faixa", f, q, k, o); yield; }
    const base = nivel(o);
    for (const [v, forca] of [["u", 1.5], ["o", 0.7]] as const) {
      const c = vazio(T), notas = Array.from({length: 14}, () => 125 + r() * 190), atraso = notas.map(() => r() * 0.18);
      yield* vozes(c, notas.length, r, (t, k) => notas[k] * (1.06 + 0.1 * suave((t - atraso[k]) / 0.25) - 0.42 * suave((t - atraso[k] - 0.3) / 1.25)), (t, k) => suave((t - atraso[k]) / 0.16));
      const d = vazio(T); yield* vogal(c, v, 1, d); const k = base * forca / nivel(d); for (let i = 0; i < n; i++) o[i] += d[i] * k;
    }
    for (let i = 0; i < n; i++) o[i] *= corpo(i / TAXA);
    return some(acaba(yield* ecoa(o, 0.45), 0.24), 0.4);
  },
  *toque() { const r = acasoDe(41), o = vazio(0.13); baque(o, 430, 210, 0.02, 0.8); estalo(o, r, 1250, 0.8, 0.007, 2.4); return some(acaba(o), 0.03); },
  *chute() { const r = acasoDe(43), o = vazio(0.26); baque(o, 330, 105, 0.045, 0.8); estalo(o, r, 1500, 0.7, 0.01, 2.6); estalo(o, r, 620, 0.9, 0.032, 2); return some(acaba(o, 0.3), 0.06); },
  *luva() { const r = acasoDe(47), o = vazio(0.24); baque(o, 260, 150, 0.03, 0.45); estalo(o, r, 850, 0.8, 0.024, 2.6); estalo(o, r, 2300, 0.9, 0.008, 1.3); return some(acaba(o), 0.06); },
  *trave() {
    const r = acasoDe(53), o = vazio(1.1); baque(o, 190, 110, 0.03, 0.8); estalo(o, r, 2400, 0.8, 0.005, 1.2);
    // o tubo oco: as notas dele não são múltiplas umas das outras
    for (const [f, cai, k] of [[312, 0.24, 0.5], [861, 0.3, 0.55], [1688, 0.2, 0.34], [2790, 0.12, 0.2], [4170, 0.06, 0.1]]) for (let i = 0; i < o.length; i++) { const t = i / TAXA; o[i] += Math.sin(PI2 * f * t) * Math.exp(-t / cai) * k * Math.min(1, t / 0.002); }
    return some(acaba(o), 0.15);
  },
  *apito() { return yield* apito(0.42, 59); },
  *apitao() { return yield* apito(1.15, 61); }
};
// o apito de bolinha: ela gira dentro dele e corta o sopro
function* apito(T: number, semente: number): Fazendo {
  const r = acasoDe(semente), o = vazio(T + 0.45), ar = filtra(chiado(o.length, r), "faixa", 3000, 1.6); let f = 0, g = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / TAXA, sopro = suave(t / 0.022) * (1 - suave((t - T + 0.07) / 0.07)); if (t > T) break;
    g += (31 + 5 * suave(t / 0.12)) / TAXA; const bola = Math.sin(PI2 * g); f += (2790 + 95 * bola + 60 * suave(t / 0.05) - 130 * suave((t - T + 0.09) / 0.09)) / TAXA;
    o[i] = sopro * ((0.7 + 0.3 * bola) * (Math.sin(PI2 * f) + 0.16 * Math.sin(PI2 * 2 * f + 0.6)) + ar[i] * 0.5);
  }
  yield; return some(acaba(yield* ecoa(o, 0.34)), 0.2);
}

/** começa a criar um som: chame next() até acabar; o valor do fim é o som (uma amostra por posição, de -1 a 1) */
export const criarSom = (nome: NomeSom): Fazendo => FAZ[nome]();
/** o som pronto, de uma vez */
export function somDe(nome: NomeSom): Onda { const g = criarSom(nome); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** o som num arquivo .wav, de 16 bits */
export function emWav(x: Float32Array): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(44 + x.length * 2), v = new DataView(b.buffer), txt = (p: number, s: string) => { for (let i = 0; i < s.length; i++) b[p + i] = s.charCodeAt(i); };
  txt(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); txt(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, TAXA, true); v.setUint32(28, TAXA * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  txt(36, "data"); v.setUint32(40, x.length * 2, true); for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true); return b;
}
