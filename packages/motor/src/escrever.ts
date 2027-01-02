// O lance escrito na hora. O motor já decidiu quem marca, quem dá o passe e no que deu; aqui, a jogada é escrita de onde cada um está no
// campinho agora: a bola, quem está com ela, o autor, a defesa e o goleiro. O campinho joga normalmente e, a cada toque de quem pode
// começar, pergunta se alguma jogada cabe; das que combinam com o lance (as mesmas de replay.ts, cada uma com a frase dela no
// narrador), fica a que sai mais natural dali. Só o último passe e a finalização são escritos: ninguém corre até uma marca.
//
// As contas são nas medidas da cena (x de 0 a 100 na largura, y a partir da linha do gol), em segundos de jogo (RITMO).
import {CAMPINHO} from "./campo.ts";
import {comoDaChance, comoDoGol, semente, viuJogada, type Como, type GrupoGol} from "./narrador.ts";
import {
  CAMPO, CAUDA, CAUDA_CHANCE, CORRE, Cena, EFEITO, JOGADAS, JOGADAS_CHANCE, METRO, PE, RITMO, VEL, acao, acompanha, chute, comemora, coresDaCena, curvaDoPe, dist, dribles, entre, fecha, forte, lamenta, lerp, met,
  peloAlto, rasteira, rolando, seg, sorteioDe, type Ctx, type Roteiro, type TipoChance
} from "./replay.ts";
import type {Id, Jogo, Lado, Partida, Setor} from "./tipos.ts";

/** quem está no campinho: onde, e a velocidade dele (medidas do campinho, por segundo) */
export interface Pessoa {id: Id; l: Lado; s: Setor; x: number; z: number; vx: number; vz: number}
/** o campinho na hora em que a jogada começa. bola: no pé de quem começa; toques: quantos do time já a tocaram nesta posse; roubou: quem acabou de tomá-la */
export interface Vivo {bola: readonly [number, number]; dono: Id; gente: readonly Pessoa[]; toques: number; roubou: Id | null}
/** a jogada que cabe agora. nota: o quanto ela fica forçada (até uns 0,6, natural; acima de 2, só sem outra) */
export interface Escrita {rot: Roteiro; nota: number}
/** quem escreve o lance. autor: quem finaliza; passe: quem dá a assistência (null: qualquer companheiro, ou ninguém) */
export interface Escritor {
  readonly l: Lado; readonly autor: Id; readonly passe: Id | null;
  /** a jogada sorteada sai da ponta: o time procura esse lado */
  readonly aberta: boolean;
  /** a jogada sorteada sai do pé de quem marca: o time procura esse jogador */
  readonly sozinho: boolean;
  /** ele pode começar a jogada, com a bola no pé? */
  comeca(id: Id): boolean;
  /** procura a jogada, aos poucos: cada passo é uma conta curta. null: nenhuma cabe */
  escreve(v: Vivo): Generator<void, Escrita | null>;
}

// ---------- o campinho, nas medidas da cena ----------
/** um jogador: onde está e a velocidade (unidades por segundo de jogo) */
interface Um {k: string; id: Id; s: Setor; x: number; y: number; vx: number; vy: number}
interface Mundo {a: Um; q: Um; b: Um | null; g: Um | null; meus: Um[]; deles: Um[]; todos: Um[]; bx: number; by: number; toques: number; roubou: Id | null}
const KX = 100 / CAMPINHO.alt, KY = CAMPO.fundo / 50, L0 = CAMPINHO.larg;
/** até onde vale a cena: a metade do ataque */
const FUNDO = 76.4;
function mundo(v: Vivo, l: Lado, a: Id, b: Id | null): Mundo | null {
  const casa = l === "h", um = (p: Pessoa): Um => ({k: "", id: p.id, s: p.s, x: casa ? p.z * KX : 100 - p.z * KX, y: (casa ? L0 - p.x : p.x) * KY, vx: (casa ? p.vz : -p.vz) * KX * RITMO, vy: (casa ? -p.vx : p.vx) * KY * RITMO});
  const gente = v.gente.map(p => ({p, u: um(p)})), de = (id: Id | null) => id == null ? null : gente.find(g => g.p.id === id && g.p.l === l)?.u ?? null, A = de(a), q = de(v.dono), B = de(b);
  if (!A || !q || (b != null && !B)) return null; const [px, pz] = v.bola, bx = casa ? pz * KX : 100 - pz * KX, by = (casa ? L0 - px : px) * KY; if (by > FUNDO - PE || by < 1) return null;
  const todos = gente.filter(g => g.p.l !== l).map(g => g.u), g = todos.find(u => u.s === "G") ?? null;
  // na cena entram os que estão perto da jogada; os outros seguem o jogo
  const perto = (u: Um) => Math.min(dist(u.x, u.y, bx, by), dist(u.x, u.y, A.x, A.y), dist(u.x, u.y, 50, 9));
  const deles = todos.filter(u => u !== g && u.y < FUNDO).sort((p, r) => perto(p) - perto(r)).slice(0, 7), meus = gente.filter(g => g.p.l === l).map(g => g.u).filter(u => u !== A && u !== q && u !== B && u.s !== "G" && u.y < FUNDO).sort((p, r) => perto(p) - perto(r)).slice(0, 3);
  A.k = "a"; if (B) B.k = "b"; if (q !== A && q !== B) q.k = "c1"; if (g) g.k = "g"; meus.forEach((u, j) => { u.k = `c${j + 2}`; }); deles.forEach((u, j) => { u.k = `d${j + 1}`; });
  return {a: A, q, b: B, g, meus, deles, todos, bx, by, toques: v.toques, roubou: v.roubou};
}
/** a arrancada de uma pessoa (6,2 m/s²) e a corrida do goleiro */
const ARRANCA = 6.2 * RITMO * RITMO / METRO, CORRIDA = CORRE * 0.95, GOLEIRO = 6.2 * RITMO / METRO;
/** quanto p demora para estar a raio de (x, y) */
function tempo(p: Pick<Um, "x" | "y" | "vx" | "vy">, x: number, y: number, raio = 0, vm = CORRIDA): number {
  const dx = x - p.x, dy = y - p.y, n = Math.hypot(dx, dy), d = n - raio; if (d < 0.2) return 0;
  const v0 = (p.vx * dx + p.vy * dy) / n, lado = Math.abs(p.vx * dy - p.vy * dx) / n, v = Math.min(vm, Math.max(0, v0)), D = d + (v0 < 0 ? v0 * v0 / (2 * ARRANCA) : 0), sobe = (vm * vm - v * v) / (2 * ARRANCA);
  return (v0 < 0 ? -v0 / ARRANCA : 0) + lado / ARRANCA * 0.6 + (D < sobe ? (Math.sqrt(v * v + 2 * ARRANCA * D) - v) / ARRANCA : (vm - v) / ARRANCA + (D - sobe) / vm);
}
/** onde p estará em t segundos, no embalo em que vem */
const solto = (p: Um, t: number): [number, number] => { const k = 0.45 * (1 - Math.exp(-t / 0.45)); return [p.x + p.vx * k, p.y + p.vy * k]; };
/** a linha do impedimento no instante t: a bola ou o penúltimo defensor */
function linhaEm(m: Mundo, t: number, by: number): number {
  let u = 99, w = 99; for (const d of m.todos) { const y = solto(d, t)[1]; if (y < u) { w = u; u = y; } else if (y < w) w = y; } return Math.min(w, by);
}

