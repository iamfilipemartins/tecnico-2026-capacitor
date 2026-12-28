// O jogo do campinho ao vivo, sem desenho: o que cada um faz entre um quadro do motor e outro. O motor diz a formação de cada
// time (com e sem a bola), quem tem a posse e quando houve um chute; daqui saem as jogadas: quem está com a bola conduz,
// passa, lança, cruza ou chuta; os companheiros se oferecem e os atacantes correm para as costas da defesa; quem defende
// aperta, cobre e marca, e a posse muda num corte ou num bote. Não decide nada da partida: só encena.
// O campo é o do motor (100 × 64, o mandante ataca para +x); alturas nas mesmas unidades; tempos em segundos.
import {CAMPINHO, type NoCampo, type QuadroVivo} from "@jogo/motor/campo";
import type {Id, Lado} from "@jogo/motor/tipos";
import {mix, type P3} from "./estadio.ts";
import {goleiroEm, planoDoGoleiro, type NoLance, type Plano} from "./goleiro.ts";
import {ESPERA} from "./movimento.ts";
import {giro, lim, suave} from "./postura.ts";

const {larg: W, alt: H} = CAMPINHO, MEIO = H / 2;
export interface Medidas {/** quantas unidades vale 1 m do corpo */ corpo: number; /** o raio da bola */ bola: number; /** a largura e a altura do gol */ gol: number; trave: number}
/** o que o corpo está fazendo além de correr; t: o instante do toque na bola */
export type Acao = {tipo: "chute"; t: number; dir: number; forca: number; direita: boolean} | {tipo: "domina" | "cabeca" | "bote"; t: number; dir: number; direita: boolean}
  | {tipo: "defesa"; t: number; plano: Plano; ini: number} | {tipo: "segura"; t: number; ate: number};
export interface Atleta {
  id: Id; l: Lado; s: NoCampo["s"]; marca: string;
  /** a posição dele no time, com a bola e sem ela */
  com: [number, number]; sem: [number, number];
  x: number; z: number; vx: number; vz: number; dir: number; fase: number;
  /** para onde vai e a que velocidade, no máximo */
  ax: number; az: number; rapido: number;
  /** a corrida para as costas da defesa: até quando */
  arranca: number; acao: Acao | null;
}
type Tipo = "passe" | "lanca" | "cruza" | "chute" | "bote" | "rebote" | "tiro";
interface Voo {tipo: Tipo; de: Atleta | null; para: Atleta | null; x: number; y: number; z: number; px: number; py: number; pz: number; t: number; dur: number; alto: number; fim?: "def" | "fora"}
type Fase = {tipo: "pe"; dono: Atleta; ate: number; quica: number} | {tipo: "arma"; dono: Atleta; v: Voo} | {tipo: "voo"; v: Voo} | {tipo: "maos"; dono: Atleta; ate: number} | {tipo: "saida"; dono: Atleta; ate: number} | {tipo: "fora"; ate: number; l: Lado};
/** o que aconteceu, para conferir (testes) */
export interface Contas {passes: number; certos: number; cortes: number; botes: number; chutes: number; defesas: number; cruzamentos: number; lancamentos: number}

// velocidades (unidades por segundo): o trote, o pique e a de quem conduz a bola
const TROTE = 7.5, PIQUE = 13.5, CONDUZ = 9.5;
/** a distância a que dois corpos ficam um do outro */
const PERTO = 2;
/** quanto dura a posse de um time, no mínimo, antes de ele poder perdê-la */
const POSSE = 2.1;
/** do começo do movimento até o toque na bola */
const ARMA = 0.2;
const outro = (l: Lado): Lado => l === "h" ? "a" : "h", dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
/** a frente do time e a distância da linha de fundo dele (0 na sua, 100 na do adversário) */
const frente = (l: Lado) => l === "h" ? 1 : -1, avanco = (l: Lado, x: number) => l === "h" ? x : W - x;
// quanto cada setor anda com a bola, no comprimento e na largura
const SOBE = {G: 0.05, D: 0.46, M: 0.52, A: 0.36} as const, ABRE = {G: 0, D: 0.2, M: 0.24, A: 0.12} as const, FECHA = {G: 0, D: 0.36, M: 0.4, A: 0.15} as const;

