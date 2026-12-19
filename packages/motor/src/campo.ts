// O campinho ao vivo: onde estão os jogadores e a bola num minuto do seu jogo. O motor não simula posições nem passes, então
// isto é uma encenação fiel aos números do jogo: quem está em campo (formação, trocas, expulsões), quem tem a posse e quem
// pressiona, a estratégia de cada time, as finalizações e os lances do minuto. É sempre o mesmo quadro para o mesmo minuto
// da mesma partida (sorteado pela semente dela) e não vai para o jogo salvo. A versão web e o app desenham a partir daqui.
import type {Id, Jogo, Lado, Partida, Setor} from "./tipos.ts";
import {papel} from "./engine/partida.ts";
import {estDe} from "./engine/estrategia.ts";
import {semente} from "./narrador.ts";

/** medidas do campinho: o campo inteiro, deitado; o mandante defende a esquerda (x = 0) e ataca para a direita */
export const CAMPINHO = {larg: 100, alt: 64, area: [16.5, 40.3] as const, pequena: [5.5, 18.3] as const, gol: 7.3, marca: 11, raio: 9.15} as const;

/** um jogador no campinho: x e y no campo, o setor (G, D, M, A) e a marca de um lance recente */
export interface NoCampo {
  id: Id;
  l: Lado;
  s: Setor;
  x: number;
  y: number;
  /** lance dos últimos minutos: amarelo, vermelho (antes de sair), lesão ou "entrou" (troca) */
  marca?: "am" | "vm" | "les" | "ent";
}
export interface QuadroCampo {
  jog: NoCampo[];
  /** a bola: onde está e quem está com ela (null: em disputa ou na rede) */
  bola: {x: number; y: number; dono: Id | null};
  /** o time que tem a bola neste minuto */
  posse: Lado;
  /** a bola está perto da área: finalização, chance ou gol neste minuto */
  ataque: boolean;
  /** a jogada deste quadro: a mesma nos minutos de uma jogada (LANCE minutos), única num minuto de gol ou chance. A tela
   *  só move os jogadores e a bola quando ela muda */
  lance: string;
}

// onde cada linha fica, de trás para a frente, no campo do mandante (x de 0 a 100)
const LINHA: Record<Setor, number> = {G: 4.5, D: 22, M: 40, A: 55};
// quanto cada linha anda com a pressão: a defesa sobe menos que o ataque
const ANDA: Record<Setor, number> = {G: 3, D: 15, M: 18, A: 16};
// a estratégia empurra o time: ataque total sobe, retranca recua
const EMPURRA: Record<string, number> = {ataque: 6, retranca: -7, posse: 2, equilibrado: 0};
// a linha de ataque com 1 ou 2: a distância do meio até o atacante mais aberto
const MEIA_ATAQUE: Record<number, number> = {1: 0, 2: 9};
/** quantos minutos dura uma jogada no campinho: a bola troca de pé uma vez nesse tempo */
export const LANCE = 2;
const sorteio = (...xs: (string | number)[]) => semente(...xs) % 10000 / 10000;
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const arred = (v: number) => Math.round(v * 10) / 10;

/** os lances recentes de cada jogador (até 3 minutos atrás), para marcar no campinho */
function marcas(P: Partida, m: number): Map<Id, NoCampo["marca"]> {
  const r = new Map<Id, NoCampo["marca"]>();
  for (const [mm, t, id] of P.ev) if (mm <= m && m - mm < 3) {
    if (t === "am" || t === "les") r.set(id, t);
    else if (t === "vm") r.set(id, "vm");
    else if (t === "sub") r.set(id, "ent");
  }
  return r;
}

const outro = (l: Lado): Lado => l === "h" ? "a" : "h";
/** quem dá a saída de bola no minuto m (null: o minuto não é de saída): no 0, antes do apito inicial, o time sorteado pela
 *  partida; no 45, o intervalo, o outro, para o 2º tempo (mesmo com gol aos 45'); num minuto com gol, quem sofreu o último */
export function saidaDeBola(P: Pick<Partida, "h" | "a" | "ev">, m: number): Lado | null {
  const s1: Lado = sorteio(P.h, P.a, "saida") < 0.5 ? "h" : "a";
  if (m === 0) return s1;
  if (m === 45) return outro(s1);
  const gol = P.ev.filter(e => e[0] === m && e[1] === "gol").pop();
  return gol ? outro(gol[3]) : null;
}