// ---------- os passes que dá para dar ----------
/** um passe possível: quando sai (tc) e de onde (px, py), aonde chega (x, y) e quando; ar: pelo alto; linha: a do impedimento na hora dele; via:
 *  onde quem recebe espera, para não sair antes; folga: quanto depois dele chega o primeiro marcador (s), e quem é */
interface Passe {tc: number; px: number; py: number; x: number; y: number; t1: number; d: number; ar: boolean; linha: number; via: [number, number] | null; folga: number; marca: Um | null; nota: number}
/** quem leva a bola: de onde a solta, no instante tc */
function carrega(p: Um, bx: number, by: number, tc: number): [number, number] {
  const aberto = Math.abs(bx - 50) > 24, ux = aberto ? (50 - bx) * 0.004 : 50 - bx, uy = aberto ? -1 : -by, n = Math.hypot(ux, uy) || 1, v = 13.5, k = tc / (tc + 0.3);
  return [entre(bx + lerp(p.vx, ux / n * v, k) * tc, 3, 97), Math.max(3, by + lerp(p.vy, uy / n * v, k) * tc)];
}
const naReta = (px: number, py: number, x0: number, y0: number, x1: number, y1: number): [longe: number, s: number] => { const dx = x1 - x0, dy = y1 - y0, s = ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1); return [dist(px, py, x0 + dx * entre(s, 0, 1), y0 + dy * entre(s, 0, 1)), s]; };
/** quem tapa o chute de (x, y), no instante t: o quanto isso pesa */
function tampa(m: Mundo, x: number, y: number, t: number): number { let n = 0; for (const d of m.deles) { const [px, py] = solto(d, t), [e, s] = naReta(px, py, x, y, 50, 0); if (s > 0.1 && s < 0.97 && e < 1.9) n += (1.9 - e) * 0.16; } return n; }
/** o passe de (px, py), no instante tc, para r, em (x, y). null: não dá */
function passeAte(m: Mundo, r: Um, px: number, py: number, tc: number, x: number, y: number, ar: boolean, sobe: number, firme: number, pe: number): Passe | null {
  const d = dist(px, py, x, y); let t1 = tc + (ar ? peloAlto(d, sobe) : Math.max(0.2, rasteira(d, firme))); const sy = y + pe, precisa = tempo(r, x, sy); if (precisa > t1 + (ar ? 0.03 : (t1 - tc) * 0.3)) return null;
  let nota = tc * 0.22; if (precisa > t1) { nota += (precisa - t1) * 2; t1 = precisa; }
  // impedimento: quem recebe espera a hora do passe do lado de cá da linha
  const linha = linhaEm(m, tc, py); let via: [number, number] | null = null; const k = tc / t1;
  if (lerp(r.y, sy, k) < linha + 0.4) { const vy = linha + 0.9, vx = lerp(r.x, x, 0.4); if (sy < linha || r.y < linha + 0.4) { if (tempo(r, vx, vy) > tc + 0.03 || (sy < linha ? dist(vx, vy, x, sy) / (CORRIDA * 0.9) + 0.05 : 0) > t1 - tc) return null; via = [vx, vy]; } }
  // ninguém chega antes no caminho da bola, nem nela
  let folga = 9, marca: Um | null = null;
  for (const o of m.deles) {
    if (!ar) for (const u of [0.22, 0.45, 0.68, 0.9]) { const s = rolando(u), e = tempo(o, lerp(px, x, s), lerp(py, y, s), 1.2) + 0.07 - (tc + (t1 - tc) * u); if (e < -0.1) return null; if (e < 0.08) nota += (0.08 - e) * 3; }
    const e = tempo(o, x, y, 1.1) - t1; if (e < folga) { folga = e; marca = o; }
  }
  if (m.g && y < 30) for (const u of ar ? [1] : [0.7, 1]) { const s = ar ? 1 : rolando(u), e = tempo(m.g, lerp(px, x, s), lerp(py, y, s), 1.2, GOLEIRO) + 0.1 - (tc + (t1 - tc) * u); if (e < 0.02) return null; if (e < 0.15) nota += (0.15 - e) * 3; }
  return {tc, px, py, x, y, t1, d, ar, linha, via, folga, marca, nota};
}
const TCS = [0.14, 0.34, 0.6, 0.9] as const;
/** todos os passes de p para r, com a bola em (bx, by): pelo chão e pelo alto */
function* passes(m: Mundo, p: Um, r: Um, bx: number, by: number): Generator<void, Passe[]> {
  const l: Passe[] = [];
  for (const tc of TCS) {
    const [px, py] = carrega(p, bx, by, tc); let preso = 0; for (const o of m.deles) { const e = tempo(o, px, py, 1.6) - tc; if (e < 0) preso = Math.max(preso, Math.min(0.5, -e * 1.6)); }
    for (let y = 4; y <= 37; y += 3) for (let x = 10; x <= 90; x += 5) {
      const d = dist(px, py, x, y); if (d < 6 || d > 74 || y > py + 16) continue;
      if (d < 50) { const q = passeAte(m, r, px, py, tc, x, y, false, 0, 1, PE); if (q) { q.nota += preso; l.push(q); } }
      if (d > 28) { const q = passeAte(m, r, px, py, tc, x, y, true, 0.5, 1, 0.6); if (q) { q.nota += preso; l.push(q); } }
    }
    yield;
  }
  return l;
}
/** os cruzamentos: para a cabeça (ar) ou rasteiros, na pequena área e em volta */
function* cruzamentos(m: Mundo, p: Um, r: Um, bx: number, by: number): Generator<void, Passe[]> {
  const l: Passe[] = []; if (Math.abs(bx - 50) < 9) return l;
  for (const tc of TCS) {
    const [px, py] = carrega(p, bx, by, tc); if (Math.abs(px - 50) < 9 || py > 58) continue; let preso = 0; for (const o of m.deles) { const e = tempo(o, px, py, 1.6) - tc; if (e < 0) preso = Math.max(preso, Math.min(0.5, -e * 1.6)); }
    for (let y = 7; y <= 17; y += 1.6) for (let x = 36; x <= 64; x += 2.4) { if (dist(px, py, x, y) < 15) continue; for (const ar of [true, false]) { const q = passeAte(m, r, px, py, tc, x, ar ? y : y - PE, ar, 0.45, 1.25, ar ? 0 : PE); if (q) { q.nota += preso; l.push(q); } } }
    yield;
  }
  return l;
}