export function criarJogo(M: Medidas) {
  const E = M.corpo, RB = M.bola, gente = new Map<Id, Atleta>(), bola = {x: W / 2, y: RB, z: MEIO};
  const contas: Contas = {passes: 0, certos: 0, cortes: 0, botes: 0, chutes: 0, defesas: 0, cruzamentos: 0, lancamentos: 0};
  let t = 0, posse: Lado = "h", desde = 0, /* quanto tempo o mandante ficou com a bola além do que o motor diz */ sobra = 0, quer: Lado = "h", sugerido: Id | null = null, fase: Fase | null = null, ultimo: Atleta | null = null, lance = "", vistos: Record<Lado, [number, number]> | null = null;
  // o chute que o motor contou e ainda não foi mostrado: no gol (true) ou para fora; e desde quando o time está atrás dele
  const chute: Record<Lado, boolean | null> = {h: null, a: null}; let ataque = 0, marcador: Atleta | null = null;
  let semente = 7; const sorte = () => (semente = semente * 16807 % 2147483647) / 2147483647, entre = (a: number, b: number) => a + (b - a) * sorte();
  const time = (l: Lado) => [...gente.values()].filter(g => g.l === l && g.marca !== "vm"), goleiro = (l: Lado) => time(l).find(g => g.s === "G") ?? null;
  const noPe = (g: Atleta): [number, number] => {
    // correndo, a bola vai à frente e volta para o pé a cada passo; parado, fica nele
    const v = Math.hypot(g.vx, g.vz) / E, d = (0.4 + 0.42 * lim(v / 4.5) * (0.5 + 0.5 * Math.cos(g.fase * 2))) * E; return [g.x + Math.sin(g.dir) * d, g.z + Math.cos(g.dir) * d];
  };
  const pertoDe = (l: Lado, x: number, z: number, goleiros = false) => time(l).filter(g => goleiros || g.s !== "G").reduce<[Atleta | null, number]>((m, g) => { const d = dist(g.x, g.z, x, z); return d < m[1] ? [g, d] : m; }, [null, 1e9]);
  /** a linha do impedimento: até onde o ataque do time l pode ir (o avanço do penúltimo adversário, ou o da bola) */
  const linha = (l: Lado) => { const a = time(outro(l)).map(g => avanco(l, g.x)).sort((x, y) => y - x); return Math.max(a[1] ?? 90, avanco(l, bola.x), 50); };

  // ---------- a bola com alguém ----------
  const domina = (g: Atleta, quica = 0) => {
    if (g.l !== posse) { posse = g.l; desde = t; ataque = 0; }
    const aperto = pertoDe(outro(g.l), g.x, g.z)[1], vai = chute[g.l] !== null;
    // apertado (ou de primeira), solta logo; livre, conduz um pouco
    fase = {tipo: "pe", dono: g, quica, ate: t + (aperto < 3.4 ? entre(0.1, 0.24) : sorte() < 0.2 ? 0.1 : entre(0.24, 0.62)) * (vai ? 0.8 : 1)};
  };
  const manda = (de: Atleta, v: Omit<Voo, "de" | "x" | "y" | "z" | "t">, arma = ARMA) => {
    const dir = Math.atan2(v.px - bola.x, v.pz - bola.z), d = dist(v.px, v.pz, bola.x, bola.z), cabeca = bola.y > 1.4 * E;
    de.acao = cabeca ? {tipo: "cabeca", t: t + 0.02, dir, direita: true} : {tipo: "chute", t: t + arma, dir, forca: v.tipo === "chute" || v.tipo === "tiro" ? 1.8 : lim(d / 14, 0.55, 1.5), direita: pernaDe(de, dir)};
    fase = {tipo: "arma", dono: de, v: {...v, de, x: bola.x, y: bola.y, z: bola.z, t: t + (cabeca ? 0.02 : arma)}};
  };
  // bate com a perna do lado em que a bola está; de frente, com a boa (um em cada cinco é canhoto)
  const pernaDe = (g: Atleta, dir: number) => { const [x, z] = [bola.x - g.x, bola.z - g.z], l = x * -Math.cos(dir) + z * Math.sin(dir); return Math.abs(l) > 0.3 * E ? l > 0 : g.id % 5 !== 0; };

  // ---------- o que fazer com ela ----------
  /** a quem passar: perto, livre, com o caminho aberto e, de preferência, à frente */
  const escolhe = (g: Atleta, atras = false): {r: Atleta; alto: boolean; costas: boolean; px: number; pz: number; T: number} | null => {
    const l = g.l, contra = time(outro(l)), vai = chute[l] !== null, ug = avanco(l, g.x), imp = linha(l); let melhor: ReturnType<typeof escolhe> = null, nota = -1e9;
    for (const r of time(l)) {
      if (r === g || (r.s === "G" && (ug > 34 || vai || atras)) || (atras && avanco(l, r.x) > ug)) continue;
      const d0 = dist(r.x, r.z, bola.x, bola.z); if (d0 < 6.5 || d0 > 46) continue;
      // nas costas da defesa: para quem está arrancando, a bola vai à frente dele
      const costas = r.arranca > t && ug > 38 && avanco(l, r.x) > ug, T0 = lim(0.17 + d0 / 33, 0.32, 1.15), adianta = costas ? 1.15 : 0.85;
      const px = lim(r.x + r.vx * T0 * adianta + (costas ? frente(l) * 4 : 0), 2.5, W - 2.5), pz = lim(r.z + r.vz * T0 * adianta, 2, H - 2), d = dist(px, pz, bola.x, bola.z);
      if (avanco(l, r.x) > imp + 0.6) continue;
      const livre = Math.min(...contra.map(o => dist(o.x, o.z, px, pz))), ux = (px - bola.x) / d, uz = (pz - bola.z) / d;
      // o adversário mais perto do caminho da bola
      const barra = Math.min(...contra.filter(o => o.s !== "G").map(o => { const k = (o.x - bola.x) * ux + (o.z - bola.z) * uz; return k < 1.5 || k > d - 1 ? 9 : Math.abs((o.x - bola.x) * -uz + (o.z - bola.z) * ux); }));
      const alto = d > 27 || (barra < 1.5 && d > 15), sobe = avanco(l, px) - ug;
      const n = -Math.abs(d - 14) * 0.05 + lim(livre, 0, 7) * 0.2 + (alto ? -0.7 : barra < 1.5 ? -2.6 : barra < 2.6 ? -0.8 : 0) + lim(sobe, -18, 22) * (vai ? 0.1 : 0.038) + (costas ? 1.1 : 0) + (r === ultimo ? -0.9 : 0) + (r.id === sugerido ? 0.7 : 0)
        + (Math.abs(pz - bola.z) > 24 ? 0.4 : 0) + (r.s === "G" ? -1.2 : 0) + sorte() * 0.9;
      if (n > nota) { nota = n; melhor = {r, alto, costas, px, pz, T: lim((alto ? 0.3 : 0.17) + d / (alto ? 34 : 33), 0.3, 1.35)}; }
    }
    return melhor;
  };
  const passa = (g: Atleta, atras = false) => {
    const p = escolhe(g, atras) ?? (atras ? escolhe(g) : null); if (!p) { fase = {tipo: "pe", dono: g, quica: 0, ate: t + 0.25}; return; }
    let {r, px, pz, T} = p; const l = g.l, perde = perdeu(l);
    contas.passes++; if (p.alto) contas.lancamentos++;
    if (perde) {
      // o corte: o adversário que chega antes a um ponto do caminho
      let c: {o: Atleta; k: number; falta: number} | null = null;
      for (const o of time(outro(l))) if (o.s !== "G") for (const k of p.alto ? [0.92, 1] : [0.5, 0.65, 0.8, 0.95]) { const x = mix(bola.x, px, k), z = mix(bola.z, pz, k), falta = dist(o.x, o.z, x, z) / PIQUE - T * k - ARMA; if (!c || falta < c.falta) c = {o, k, falta}; }
      if (c) { px = mix(bola.x, px, c.k); pz = mix(bola.z, pz, c.k); T = Math.max(0.28, T * c.k, T * c.k + c.falta); r = c.o; }
    }
    manda(g, {tipo: p.alto ? "lanca" : "passe", para: r, px, py: RB, pz, dur: T, alto: p.alto ? lim(dist(px, pz, bola.x, bola.z) * 0.17, 2.5, 7.5) : 0});
    r.ax = px; r.az = pz; r.arranca = 0;
  };
  /** a bola vai para o gol: o goleiro defende, ou ela passa por fora */
  const finaliza = (g: Atleta) => {
    const l = g.l, noGol = chute[l]!, gl = goleiro(outro(l)), lado = sorte() < 0.5 ? 1 : -1, alto = bola.y;
    // com o goleiro fora do gol, o chute defendido bate nele, no peito
    const saiu = noGol && gl && W - avanco(l, gl.x) > 4.4 ? gl : null, X = saiu ? saiu.x : l === "h" ? W : 0, d = dist(bola.x, bola.z, X, saiu ? saiu.z : MEIO);
    chute[l] = null; ataque = 0; contas.chutes++;
    const pz = saiu ? saiu.z : noGol ? MEIO + lado * entre(0.6, M.gol / 2 - 0.9) : MEIO + lado * entre(M.gol / 2 + 0.8, M.gol / 2 + 4), py = saiu ? 1.05 * E : noGol ? entre(RB + 0.1, M.trave - 1) : sorte() < 0.4 ? M.trave + entre(0.8, 2.5) : entre(RB + 0.3, M.trave), T = lim(d / 44, 0.36, 0.8);
    manda(g, {tipo: "chute", para: null, px: X, py, pz, dur: T, alto: alto > E ? 0 : lim(d * 0.02, 0, 0.6), fim: noGol && gl ? "def" : "fora"});
    if (!gl) return;
    const tg = (fase as {v: Voo}).v.t + T, ini = tg - T;
    // o goleiro age no referencial do gol: x ao longo da linha, z para dentro do campo
    const plano = planoDoGoleiro({tGol: tg, fim: noGol ? "def" : "fora"}, {chute: ini, bola: () => { const [x, , z] = praOGol(gl.l, [X, 0, pz]); return [x, z, py]; }}, () => { const [x, , z] = praOGol(gl.l, [gl.x, 0, gl.z]); return [x, z]; }, 1, E);
    gl.acao = {tipo: "defesa", t: tg, plano, ini}; gl.ax = gl.x; gl.az = gl.z;
  };
  const cruza = (g: Atleta) => {
    const l = g.l, X = l === "h" ? W : 0, alvo = time(l).filter(r => r !== g && r.s !== "G" && avanco(l, r.x) > 68).sort((a, b) => dist(a.x, a.z, X, MEIO) - dist(b.x, b.z, X, MEIO))[0]; if (!alvo) return false;
    const px = X - frente(l) * entre(7, 11), pz = lim(alvo.z + alvo.vz * 0.4, MEIO - 9, MEIO + 9), d = dist(px, pz, bola.x, bola.z), T = Math.max(lim(0.3 + d / 34, 0.55, 1.1), dist(alvo.x, alvo.z, px, pz) / PIQUE - 0.1);
    contas.passes++; contas.cruzamentos++; manda(g, {tipo: "cruza", para: alvo, px, py: 1.95 * E, pz, dur: T, alto: lim(d * 0.12, 1.5, 4)}); alvo.ax = px; alvo.az = pz; return true;
  };
  /** está na hora de perder a bola: o motor a deu ao outro time. Quem está para chutar segura mais um pouco */
  // a posse da cena acompanha a do motor pelo total: quem já ficou com a bola mais do que a parte dele a perde, e quem ficou
  // menos a segura
  const perdeu = (l: Lado) => { const passou = l === "h" ? sobra : -sobra; return t - desde > POSSE && (passou > 1.6 || ((quer !== l ? passou > -0.8 : passou > 0.8) && !(chute[l] !== null && t - ataque < 5))); };
  const decide = (g: Atleta) => {
    const l = g.l, u = avanco(l, g.x), X = l === "h" ? W : 0, aoGol = dist(g.x, g.z, X, MEIO), [ap, da] = pertoDe(outro(l), g.x, g.z), largo = Math.abs(g.z - MEIO);
    if (chute[l] !== null) {
      ataque ||= t;
      if (aoGol < 30 && largo < 15) return finaliza(g);
      if (u > 72 && largo >= 15 && cruza(g)) return;
      // aberto e com campo livre, leva até a linha de fundo antes de cruzar
      if (u > 56 && largo >= 13 && da > 2.6) { fase = {tipo: "pe", dono: g, quica: 0, ate: t + 0.3}; return; }
      // demorou demais: chuta de longe, ou a jogada fica para a próxima
      if (t - ataque > 3.6 && aoGol < 40) return finaliza(g);
    }
    // o bote: quem aperta chega na bola
    if (ap && da < 3.3 && perdeu(l) && sorte() < 0.5) {
      contas.botes++; const dir = Math.atan2(bola.x - ap.x, bola.z - ap.z); ap.acao = {tipo: "bote", t: t + 0.12, dir, direita: ap.id % 2 === 0}; const f = frente(ap.l);
      fase = {tipo: "voo", v: {tipo: "bote", de: g, para: ap, x: bola.x, y: bola.y, z: bola.z, px: ap.x + f * 1.5, py: RB, pz: ap.z, t: t + 0.12, dur: 0.3, alto: 0.15}}; ultimo = null; return;
    }
    passa(g);
  };
  /** do mundo para o referencial do gol que o time l defende (x ao longo da linha, z para dentro do campo), e de volta */
  const praOGol = (l: Lado, [x, y, z]: P3): P3 => l === "h" ? [MEIO - z, y, x] : [z - MEIO, y, W - x], doGol = (l: Lado, [x, y, z]: P3): P3 => l === "h" ? [z, y, MEIO - x] : [W - z, y, MEIO + x];

  // a bola chegou
  const chega = (v: Voo) => {
    ultimo = v.tipo === "passe" || v.tipo === "lanca" ? v.de : null;
    if (v.tipo === "chute") {
      const l = v.px > W / 2 ? "a" as const : "h" as const, gl = goleiro(l);
      if (v.fim === "def" && gl && gl.acao?.tipo === "defesa") {
        contas.defesas++;
        if (gl.acao.plano.tipo !== "ponte") { firma(gl); fase = {tipo: "maos", dono: gl, ate: t + 0.85}; gl.acao = {tipo: "segura", t, ate: t + 0.85}; if (posse !== l) { posse = l; desde = t; } return; }
        // espalma para o lado, e um companheiro fica com o rebote
        const lado = v.pz >= MEIO ? 1 : -1, px = v.px + frente(l) * entre(7, 12), pz = MEIO + lado * entre(13, 19), [r] = pertoDe(l, px, pz);
        if (r) { fase = {tipo: "voo", v: {tipo: "rebote", de: gl, para: r, x: bola.x, y: bola.y, z: bola.z, px, py: RB, pz, t, dur: Math.max(0.75, dist(r.x, r.z, px, pz) / PIQUE), alto: 1.6}}; r.ax = px; r.az = pz; return; }
      }
      // para fora: ela segue até as placas, e o goleiro repõe com outra
      fase = {tipo: "fora", ate: t + 0.75, l}; return;
    }
    const g = v.para; if (!g || !gente.has(g.id)) return busca();
    if (v.tipo === "cruza" && g.l === posse && chute[g.l] !== null) { bola.y = v.py; finaliza(g); return; }
    if (v.de && v.tipo !== "bote" && v.tipo !== "rebote") { if (g.l === v.de.l) contas.certos++; else contas.cortes++; }
    domina(g, v.alto > 1 ? t : 0);
  };

  /** o goleiro que está num lance, no mundo: onde está, para onde olha e o que faz; null: na espera */
  const defesa = (g: Atleta): (NoLance & {volta: number; dir: number}) | null => {
    const a = g.acao; if (a?.tipo !== "defesa") return null;
    const s = t - a.t, l = goleiroEm(a.plano, s, ESPERA, praOGol(g.l, [bola.x, bola.y, bola.z]), E); if (!l) return null;
    const aqui = praOGol(g.l, [g.x, 0, g.z]), [x, , z] = doGol(g.l, [l.x === l.x ? l.x : aqui[0], 0, l.z === l.z ? l.z : aqui[2]]), reto = Math.atan2(frente(g.l), 0), m = l.maos;
    return {...l, x, z, volta: suave((s - 1.15) / 0.75), dir: g.dir + giro(reto - g.dir) * l.frente, maos: m && {E: [doGol(g.l, m.E[0]), m.E[1]], D: [doGol(g.l, m.D[0]), m.D[1]], bola: m.bola}};
  };
  /** o goleiro que saltou passa a estar onde o corpo dele caiu */
  const firma = (g: Atleta) => { const d = defesa(g); if (d) { g.x = d.x; g.z = d.z; g.dir = d.dir; g.vx = g.vz = 0; } };
  // ---------- para onde cada um vai ----------
  const alvos = () => {
    const dono = fase && "dono" in fase ? fase.dono : fase?.tipo === "voo" ? fase.v.para : null, bx = bola.x, bz = bola.z;
    for (const l of ["h", "a"] as const) {
      const meu = l === posse, tm = time(l), ub = avanco(l, bx), f = frente(l), imp = linha(l), X = (u: number) => l === "h" ? u : W - u, vai = meu && chute[l] !== null && ub > 50;
      const defesa = tm.filter(g => g.s === "D"), linhaD = defesa.length ? defesa.reduce((s, g) => s + avanco(l, (meu ? g.com : g.sem)[0]), 0) / defesa.length : 20;
      for (const g of tm) {
        if (g.s === "G") {
          // o goleiro acompanha a bola entre ela e o meio do gol, e sai um pouco quando ela está longe
          const du = lim(2.2 + (ub - 20) * 0.09, 2.2, 9); g.ax = X(du); g.az = MEIO + lim((bz - MEIO) * 0.2, -4, 4); g.rapido = 7; continue;
        }
        const [px, pz] = meu ? g.com : g.sem; let u = avanco(l, px) + (ub - 50) * SOBE[g.s], z = pz + (bz - MEIO) * (meu ? ABRE : FECHA)[g.s];
        if (g.s === "D") { u = mix(u, linhaD + (ub - 50) * SOBE.D, meu ? 0.35 : 0.75); if (!meu) u = Math.min(u, Math.max(ub - 4, 9)); }
        if (g.s === "M" && !meu) u = Math.min(u, ub + 3);
        // ninguém fica plantado: cada um se mexe um pouco em volta do seu lugar
        u += Math.sin(t * 0.8 + g.id * 1.7) * 1.6; z += Math.cos(t * 0.65 + g.id * 2.3) * 1.8; g.rapido = TROTE;
        if (meu) {
          u = Math.min(u, imp - 0.5); if (vai && g.s === "M" && ub > 66) u = Math.max(u, 74);
          if (vai && g.s === "A" && ub > 60) { const at = tm.filter(o => o.s === "A"), i = at.indexOf(g); u = lim(ub + 6, 80, 91); z = MEIO + (at.length > 1 ? (i - (at.length - 1) / 2) * 7 : 0) + (bz > MEIO ? -2 : 2); u = Math.min(u, imp + 0.4); g.rapido = 11; }
        }
        g.ax = X(lim(u, 7, 94)); g.az = lim(z, 2.5, H - 2.5);
        if (g.arranca > t && meu) { g.ax = X(lim(Math.max(avanco(l, g.x) + 7, imp + 3), 8, 94)); g.rapido = PIQUE; }
      }
      const linhaDeCampo = tm.filter(g => g.s !== "G" && g !== dono);
      if (meu && dono) {
        // os dois mais perto se oferecem, um de cada lado, a uma distância de passe
        const perto = linhaDeCampo.filter(g => g.arranca < t).sort((a, b) => dist(a.x, a.z, bx, bz) - dist(b.x, b.z, bx, bz)).slice(0, 2).sort((a, b) => a.z - b.z);
        perto.forEach((g, i) => { const s = perto.length === 1 ? (bz > MEIO ? -1 : 1) : i ? 1 : -1, x = lim(bx + f * (g.s === "D" ? -5 : 7), 4, W - 4), z = lim(bz + s * 11, 3, H - 3); g.ax = mix(g.ax, x, 0.6); g.az = mix(g.az, z, 0.6); g.rapido = Math.max(g.rapido, 9.5); });
        // e, de vez em quando, um atacante (ou um meia) arranca para as costas da defesa
        if (ub > 36 && !linhaDeCampo.some(g => g.arranca > t) && sorte() < (vai ? 0.05 : 0.018)) { const c = linhaDeCampo.filter(g => (g.s === "A" || (vai && g.s === "M")) && avanco(l, g.x) > ub - 4 && !g.acao); if (c.length) c[Math.floor(sorte() * c.length)].arranca = t + entre(0.9, 1.5); }
      } else if (!meu) {
        // o mais perto aperta (sem trocar a toda hora), o segundo cobre e os outros marcam quem está na sua zona
        const alvoX = dono ? dono.x : bx, alvoZ = dono ? dono.z : bz, ordem = [...linhaDeCampo].sort((a, b) => dist(a.x, a.z, bx, bz) - (a === marcador ? 3 : 0) - dist(b.x, b.z, bx, bz) + (b === marcador ? 3 : 0)), gx = X(0), n = dist(alvoX, alvoZ, gx, MEIO) || 1, ux = (gx - alvoX) / n, uz = (MEIO - alvoZ) / n;
        const [p1, p2] = ordem; if (p1) { marcador = p1; p1.ax = alvoX + ux * 2.4; p1.az = alvoZ + uz * 2.4; p1.rapido = 12; }
        if (p2) { p2.ax = mix(p2.ax, alvoX + ux * 8, 0.65); p2.az = mix(p2.az, alvoZ + uz * 8, 0.65); p2.rapido = 10; }
        const livres = time(posse).filter(a => a !== dono && a.s !== "G");
        for (const g of ordem.slice(2)) if (g.s !== "A") {
          let a: Atleta | null = null, da = 11; for (const o of livres) { const d = dist(o.x, o.z, g.ax, g.az); if (d < da) { da = d; a = o; } }
          if (a) { livres.splice(livres.indexOf(a), 1); const m = dist(a.x, a.z, gx, MEIO) || 1; g.ax = mix(g.ax, a.x + (gx - a.x) / m * 2.6, 0.55); g.az = mix(g.az, a.z + (MEIO - a.z) / m * 2.6, 0.6); if (a.arranca > t) g.rapido = 12.5; }
        }
      }
    }
    if (!fase) return;
    if (fase.tipo === "pe") {
      // conduz para a frente, para longe de quem aperta; perto do gol, na direção dele
      const g = fase.dono, l = g.l, f = frente(l), [o, d] = pertoDe(outro(l), g.x, g.z), u = avanco(l, g.x), foge = o && d < 7 ? Math.sign(g.z - o.z || 1) * (7 - d) * 0.8 : 0, dz = u > 74 ? (MEIO - g.z) * 0.25 : 0, linha = chute[l] !== null && u > 56 && Math.abs(g.z - MEIO) >= 13;
      g.ax = lim(g.x + f * (u > 90 ? 1 : 6), 4, W - 4); g.az = lim(g.z + foge + dz, 3, H - 3); g.rapido = g.s === "G" ? 4 : linha ? 12 : CONDUZ;
    } else if (fase.tipo === "arma") { const g = fase.dono; g.ax = g.x + g.vx * 0.2; g.az = g.z + g.vz * 0.2; g.rapido = 6; }
    else if (fase.tipo === "voo" && fase.v.para) {
      // quem recebe fica do outro lado do ponto da bola, com o pé nela
      const {v} = fase, g = v.para!, d = dist(v.px, v.pz, v.x, v.z) || 1, k = v.tipo === "cruza" ? 0.1 : 0.42; g.ax = v.px + (v.px - v.x) / d * k * E; g.az = v.pz + (v.pz - v.z) / d * k * E; g.rapido = PIQUE;
    } else if (fase.tipo === "saida") { fase.dono.ax = fase.dono.x; fase.dono.az = fase.dono.z; }
    for (const g of gente.values()) if (g.marca === "vm") { g.az = g.z > MEIO ? H + 8 : -8; g.rapido = 6; } else if (g.acao?.tipo === "defesa" || g.acao?.tipo === "segura") { g.ax = g.x; g.az = g.z; }
  };
  const corre = (dt: number) => {
    const l = [...gente.values()];
    for (const g of l) {
      const dx = g.ax - g.x, dz = g.az - g.z, d = Math.hypot(dx, dz), vm = Math.min(g.rapido, d * 2.8), tx = d > 0.02 ? dx / d * vm : 0, tz = d > 0.02 ? dz / d * vm : 0, ex = tx - g.vx, ez = tz - g.vz, e = Math.hypot(ex, ez), ac = Math.min(1, 34 * dt / (e || 1), 9 * dt);
      g.vx += ex * ac; g.vz += ez * ac; g.x += g.vx * dt; g.z += g.vz * dt;
      for (const o of l) { if (o === g) continue; const qx = g.x - o.x, qz = g.z - o.z, q = Math.hypot(qx, qz); if (q < PERTO && q > 0.001 && g.acao?.tipo !== "defesa") { const k = (PERTO - q) * 5 * dt; g.x += qx / q * k; g.z += qz / q * k; } }
      if (g.marca !== "vm") { g.x = lim(g.x, 0.4, W - 0.4); g.z = lim(g.z, 0.5, H - 0.5); }
      const v = Math.hypot(g.vx, g.vz), olha = Math.atan2(bola.x - g.x, bola.z - g.z), tem = fase?.tipo === "pe" && fase.dono === g; let alvo = tem ? Math.atan2(g.ax - g.x, g.az - g.z) : olha;
      // de frente para onde corre; devagar, para a bola. O goleiro nunca dá as costas para ela
      if (g.s !== "G" || tem) alvo += giro(Math.atan2(g.vx, g.vz) - alvo) * suave((v / E - 1.1) / 1.6);
      const a = g.acao;
      if (a) {
        const s = t - a.t; if (a.tipo === "segura" ? t > a.ate : s > (a.tipo === "defesa" ? 2.1 : 0.55)) { firma(g); g.acao = null; }
        else if ("dir" in a) alvo += giro(a.dir - alvo) * suave((s + 0.26) / 0.16) * (1 - suave((s - 0.16) / 0.3));
      }
      g.dir += giro(alvo - g.dir) * (1 - Math.exp(-dt * (a && "dir" in a ? 18 : 10))); g.fase += v / E * dt / Math.max(1.1 + 0.42 * v / E, v / E / 2) * Math.PI * 2;
    }
  };
  // ---------- a bola ----------
  const rola = (dt: number) => {
    if (!fase) return;
    const puxa = (x: number, z: number, y: number, k: number) => { const q = 1 - Math.exp(-dt * k); bola.x += (x - bola.x) * q; bola.z += (z - bola.z) * q; bola.y += (y - bola.y) * q; };
    if (fase.tipo === "pe") {
      const s = t - fase.quica; puxa(...noPe(fase.dono), fase.quica && s < 0.36 ? RB + 0.55 * Math.sin(Math.PI * s / 0.36) : RB, 18); if (t >= fase.ate) decide(fase.dono);
    } else if (fase.tipo === "saida") { if (t >= fase.ate) passa(fase.dono, true); }
    else if (fase.tipo === "arma") {
      const {v, dono} = fase; if (t < v.t) { if (bola.y < 1.4 * E) puxa(...noPe(dono), RB, dono.s === "G" ? 14 : 9); v.x = bola.x; v.y = bola.y; v.z = bola.z; } else { fase = {tipo: "voo", v}; rola(0); }
    } else if (fase.tipo === "voo") {
      const v = fase.v, k = lim((t - v.t) / v.dur), forte = v.tipo === "chute", s = forte ? k : 1 - (1 - k) ** (v.alto > 1 ? 1.12 : 1.4); if (t < v.t) return;
      let px = v.px, pz = v.pz; if (v.para && !forte && v.tipo !== "cruza") { const [x, z] = noPe(v.para), q = suave((k - 0.45) / 0.55); px = mix(px, x, q); pz = mix(pz, z, q); }
      bola.x = mix(v.x, px, s); bola.z = mix(v.z, pz, s); bola.y = Math.max(RB, mix(v.y, v.py, s) + v.alto * 4 * k * (1 - k));
      if (v.para && k > 0.5 && !v.para.acao && (v.tipo === "passe" || v.tipo === "lanca")) v.para.acao = {tipo: "domina", t: v.t + v.dur, dir: Math.atan2(v.x - v.para.x, v.z - v.para.z), direita: v.para.id % 5 !== 0};
      if (k >= 1) chega(v);
    } else if (fase.tipo === "maos") {
      const g = fase.dono, x = g.x + Math.sin(g.dir) * 0.36 * E, z = g.z + Math.cos(g.dir) * 0.36 * E; puxa(x, z, 1.12 * E, 12); if (t >= fase.ate) { g.acao = null; tiro(g); }
    } else if (fase.tipo === "fora") {
      // a bola que saiu bate nas placas e para; a outra aparece nos pés do goleiro
      const f = fase.l === "h" ? -1 : 1, X = fase.l === "h" ? 0 : W; if (Math.abs(bola.x - X) < 6) bola.x += f * 26 * dt; bola.y = Math.max(RB, bola.y - 5 * dt);
      if (t >= fase.ate) { const g = goleiro(fase.l) ?? time(fase.l)[0]; if (!g) return; const [x, z] = noPe(g); bola.x = lim(x, 3, W - 3); bola.z = z; bola.y = RB; g.acao = null; posse = fase.l; desde = t; ultimo = null; fase = {tipo: "pe", dono: g, quica: 0, ate: t + 0.35}; }
    }
  };
  // o goleiro sai jogando: perto, com um zagueiro, ou lá na frente
  const tiro = (g: Atleta) => {
    if (sorte() < 0.45) return passa(g);
    const r = time(g.l).filter(o => o.s === "M" || o.s === "A").sort((a, b) => a.id % 7 - b.id % 7)[Math.floor(sorte() * 3)]; if (!r) return passa(g);
    const px = lim(r.x, 6, W - 6), pz = lim(r.z, 5, H - 5), d = dist(px, pz, bola.x, bola.z); contas.passes++; contas.lancamentos++; manda(g, {tipo: "lanca", para: r, px, py: RB, pz, dur: lim(0.35 + d / 36, 0.7, 1.7), alto: lim(d * 0.17, 3, 8)});
  };

  /** quem estava com a bola (ou ia recebê-la) saiu do jogo: ela fica onde está, e o companheiro mais perto vai buscar */
  const busca = () => {
    const [g] = pertoDe(posse, bola.x, bola.z, true);
    fase = g && {tipo: "voo", v: {tipo: "rebote", de: null, para: g, x: bola.x, y: bola.y, z: bola.z, px: bola.x, py: RB, pz: bola.z, t, dur: Math.max(0.3, dist(g.x, g.z, bola.x, bola.z) / PIQUE), alto: 0}};
  };
  /** o quadro do motor. corte: todos já aparecem no lugar */
  const quadro = (q: QuadroVivo, corte: boolean) => {
    const vem = new Set<Id>(), novos: Atleta[] = [], foram: Atleta[] = [];
    for (const n of q.jog) {
      vem.add(n.id); let g = gente.get(n.id); const tt = q.tatica[n.id] ?? {com: [n.x, n.y] as [number, number], sem: [n.x, n.y] as [number, number]};
      if (g && (g.s === "G") !== (n.s === "G")) { foram.push(g); gente.delete(n.id); const {x, z} = g; g = undefined; novos.push(entra(n, x, z)); g = gente.get(n.id)!; }
      if (!g) { g = corte ? entra(n, n.x, n.y) : entra(n, W / 2 + (novos.length + 1) * 2.2, 0.8); novos.push(g); }
      g.s = n.s; g.marca = n.marca ?? ""; g.com = tt.com; g.sem = tt.sem;
      if (corte) { g.x = g.ax = n.x; g.z = g.az = n.y; g.vx = g.vz = 0; g.acao = null; g.arranca = 0; g.dir = Math.atan2(frente(n.l), 0); }
    }
    for (const g of [...gente.values()]) if (!vem.has(g.id)) { gente.delete(g.id); foram.push(g); }
    quer = q.posse; sugerido = q.bola.dono;
    for (const l of ["h", "a"] as const) { const [f, a] = q.chutes[l], [f0, a0] = vistos?.[l] ?? [f, a]; if (corte) chute[l] = null; else if (f > f0) chute[l] = !!chute[l] || a > a0; }
    vistos = {h: [...q.chutes.h], a: [...q.chutes.a]};
    if (corte || !fase) {
      for (const g of gente.values()) g.acao = null;
      posse = q.posse; desde = t; ataque = 0; ultimo = null; bola.y = RB; fase = null;
      const dono = (q.bola.dono != null && gente.get(q.bola.dono)) || pertoDe(q.posse, q.bola.x, q.bola.y)[0], gl = goleiro(outro(posse));
      if (dono && q.lance[0] === "s") { bola.x = q.bola.x; bola.z = q.bola.y; fase = {tipo: "saida", dono, ate: t + 0.4}; dono.dir = Math.atan2(bola.x - dono.x, bola.z - dono.z); }
      // a volta de uma chance: a bola está com o goleiro, que sai jogando
      else if (gl && corte && q.lance[0] === "m") { posse = gl.l; [bola.x, bola.z] = noPe(gl); fase = {tipo: "pe", dono: gl, quica: 0, ate: t + 0.5}; }
      else if (dono) { [bola.x, bola.z] = noPe(dono); fase = {tipo: "pe", dono, quica: 0, ate: t + 0.35}; }
    } else if ("dono" in fase && !gente.has(fase.dono.id)) busca();
    lance = q.lance; return {novos, foram};
  };
  const entra = (n: NoCampo, x: number, z: number): Atleta => { const g: Atleta = {id: n.id, l: n.l, s: n.s, marca: "", com: [n.x, n.y], sem: [n.x, n.y], x, z, vx: 0, vz: 0, dir: Math.atan2(frente(n.l), 0), fase: n.id * 1.7 % 6.28, ax: x, az: z, rapido: TROTE, arranca: 0, acao: null}; gente.set(n.id, g); return g; };
  return {gente, bola, contas, quadro, defesa,
    /** anda dt segundos, em passos curtos */
    passo(dt: number) { const n = Math.max(1, Math.ceil(dt / 0.0175)), h = dt / n; for (let i = 0; i < n; i++) { t += h; sobra += h * ((posse === "h" ? 1 : 0) - (quer === "h" ? 1 : 0)); alvos(); corre(h); rola(h); } },
    get tempo() { return t; }, get posse() { return posse; }, get lance() { return lance; },
    /** a bola está perto do gol (ou a caminho dele): para a câmera */
    get perigo() { return (chute[posse] !== null && avanco(posse, bola.x) > 62) || (fase?.tipo === "voo" && fase.v.tipo === "chute") || fase?.tipo === "fora" || fase?.tipo === "maos"; },
    get fase() { return fase?.tipo ?? null; },
    /** quem está com a bola: até ela sair do pé, quem vai passar; no ar, quem vai receber */
    get dono(): Atleta | null { return !fase || fase.tipo === "fora" ? null : fase.tipo === "voo" ? fase.v.para : fase.dono; }
  };
}
export type JogoDoCampo = ReturnType<typeof criarJogo>;