// um time na formação: as linhas (G, D, M, A) pelo papel de cada um, adiantadas pela força (de -1 a 1,2) e pela estratégia,
// espalhadas na largura com uma folga sorteada; o visitante joga espelhado
function formar(G: Jogo, P: Partida, l: Lado, forca: number, empurra: number, sd: (...xs: (string | number)[]) => number, mk: Map<Id, NoCampo["marca"]>, jog: NoCampo[]) {
  const L = P.L[l], por: Record<Setor, Id[]> = {G: [], D: [], M: [], A: []};
  // a ordem da lista (titulares primeiro, quem entrou no lugar de quem saiu) mantém cada um na sua faixa do campo
  for (const id of L.on) por[papel(G, L, id)].push(id);
  for (const s of ["G", "D", "M", "A"] as const) {
    const ids = por[s], n = ids.length;
    ids.forEach((id, j) => {
      const base = LINHA[s] + (s === "G" ? 0 : ANDA[s] * entre(forca, -1, 1.2) + empurra);
      // espalhados na largura; quem é único na linha fica no meio, com uma folga para o lado. No ataque, a dupla fica perto do
      // meio e o centroavante sozinho, bem no meio; com 3 ou mais, os pontas abertos
      const meia = s === "A" && n <= 2 ? MEIA_ATAQUE[n] : 26, central = s === "A" && n <= 2;
      const y0 = n === 1 ? 32 : 32 - meia + (2 * meia / (n - 1)) * j, ox = (sd(id, "x") - 0.5) * (s === "G" ? 1.5 : 5), oy = (sd(id, "y") - 0.5) * (s === "G" ? 4 : central ? 3 : 7);
      let x = base + ox, y = y0 + oy;
      if (s !== "G") x = entre(x, 8, 88); else x = entre(x, 1.5, 12);
      x = l === "h" ? x : 100 - x; y = l === "h" ? y : 64 - y;
      jog.push({id, l, s, x: arred(entre(x, 1, 99)), y: arred(entre(y, 2, 62)), ...(mk.get(id) ? {marca: mk.get(id)} : {})});
    });
  }
}
// quem foi expulso ainda aparece um minuto, com o cartão, na lateral, antes de sair
function expulsos(G: Jogo, P: Partida, m: number, jog: NoCampo[]) {
  for (const [mm, t, id, l] of P.ev) if (t === "vm" && mm === m && !jog.some(j => j.id === id)) {
    const s = G.P[id].s, x = l === "h" ? LINHA[s] + 6 : 94 - LINHA[s];
    jog.push({id, l, s, x: arred(x), y: l === "h" ? 63 : 1, marca: "vm"});
  }
}

/** a saída de bola do time l no minuto m: cada time no seu lado, a bola na marca do meio-campo com dois jogadores do time
 *  da saída (atacantes, senão meias, senão defensores) e o outro time fora do círculo central */
function quadroDaSaida(G: Jogo, P: Partida, m: number, l: Lado): QuadroCampo {
  const lance = `s${m}`, sd = (...xs: (string | number)[]) => sorteio(P.h, P.a, "campo", lance, ...xs), mk = marcas(P, m), jog: NoCampo[] = [];
  for (const t of ["h", "a"] as const) formar(G, P, t, -0.3, 0, sd, mk, jog);
  const R = CAMPINHO.raio + 1, meio = CAMPINHO.alt / 2;
  for (const j of jog) {
    j.x = j.l === "h" ? Math.min(j.x, 47.5) : Math.max(j.x, 52.5);
    const dy = j.y - meio;
    if (j.l !== l && Math.hypot(j.x - 50, dy) < R) j.x = arred(50 + (j.l === "h" ? -1 : 1) * Math.sqrt(R * R - dy * dy));
  }
  // os dois da saída: primeiro quem joga mais à frente, e entre eles quem está mais perto do meio
  const ordem: Record<Setor, number> = {A: 0, M: 1, D: 2, G: 3}, lado = l === "h" ? -1 : 1;
  const [k1, k2] = jog.filter(j => j.l === l && j.s !== "G").sort((a, b) => ordem[a.s] - ordem[b.s] || Math.abs(a.y - meio) - Math.abs(b.y - meio));
  if (k1) { k1.x = 50 + lado * 1.4; k1.y = meio + 0.8; }
  // o segundo fica atrás e acima, longe do nome de quem está com a bola (escrito embaixo dele)
  if (k2) { k2.x = 50 + lado * 4; k2.y = meio - 6.5; }
  expulsos(G, P, m, jog);
  return {jog, bola: {x: 50, y: meio, dono: k1?.id ?? null}, posse: l, ataque: false, lance};
}