// ---------- que passe serve a cada jogada ----------
/** onde quem marca recebe (os pés dele), para cada lugar que a frase diz */
const ZONA: Record<string, (dx: number, y: number, p: Passe) => boolean> = {ea: (dx, y) => dx < 22 && y > 24 && y < 34.5, ml: (dx, y) => dx < 13 && y > 26 && y < 34.5, area: (dx, y) => dx < 25 && y > 12.5 && y < 25.5, lat: (dx, y) => dx > 9 && dx < 30 && y > 10 && y < 25, pa: (dx, y) => dx < 13 && y > 6.5 && y < 13.8,
  ponta: (dx, y) => dx > 25 && dx < 45 && y > 13 && y < 41, costas: (dx, y, p) => dx < 29 && y > 12 && y < 40 && y < p.linha - 0.5};
const entreA = (v: number, a: number, b: number) => v >= a && v <= b;
/** o passe p serve à etapa "pas:tipo:onde"? */
function serve(m: Mundo, tipo: string, onde: string, p: Passe): boolean {
  const y = p.y + (p.ar ? 0.6 : PE), sobe = p.py - p.y; if (!ZONA[onde]?.(Math.abs(p.x - 50), y, p)) return false;
  switch (tipo) {
    case "curto": return !p.ar && p.d < 27;
    case "rola": return !p.ar && p.d < 27 && m.a.y > y - 3;
    case "lado": return !p.ar && p.d < 22 && Math.abs(sobe) < 7;
    case "enfia": return !p.ar && sobe > 8 && y < p.linha - 0.5;
    case "lanca": return p.ar && p.d > 29 && p.d < 62;
    case "lanca40": return p.ar && p.d > 50;
    case "vira": return p.ar && Math.abs(p.x - p.px) > 38;
    case "abre": return Math.abs(p.px - 50) < 25 && p.d > 14 && p.d < 52;
    case "contra": return !p.ar && m.by > 36 && m.deles.filter(d => d.y < m.by).length < 5;
    case "invade": return !p.ar && p.py < 21 && Math.abs(p.px - 50) < 29 && p.d < 27;
    case "troca": return !p.ar && m.toques > 2 && p.d < 27;
    case "rouba": return !p.ar && m.roubou === m.q.id && p.d < 36;
    case "divide": return m.roubou === m.q.id && p.d > 20;
  }
  return false;
}
/** o cruzamento p serve à etapa "cruz:de:altura:alvo:variação"? */
function serveCruz(de: string, alt: string, alvo: string, v: string, p: Passe): boolean {
  const aberto = Math.abs(p.px - 50), s = Math.sign(p.px - 50) || 1, x = (p.x - 50) * s, y = p.y + (p.ar ? 0 : PE); if (p.ar !== (alt === "A") || (v === "sozinho" && p.folga < 0.08) || (v !== "" && v !== "sozinho" && v !== "livra")) return false;
  if (!(de === "ponta" ? aberto > 24 && entreA(p.py, 6, 45) : de === "fundo" ? aberto > 18 && p.py < 18 : de === "inter" ? aberto < 37 && p.py > 25 : false)) return false;
  return alvo === "1" ? entreA(x, 1.5, 11) && y < 13.5 : alvo === "2" ? entreA(x, -14, -3.5) && y < 14 : alvo === "m" ? Math.abs(x) < 7 && entreA(y, 10, 17.5) : Math.abs(x) < 9 && y < 13;
}
/** de onde uma jogada individual começa, com a bola em (x, y) */
const PARTE: Record<string, (dx: number, y: number) => boolean> = {meio: (_, y) => y > 46 && y < 73, int: (dx, y) => dx < 32 && y > 33 && y < 56, ea: (dx, y) => dx < 23 && y > 20 && y < 34, bico: (dx, y) => dx > 16 && dx < 33 && y > 14 && y < 31, ponta: (dx, y) => dx > 26 && y > 13 && y < 46, area: (dx, y) => dx < 27 && y > 11 && y < 24, longe: (dx, y) => dx < 27 && y > 27 && y < 46,
  fundo: (dx, y) => dx > 24 && y < 24};

// ---------- a cena, com quem está em campo ----------
interface Vida {m: Mundo; custo: number; vel: Map<string, [number, number]>}
/** k vai de onde está, na velocidade em que vem, até (x, y) no instante t1. Devolve o que faltou para chegar. solta: sem obrigação de chegar */
function anda(C: Cena, V: Vida, k: string, t1: number, x: number, y: number, para = false, solta = false, vm = CORRE * 0.97): number {
  const q = C.q(k), u = q[q.length - 1], T = t1 - u[0]; x = entre(x, 1, 99); y = entre(y, k === "g" ? 0.6 : 1.5, 76.5); if (T < 0.02) return solta ? 0 : dist(u[1], u[2], x, y);
  let [, px, py] = u, [vx, vy] = V.vel.get(k) ?? [0, 0]; const n = Math.max(2, Math.ceil(T / 0.07)), h = T / n, l: [number, number, number][] = [];
  for (let j = 0; j < n; j++) {
    const r = T - j * h, dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1, quer = Math.min(vm, d / r * (para ? 1.6 : 1.04)), ex = dx / d * quer - vx, ey = dy / d * quer - vy, s = Math.min(1, ARRANCA * 1.05 * h / (Math.hypot(ex, ey) || 1));
    vx += ex * s; vy += ey * s; px += vx * h; py += vy * h; l.push([u[0] + (j + 1) * h, px, py]);
  }
  const fx = x - px, fy = y - py, falta = Math.hypot(fx, fy), certo = solta && falta > 1.2 ? 0 : 1; l.forEach(([t, a, b], j) => { const s = certo * ((j + 1) / n) ** 1.5; q.push([t, entre(a + fx * s, 1, 99), entre(b + fy * s, 0.6, 76.5)]); }); V.vel.set(k, [vx, vy]); return solta ? 0 : falta;
}
/** o quanto o goleiro fica à frente da linha, com a bola a d unidades do gol */
function adiantado(d: number): number { const m = d * METRO; return (m < 13 ? 1.7 + m * 0.03 : m < 30 ? 2.1 + (m - 13) * 0.1 : m < 45 ? 3.8 + (m - 30) * 0.25 : 7.5 + Math.min(5, (m - 45) * 0.25)) / METRO; }
function cena(m: Mundo, sd: number, jogada: string, fim: TipoChance | undefined): {c: Ctx; V: Vida} {
  const C = new Cena(), V: Vida = {m, custo: 0, vel: new Map()}, c: Ctx = {C, r: sorteioDe(sd), q: m.b ? "b" : "c1", t: 0, x: 50, y: 30, livres: m.deles.map(d => d.k), gk: "", ar: 0, costas: false, fim};
  for (const u of new Set([m.a, m.q, ...(m.b ? [m.b] : []), ...(m.g ? [m.g] : []), ...m.meus, ...m.deles])) {
    const bola = u === m.q; C.novo(u.k, bola ? m.bx : u.x, bola ? m.by + PE : u.y); C.atores.get(u.k)!.id = u.id; V.vel.set(u.k, [u.vx, u.vy]); if (u.k[0] === "d" || u.k[0] === "c") { const [, x, y] = C.q(u.k)[0]; if (!bola) C.q(u.k).push([0.05, entre(x + u.vx * 0.05, 1, 99), entre(y + u.vy * 0.05, 1.5, 76.5)]); }
  }
  C.bolaEm(0, m.bx, m.by);
  c.vivo = {
    pesa(n) { V.custo += n; },
    zagueiro(c, x, y, t) {
      // o que já está mais perto de lá; se não chega, a jogada fica forçada
      let k: string | null = null, n = 99; for (const d of c.livres) { const q = C.q(d), u = q[q.length - 1], [vx, vy] = V.vel.get(d)!, e = tempo({x: u[1], y: u[2], vx, vy}, x, y) - (t - u[0]) + Math.abs(u[1] - x) * 0.002; if (e < n) { n = e; k = d; } }
      if (!k) { V.custo += 9; k = m.deles[0]?.k ?? null; if (!k) { C.novo("d9", x, y); return "d9"; } } c.livres = c.livres.filter(d => d !== k);
      V.custo += Math.max(0, n) * 4; V.custo += anda(C, V, k, t, x, y) * 0.3; return k;
    },
    abre(c, t0, x0, y0, x1, y1) {
      for (const d of m.deles) {
        const [px, py] = C.em(d.k, t0), [e, s] = naReta(px, py, x0, y0, x1, y1), L = 2.1; if (s < 0.06 || s > 0.99 || e > L) continue;
        // um passo para o lado em que já está: a bola passa rente a ele
        const qx = lerp(x0, x1, s), qy = lerp(y0, y1, s), nx = e > 0.2 ? (px - qx) / e : px < 50 ? -1 : 1, ny = e > 0.2 ? (py - qy) / e : 0; V.custo += (L - e) * 0.28; const q = C.q(d.k); if (q[q.length - 1][0] < t0 - 0.04) V.custo += anda(C, V, d.k, t0, qx + nx * (L + 0.3), qy + ny * (L + 0.3)) * 0.12;
      }
    },
    guarda(c, t) {
      if (!m.g) return; const q = C.q("g"), B = C.bola, cara = /:sai$|driG/.test(jogada);
      for (let t0 = q[q.length - 1][0]; t0 < t - 0.02;) {
        // onde a bola vai estar daqui a pouco: ele se põe entre ela e o meio do gol; de cara com quem chuta, sai mais
        const t1 = Math.min(t, t0 + 0.14), tb = Math.min(B[B.length - 1][0], t1 + 0.1); let j = 0; while (j < B.length - 2 && B[j + 1][0] < tb) j++; const p = B[j], n = B[j + 1] ?? p, s = entre((tb - p[0]) / (n[0] - p[0] || 1), 0, 1), bx = lerp(p[1], n[1], s), by = Math.max(2, lerp(p[2], n[2], s)), d = dist(bx, by, 50, 0) || 1;
        const sai = cara && t - t1 < 0.9 ? Math.min(d * 0.4, 9) : Math.min(adiantado(d) * (0.45 + 0.55 * by / d), d * 0.4), [, gx, gy] = q[q.length - 1], tx = 50 + (bx - 50) / d * sai, ty = Math.max(1.2, by / d * sai), e = dist(gx, gy, tx, ty) || 1, pode = Math.min(1, (cara ? 15.5 : 11.5) * (t1 - t0) / e); anda(C, V, "g", t1, lerp(gx, tx, pode), lerp(gy, ty, pode), false, true); t0 = t1;
      }
    }
  };
  return {c, V};
}
/** quem leva a bola a solta em (px, py), no instante tc */
function leva(c: Ctx, V: Vida, k: string, tc: number, px: number, py: number) { anda(c.C, V, k, tc, px, py + PE); c.C.conduz(k, 0, tc); }
/** quem recebe corre até (x, y), sem passar da linha antes da hora, e o marcador vai junto */
function chega(c: Ctx, V: Vida, k: string, p: Passe, x: number, y: number, marca = true) {
  if (p.via) V.custo += anda(c.C, V, k, p.tc, ...p.via) * 0.4; V.custo += anda(c.C, V, k, p.t1, x, y) * 0.6;
  if (marca && p.marca && c.livres.includes(p.marca.k)) { const n = dist(x, y, 50, 0) || 1; c.livres = c.livres.filter(d => d !== p.marca!.k); anda(c.C, V, p.marca.k, p.t1 + 0.14, x + (50 - x) / n * 2.6 + (p.marca.x < x ? -1.1 : 1.1), y - y / n * 2.6, false, true); }
}