/** o campinho no minuto m do seu jogo (o minuto que acabou de passar). No minuto de saída de bola (o 0, o 45 e um minuto
 *  com gol), a saída; nos dois minutos seguintes, a bola é de quem deu a saída */
export function quadroDoCampo(G: Jogo, P: Partida, m: number): QuadroCampo {
  const saida = saidaDeBola(P, m); if (saida) return quadroDaSaida(G, P, m, saida);
  // os sorteios valem para a jogada inteira (LANCE minutos); um gol ou uma chance tem a sua, e a jogada que sai do meio
  // depois de uma saída de bola também
  const doMinuto = P.ev.filter(e => e[0] === m && e[1] === "gol"), chance = (P.ch || []).filter(c => c[0] === m);
  const ks = [m - 1, m - 2].find(k => k >= 0 && saidaDeBola(P, k)) ?? -1, depois = ks >= 0 && !doMinuto.length && !chance.length ? saidaDeBola(P, ks) : null;
  const lance = doMinuto.length || chance.length ? `m${m}` : depois ? `p${ks + 1}` : `t${Math.ceil(m / LANCE)}`;
  const sd = (...xs: (string | number)[]) => sorteio(P.h, P.a, "campo", lance, ...xs);
  // pressão: a posse dos últimos minutos (0,5 é equilíbrio); quem tem mais, joga mais adiantado
  const pr = P.st?.pr ?? 0.5;
  // quem tem a bola neste minuto: sorteio pela posse recente; um gol, uma chance ou uma finalização decidem, e logo depois
  // da saída de bola, quem deu a saída
  const posse: Lado = doMinuto.length ? doMinuto[doMinuto.length - 1][3] : chance.length ? chance[chance.length - 1][1] : depois ?? (sd("posse") < pr ? "h" : "a");
  const ataque = doMinuto.length > 0 || chance.length > 0 || (!depois && sd("chute") < 0.18);
  const mk = marcas(P, m), jog: NoCampo[] = [];
  // quanto cada time está adiantado: pressão (de -1 a 1), a estratégia e a posse do minuto
  for (const l of ["h", "a"] as const) formar(G, P, l, (l === "h" ? pr - 0.5 : 0.5 - pr) * 2 + (posse === l ? 0.35 : -0.35) + (posse === l && ataque ? 0.4 : 0), EMPURRA[estDe(P.L[l])] ?? 0, sd, mk, jog);
  expulsos(G, P, m, jog);
  // a bola: com quem marcou ou finalizou; senão, com alguém do time que tem a posse (mais com o meio e o ataque)
  const meus = jog.filter(j => j.l === posse && j.s !== "G" && P.L[posse].on.includes(j.id));
  let dono: Id | null = doMinuto.length ? doMinuto[doMinuto.length - 1][2] : chance.length ? chance[chance.length - 1][3] : null;
  if (dono == null || !meus.some(j => j.id === dono)) {
    const peso = (j: NoCampo) => ({G: 0, D: 1, M: 2.2, A: ataque ? 3 : 1.6})[j.s];
    const tot = meus.reduce((t, j) => t + peso(j), 0); let r = sd("dono") * tot;
    dono = meus.find(j => (r -= peso(j)) < 0)?.id ?? meus[0]?.id ?? null;
  }
  const d = jog.find(j => j.id === dono), frente = posse === "h" ? 1 : -1;
  // no ataque, quem está com a bola chega perto da área
  if (d && ataque) { d.x = arred(posse === "h" ? Math.max(d.x, 76 + sd("area") * 8) : Math.min(d.x, 24 - sd("area") * 8)); d.y = arred(20 + sd("ay") * 24); }
  const bola = d ? {x: arred(entre(d.x + frente * 2.2, 0.5, 99.5)), y: arred(d.y + 1.2), dono} : {x: 50, y: 32, dono: null};
  return {jog, bola, posse, ataque, lance};
}