// ---------- as jogadas ----------
/** a jogada da tabela e a frase dela */
interface Opcao {jogada: string; como: Como; /** a da frase sorteada pelo narrador, ou do mesmo jeito que ela */ perto: number}
const melhor = (l: readonly Passe[], vale: (p: Passe) => boolean, mais: (p: Passe) => number): Passe | null => { let m: Passe | null = null, n = 1e9; for (const p of l) if (vale(p)) { const k = p.nota + mais(p); if (k < n) { n = k; m = p; } } return m; };
/** o passe de dois tempos: a bola vai a b, e volta (tabela, pivô) */
interface Ideia {op: Opcao; etapas: string[]; nota: number; monta(c: Ctx, V: Vida): void}
/** quanto pesa o lugar de onde sai o chute */
const angulo = (x: number, y: number) => { const a = Math.atan2(55.38 - x, y) - Math.atan2(44.62 - x, y); return Math.max(0, 0.3 - Math.abs(a)) * 2.5; };
/** as jogadas que cabem com a bola no pé de m.q, da mais natural à mais forçada */
function* ideias(m: Mundo, ops: readonly Opcao[]): Generator<void, Ideia[]> {
  const l: Ideia[] = [], {a, q, bx, by} = m, dele = q === a, dx0 = Math.abs(bx - 50), P = dele ? [] : yield* passes(m, q, a, bx, by), X = dele ? [] : yield* cruzamentos(m, q, a, bx, by);
  // com a bola no pé de quem marca: a tabela com b
  let T: [Passe, Passe][] | null = null; const tabelas = function* (r: Um): Generator<void, [Passe, Passe][]> {
    const l: [Passe, Passe][] = [], ida = (yield* passes(m, a, r, bx, by)).filter(p => !p.ar && p.d < 30 && p.tc < 0.5).sort((p, q) => p.nota - q.nota).slice(0, 5);
    for (const p of ida) { const d1 = {...a, x: p.px, y: p.py + PE}, t0 = p.t1 + 0.05; for (let y = 7; y <= 31; y += 3) for (let x = 30; x <= 70; x += 5) { const d = dist(p.x, p.y, x, y); if (d < 6 || d > 27) continue; const v = passeAte(m, {...d1, vx: a.vx, vy: Math.min(a.vy, -8)}, p.x, p.y, t0, x, y, false, 0, 1, PE); if (v) l.push([p, v]); } yield; }
    return l;
  };
  for (const op of ops) {
    const etapas = op.jogada.split(" ").filter(x => x[0] !== "@"), [nome, t1 = "", t2 = "", t3 = "", t4 = "", t5 = ""] = etapas[0].split(":"), seguinte = etapas[1] ?? "", lado = op.jogada.includes("@E") ? -1 : op.jogada.includes("@D") ? 1 : 0;
    if (lado && Math.sign(bx - 50) !== lado) continue; const finta = /^(dri|corta|dentro|fora|chap|gira|arr)/.test(seguinte), add = (nota: number, monta: Ideia["monta"]) => l.push({op, etapas: etapas.slice(1), nota: nota + (/x:(vol|peixe)/.test(op.jogada) ? 0.22 : 0), monta});
    if (nome === "pas" && (t1 === "tab" || t1 === "pivo")) {
      if (!dele || !m.b) continue; T ??= yield* tabelas(m.b); let b: [Passe, Passe] | null = null, n = 9;
      for (const [p, v] of T) { const y = v.y + PE; if (!ZONA[t2](Math.abs(v.x - 50), y, v) || (t1 === "pivo" ? v.py > y - 1 : v.py < y - 9)) continue; const k = p.nota + v.nota + tampa(m, v.x, v.y, v.t1) + Math.max(0, 0.12 - v.folga) * 1.5; if (k < n) { n = k; b = [p, v]; } }
      if (b) { const [p, v] = b; add(n, (c, V) => { leva(c, V, "a", p.tc, p.px, p.py); c.C.toque(p.tc); c.C.bolaVai(p.tc, p.t1, p.x, p.y, false, 0, 0, true); chega(c, V, "b", p, p.x, p.y + (t1 === "pivo" ? -PE : PE), false); c.C.toque(v.tc); c.C.bolaVai(v.tc, v.t1, v.x, v.y, false, 0, 0, true); chega(c, V, "a", v, v.x, v.y + PE, !finta); c.t = v.t1; c.x = v.x; c.y = v.y + PE; }); }
    } else if (nome === "pas") {
      if (dele) continue; const costas = seguinte === "gira", alto = /^(peito|chap|x:vol)/.test(seguinte);
      const p = melhor(P, p => serve(m, t1, t2, p) && (!alto || p.ar) && (!/x:emp/.test(op.jogada) || seguinte !== etapas[etapas.length - 1] || p.y < 11), p => (costas ? Math.max(0, p.folga - 0.12) * 1.5 : finta ? Math.max(0, 0.03 - p.folga) * 2 : Math.max(0, 0.13 - p.folga) * 1.6) + tampa(m, p.x, p.y, p.t1) * (finta ? 0.4 : 1) + angulo(p.x, p.y) * (t2 === "ponta" ? 0 : 1)); if (!p) continue;
      add(p.nota + Math.max(0, 0.13 - p.folga) * 1.2 + tampa(m, p.x, p.y, p.t1), (c, V) => { const y = p.y + (costas ? -PE : p.ar && c.ar > 0.3 ? 0.6 : PE); leva(c, V, q.k, p.tc, p.px, p.py); c.C.toque(p.tc); c.C.bolaVai(p.tc, p.t1, p.x, p.y, p.ar, p.ar ? c.ar : 0, 0, true); chega(c, V, "a", p, p.x, y, !finta); c.t = p.t1; c.x = p.x; c.y = y; });
    } else if (nome === "cruz") {
      if (dele) continue; const p = melhor(X, p => serveCruz(t1, t2, t3, t4, p), p => (p.ar ? Math.max(0, -p.folga - 0.2) : Math.max(0, 0.1 - p.folga)) * 1.6 + (p.ar ? 0 : tampa(m, p.x, p.y, p.t1))); if (!p) continue;
      add(p.nota + (p.ar ? Math.max(0, -p.folga - 0.2) : Math.max(0, 0.1 - p.folga)) * 1.6, (c, V) => {
        const peixe = c.ar === 0.38, y = p.y + (p.ar ? 0 : PE); leva(c, V, q.k, p.tc, p.px, p.py); c.C.toque(p.tc); c.C.bolaVai(p.tc, p.t1, p.x, p.y, p.ar, p.ar ? peixe ? 0.38 : 0.75 : 0, p.ar ? -EFEITO.cruza : 0, true); chega(c, V, "a", p, p.x, y, false);
        // o marcador disputa com ele, do lado do gol
        if (p.marca && c.livres.includes(p.marca.k)) { c.livres = c.livres.filter(d => d !== p.marca!.k); anda(c.C, V, p.marca.k, p.t1 + (p.ar ? 0 : 0.08), p.x + (p.marca.x < p.x ? -1 : 1) * (p.ar && !peixe ? 1.8 : 3.4), y - 0.9, false, true); } c.t = p.t1; c.x = p.x; c.y = y;
      });
    } else if (nome === "solo" || (nome === "erro" && t1 !== "recuo")) {
      // (roubou a bola agora há pouco, ou parte no contra-ataque: só se foi assim)
      const rouba = nome === "erro" || t2 === "rouba"; if (!dele || (rouba && m.roubou !== a.id)) continue; const [px, py] = carrega(a, bx, by, 0.24), dx = Math.abs(px - 50), y = py + PE, zona = nome === "erro" ? y < 42 && dx < 30 : t1 === "costas" ? false : PARTE[t1]?.(dx, t1 === "area" || t1 === "ea" ? y : by); if (!zona || (t2 === "contra" && m.deles.filter(d => d.y < by).length > 4)) continue;
      const livre = Math.min(...m.deles.map(d => tempo(d, px, py, 1.2) - 0.24), 1); add(0.1 + (finta || /^(corre|arr)/.test(seguinte) ? 0 : tampa(m, px, py, 0.3) + angulo(px, py)) + Math.max(0, 0.06 - livre) * 1.5, (c, V) => { leva(c, V, "a", 0.24, px, py); c.t = 0.24; c.x = px; c.y = py + PE; });
    } else if (nome === "da") {
      if (dele || !PARTE[t1]?.(dx0, by + PE) || (t2 === "arr" && by < 44)) continue;
      const livres = m.deles.filter(d => d.y < by + 2 && dist(d.x, d.y, bx, by) < 24).length; if (livres < (t2 === "2" ? 2 : 1)) continue;
      add(0.2 + Math.min(...m.deles.map(d => dist(d.x, d.y, bx, by - 9))) * 0.015, (c, V) => {
        const [px, py] = carrega(q, bx, by, 0.2); leva(c, V, "b", 0.2, px, py); c.t = 0.2; c.x = px; c.y = py + PE; dribles(c, "b", t2 === "2" ? 2 : 1, t2 === "can" ? "can" : t5, t3 === "tras" || t1 === "fundo" ? 6.2 : 8);
        // serve dali, para onde quem marca chega
        const [, ox, oy] = c.C.bolaFim(), tc = c.t + 0.05, ar = t3 === "alto"; let p: Passe | null = null, n = 9; const zona = (x: number, y: number) => { const dx = Math.abs(x - 50); return t4 === "pa" ? dx < 10 && y < 13 : t4 === "m" || t4 === "pen" ? dx < 9 && y > 10 && y < 20 : t4 === "ea" ? dx < 20 && y > 21 && y < 33 : dx < 22 && y > 11 && y < 26; };
        for (let y = 7; y <= 33; y += 2.5) for (let x = 28; x <= 72; x += 4) { if (!zona(x, y) || (t3 === "tras" && y < oy + PE + 3)) continue; const d = dist(ox, oy, x, y); if (d < 7 || d > 46) continue; const r = passeAte(m, m.a, ox, oy, tc, x, ar ? y : y - PE, ar, 0.45, t3 === "rast" ? 1.25 : 1, ar ? 0 : PE); if (!r) continue; const k = r.nota + tampa(m, r.x, r.y, r.t1) + Math.max(0, 0.1 - r.folga) * (ar ? 0.3 : 1.5); if (k < n) { n = k; p = r; } }
        if (!p) { V.custo += 9; c.C.toque(tc); c.C.bolaVai(tc, tc + 0.5, 50, 12); anda(c.C, V, "a", tc + 0.5, 50, 12 + PE); c.t = tc + 0.5; c.x = 50; c.y = 12 + PE; return; }
        V.custo += n; const y = p.y + (ar ? 0 : PE); c.C.toque(tc); c.C.bolaVai(tc, p.t1, p.x, p.y, ar, ar ? 0.75 : 0, 0, true); p.tc = tc; chega(c, V, "a", p, p.x, y); c.t = p.t1; c.x = p.x; c.y = y;
      });
    } else if (nome === "reb" && t1 === "chute") {
      // um companheiro chuta, o goleiro não segura, e a sobra é de quem marca
      if (dele || !m.g || by < 17 || by > 50 || dx0 > 30) continue; const [px, py] = carrega(q, bx, by, 0.2), ts = 0.2 + forte(dist(px, py, 50, 3.5), VEL.bate); let p: Passe | null = null, n = 9;
      for (let y = 6; y <= 15; y += 1.5) for (let x = 38; x <= 62; x += 2.4) { const dx = Math.abs(x - 50); if (t2 === "frente" ? dx > 7 || y > 11 : t2 === "meio" ? dx > 9 || y < 9.5 : dx < 5) continue; const d = dist(50, 3.5, x, y), r = passeAte(m, a, 50 + Math.sign(x - 50), 3.5, ts, x, y, true, 0.1 + d * 0.012, 1, PE); if (!r || r.folga < -0.05) continue; const k = r.nota + Math.max(0, 0.1 - r.folga) * 1.5; if (k < n) { n = k; p = r; } }
      if (!p) continue; const R: Passe = p; add(0.15 + n + tampa(m, px, py, 0.2), (c, V) => {
        leva(c, V, q.k, 0.2, px, py); const sx = entre(R.x < 50 ? 51.4 : 48.6, m.g!.x - 3.4, m.g!.x + 3.4); c.vivo!.guarda(c, 0.2); c.C.toque(0.2); c.vivo!.abre(c, 0.2, px, py, sx, 3); c.C.bolaVai(0.2, ts, sx, 3.5, true, 0.26, 0, true); c.C.pula(ts - 0.3, ts, sx, 3, ts); c.C.toque(ts);
        c.C.bolaVai(ts, R.t1, R.x, R.y, true); chega(c, V, "a", {...R, tc: ts}, R.x, R.y + PE); c.t = R.t1; c.x = R.x; c.y = R.y + PE; c.gk = "cai";
      });
    } else if (nome === "sobra" && (t1 === "ponta" || t1 === "nada")) {
      // a bola vai à área, um zagueiro não a afasta direito, e ela sobra para quem marca
      if (dele || t2 === "volta" || (t1 === "ponta" ? dx0 < 20 || by > 48 : by > 44)) continue; const alto = t2 === "alto"; let b: {k: [number, number, number, number, number]; o: Um; r: Passe} | null = null, n = 9;
      for (const tc of [0.16, 0.4]) { const [px, py] = carrega(q, bx, by, tc); for (let ky = 9; ky <= 17; ky += 2.6) for (let kx = 40; kx <= 60; kx += 4) {
        const d = dist(px, py, kx, ky); if (d < 12) continue; const tk = tc + (t1 === "ponta" ? peloAlto(d, 0.45) : rasteira(d, 1.25)); let o: Um | null = null, e0 = 0.02; for (const z of m.deles) { const e = tempo(z, kx, ky) - tk; if (e < e0) { e0 = e; o = z; } } if (!o) continue;
        if (m.g && tempo(m.g, kx, ky, 1.2, GOLEIRO) + 0.1 < tk) continue;
        for (let y = 8; y <= 32; y += 3) for (let x = 36; x <= 64; x += 4) { const dx = Math.abs(x - 50), s = y; if (t3 === "ea" || t3 === "ml" ? s < 23 : t3 === "pa" ? s > 13 || dx > 10 : s < 11 || s > 20) continue; const D = dist(kx, ky, x, y); if (D < 4 || D > 24) continue; const r = passeAte(m, a, kx, ky, tk, x, alto ? y : y - PE, true, 0.16 + D * 0.018, 1, alto ? 0 : PE); if (!r || r.folga < 0) continue; const k = r.nota + tc * 0.2 + tampa(m, r.x, r.y, r.t1) + Math.max(0, 0.12 - r.folga) * 1.5; if (k < n) { n = k; b = {k: [tc, px, py, kx, ky], o, r}; } }
      } yield; }
      if (b) { const {k: [tc, px, py, kx, ky], o, r} = b, tk = r.tc; add(0.2 + n, (c, V) => {
        const cruza = t1 === "ponta"; leva(c, V, q.k, tc, px, py); c.C.toque(tc); c.C.bolaVai(tc, tk, kx, cruza ? ky : ky, cruza, cruza ? 0.7 : 0, cruza ? -EFEITO.cruza : 0, true); c.livres = c.livres.filter(d => d !== o.k); V.custo += anda(c.C, V, o.k, tk, kx, ky - (cruza ? 0.8 : PE)) * 0.3; c.C.toque(tk);
        const y = r.y + (alto ? 0 : PE); c.C.bolaVai(tk, r.t1, r.x, r.y, true, alto ? 0.75 : 0); chega(c, V, "a", r, r.x, y); c.t = r.t1; c.x = r.x; c.y = y;
      }); }
    }
  }
  return l;
}
/** as últimas jogadas que passaram no campinho, da mais velha à mais nova: as menos vistas ganham a vez */
const vistas: string[] = [];
/** a jogada passou no campinho */
export const jogadaVista = (jogada: string): void => { vistas.push(jogada); if (vistas.length > 36) vistas.shift(); };
const jeito = (jogada: string) => jogada.split(":", 2).join(":"), repete = (jogada: string): number => { let n = 0; vistas.forEach((v, j) => { const r = 0.9 ** (vistas.length - 1 - j); if (v === jogada) n += 0.08 + 0.8 * r; else if (jeito(v) === jeito(jogada)) n += 0.02 + 0.16 * r; }); return n; };
/** quantas jogadas ele monta inteiras, para escolher, e a nota que já basta */
const MONTA = 8, BASTA = 0.45;
/** a cena; nota: para escolher entre elas (conta o que já se viu); vale: o quanto ela é forçada */
interface Achada {cena: Omit<Roteiro, "i" | "l" | "cores">; nota: number; vale: number; op: Opcao}
function* procura(m: Mundo, ops: readonly Opcao[], sd: number, fim: TipoChance | undefined): Generator<void, Achada | null> {
  let b: Achada | null = null, n = 0; const todas = (yield* ideias(m, ops)).map(i => ({i, nota: i.nota + repete(i.op.jogada) - i.op.perto + (semente(sd, i.op.jogada) % 100) / 400, pesa: Math.min(0.9, repete(i.op.jogada) * 1.1) - i.op.perto * 0.5})).sort((p, q) => p.nota - q.nota), ja = new Set<string>(); yield;
  for (const {i, nota, pesa} of todas) {
    if (n >= MONTA || (b && (n > 3 && b.vale < BASTA || nota > b.nota))) break; if (ja.has(i.op.jogada)) continue; ja.add(i.op.jogada); n++;
    const {c, V} = cena(m, semente(sd, i.op.jogada), i.op.jogada, fim), prox = (j: number) => { const p = i.etapas[j] || ""; c.ar = p === "peito" ? 0.5 : p === "chap" ? 0.16 : p.startsWith("x:vol") ? 0.31 : p.startsWith("x:cab") ? 0.7 : p.startsWith("x:peixe") ? 0.38 : 0; c.costas = p === "gira"; c.prox = p; };
    prox(0); i.monta(c, V); if (V.custo > 4) { yield; continue; }
    i.etapas.forEach((e, j) => { prox(j + 1); const [nome, ...p] = e.split(":"); if (nome === "x") chute(c, p[0], p[1], p[2]); else acao(c, nome, p[0]); });
    const antes = c.C.tGol, estica = c.C.ritmo()(antes) / antes, forca = V.custo + Math.max(0, estica - 1.12) * 2.5 + Math.max(0, antes * RITMO - 5) * 0.3, total = nota + forca; yield;
    if (b && total >= b.nota) continue;
    acompanha(c); if (fim) lamenta(c.C); else comemora(c); const cen = {...fecha(c.C, i.op.jogada, false, fim ? CAUDA_CHANCE : CAUDA), ...(fim ? {fim} : {})}; curvaDoPe(cen); b = {cena: cen, nota: total, vale: i.nota + forca + pesa, op: i.op}; yield;
  }
  return b;
}

// ---------- o gol e a grande chance ----------
/** a jogada é de bola parada (escanteio, falta, lateral): aí o campinho prepara a cobrança, e não procura outra */
export const deBolaParada = (jogada: string): boolean => /^(pen|fal)\b|^\w+:(esc|bp|lat|fal)\b|^pas:ens\b/.test(jogada);
const opcoes = (l: readonly string[], como: (k: number) => Como, perto: (k: number) => number): Opcao[] => l.flatMap((jogada, k) => deBolaParada(jogada) ? [] : [{jogada, como: como(k), perto: perto(k)}]);
function criar(G: Jogo, P: Partida, l: Lado, autor: Id, passe: Id | null, ops: Opcao[], sd: number, fim: TipoChance | undefined, dados: {i: number; ch?: number}): Escritor {
  // (quem marca só a começa se há uma jogada que sai do pé dele)
  const DELE = /^(solo|erro:(saida|press)|pas:(tab|pivo))/, dele = ops.some(o => DELE.test(o.jogada)), sai = [...ops].sort((p, q) => q.perto - p.perto)[0];
  let vez = 0; return {l, autor, passe, sozinho: !!sai && DELE.test(sai.jogada), aberta: !!sai && /^(cruz:(ponta|fundo)|da:(ponta|fundo)|sobra:ponta|pas:abre)/.test(sai.jogada), comeca: id => id === autor ? dele : passe == null || id === passe,
    *escreve(v) { const m = mundo(v, l, autor, passe); if (!m) return null; const e = yield* procura(m, ops, semente(sd, vez++ % 7), fim); return e && {rot: {...e.cena, ...dados, l, cores: coresDaCena(P, l), como: e.op.como}, nota: e.vale}; }};
}
/** quem escreve o gol do lance i no campinho (null: é de bola parada, ou de um zagueiro, que só sobe para a área nela) */
export function escritorDoGol(G: Jogo, P: Partida, i: number): Escritor | null {
  const e = P.ev[i]; if (e?.[1] !== "gol" || e[5] || G.P[e[2]].s === "D") return null; const {grupo, k} = comoDoGol(G, P, i), com = e[4] != null; if (deBolaParada(JOGADAS[grupo][k])) return null;
  const grupos: GrupoGol[] = com ? ["cab.com", "fin.com", "dri.com", "comum.com", "pas", "driAst"] : ["cab.sem", "fin.sem", "dri.sem", "comum.sem"];
  return criar(G, P, e[3], e[2], e[4] ?? null, grupos.flatMap(g => opcoes(JOGADAS[g], k => ({grupo: g, k}), q => g === grupo ? q === k ? 0.45 : 0.22 : 0)), semente(P.h, P.a, i, e[0], "vivo"), undefined, {i});
}
/** quem escreve a grande chance j */
export function escritorDaChance(G: Jogo, P: Partida, j: number): Escritor | null {
  const x = P.ch?.[j]; if (!x || G.P[x[3]].s === "D") return null; const [min, l, tipo, autor] = x, {lista, k} = comoDaChance(G, P, x), L = JOGADAS_CHANCE[tipo]?.[lista]; if (!L || deBolaParada(L[k])) return null;
  return criar(G, P, l, autor, null, [...opcoes(L, k => ({lista, k}), q => q === k ? 0.35 : 0), ...opcoes(JOGADAS_CHANCE[tipo].vivo, k => ({lista: "vivo", k}), () => 0.06)], semente(P.h, P.a, "chance", j, min, "vivo"), tipo, {i: -1, ch: j});
}
/** um zagueiro só sobe para marcar na bola parada: se a frase sorteada para o gol dele é a de outra jogada, vale uma de bola parada da mesma lista */
export function zagueiroSobe(G: Jogo, P: Partida, i: number): void {
  const e = P.ev[i]; if (e?.[1] !== "gol" || e[5] || G.P[e[2]].s !== "D") return; const {grupo, k} = comoDoGol(G, P, i), L = JOGADAS[grupo]; if (deBolaParada(L[k])) return;
  const ks = L.flatMap((j, k) => deBolaParada(j) ? [k] : []); if (ks.length) viuJogada(G, P, {i}, {grupo, k: ks[semente(P.h, P.a, i, e[0], "sobe") % ks.length]});
}
