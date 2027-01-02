// O campinho ao vivo: onde estão os jogadores e a bola num minuto do seu jogo. O motor não simula posições nem passes, então
// isto é uma encenação fiel aos números do jogo: quem está em campo (formação, trocas, expulsões), quem tem a posse e quem
// pressiona, a estratégia de cada time, as finalizações e os lances do minuto. É sempre o mesmo quadro para o mesmo minuto
// da mesma partida (sorteado pela semente dela) e não vai para o jogo salvo. A versão web e o app desenham a partir daqui.
import type {Estrategia, Id, Jogo, Lado, Partida, Setor} from "./tipos.ts";
import {papel} from "./engine/partida.ts";
import {estDe} from "./engine/estrategia.ts";
import {semente, type JeitoDoCaso} from "./narrador.ts";
import type {Inicio} from "./replay.ts";
import type {Volta} from "./aovivo.ts";

/** medidas do campinho: o campo inteiro, deitado; o mandante defende a esquerda (x = 0) e ataca para a direita. 100 são 105 m: as marcas
 *  (16,5 m de área, 11 m do pênalti, 9,15 m de raio) têm o tamanho delas nessa escala, a mesma dos roteiros */
export const CAMPINHO = {larg: 100, alt: 64, area: [15.7, 38.4] as const, pequena: [5.24, 17.45] as const, gol: 6.97, marca: 10.4, raio: 8.7} as const;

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
  /** os times já trocaram de lado (do intervalo em diante). As posições não mudam: o mandante ataca sempre para x = 100, e quem
   *  desenha gira o campo (comoSeVe; em 3D, a câmera) */
  virado?: boolean;
}
/** o quadro como ele aparece na tela, visto de cima: depois do intervalo, com os times no outro lado */
export const comoSeVe = (q: QuadroCampo): QuadroCampo => !q.virado ? q : {...q, jog: q.jog.map(j => ({...j, x: arred(CAMPINHO.larg - j.x), y: arred(CAMPINHO.alt - j.y)})), bola: {...q.bola, x: arred(CAMPINHO.larg - q.bola.x), y: arred(CAMPINHO.alt - q.bola.y)}};

/** o que a cena em 3D recebe: o quadro e o que ela precisa para fazer as jogadas entre um quadro e outro */
export interface QuadroVivo extends QuadroCampo {
  /** o lugar de cada um no time com a bola no meio do campo: quando o time a tem (com) e quando não a tem (sem). Muda aos
   *  poucos, com a pressão, a estratégia e as trocas */
  tatica: Record<Id, {com: [number, number]; sem: [number, number]}>;
  /** as finalizações de cada time até aqui que não viraram gol nem pênalti, e quantas delas foram no gol: a cena mostra as novas */
  chutes: Record<Lado, [total: number, noGol: number]>;
  /** a estratégia de cada time neste minuto: muda o jeito de jogar */
  est: Record<Lado, Estrategia>;
  /** quem joga mais e quem joga menos do que a média dos que estão em campo (-1 a 1): os melhores recebem e driblam mais */
  nivel: Record<Id, number>;
}

// onde cada linha fica, de trás para a frente, no campo do mandante (x de 0 a 100)
const LINHA: Record<Setor, number> = {G: 4.5, D: 22, M: 40, A: 55};
// quanto cada linha anda com a pressão: a defesa sobe menos que o ataque
const ANDA: Record<Setor, number> = {G: 3, D: 15, M: 18, A: 16};
// a estratégia empurra o time: ataque total sobe, retranca recua
const EMPURRA: Record<string, number> = {ataque: 6, retranca: -7, posse: 2, equilibrado: 0};
// cada linha pelo número de jogadores nela: onde cada um fica na largura (a partir do meio do campo) e quanto vai à frente
// (+) ou fica atrás (-) da linha. Defesa: com 4, os laterais abertos e um pouco à frente e a dupla de zagueiros por
// dentro; com 3, os três zagueiros por dentro; com 5, os alas abertos e mais à frente. Meio: em dupla, por dentro; com 3, o
// volante um pouco atrás; com 4, os meias abertos; com 5, os alas abertos e o volante atrás. Ataque: a dupla perto do
// meio, o centroavante sozinho bem no meio e, com 3, os pontas abertos. Com mais gente na linha, espalhados de ponta a ponta
type Faixa = readonly [number, number];
const FAIXAS: Record<"D" | "M" | "A", Record<number, readonly Faixa[]>> = {
  D: {1: [[0, 0]], 2: [[-7, 0], [7, 0]], 3: [[-14, 0], [0, -1], [14, 0]], 4: [[-24, 2], [-8, 0], [8, 0], [24, 2]], 5: [[-26, 4], [-12, 0], [0, -1], [12, 0], [26, 4]]},
  M: {1: [[0, 0]], 2: [[-7, 0], [7, 0]], 3: [[-12, 1.5], [0, -2], [12, 1.5]], 4: [[-22, 2], [-7, 0], [7, 0], [22, 2]], 5: [[-24, 2], [-11, 0.5], [0, -3], [11, 0.5], [24, 2]]},
  A: {1: [[0, 0]], 2: [[-9, 0], [9, 0]], 3: [[-26, -1.5], [0, 0], [26, -1.5]]}
};
const faixa = (s: "D" | "M" | "A", n: number, j: number): Faixa => FAIXAS[s][n]?.[j] ?? [-26 + (52 / (n - 1)) * j, 0];
/** a situação de um time no quadro: com a bola, sem ela ou parado (saída de bola) */
type Situacao = "posse" | "sem" | "neutro";
// com a bola, o time abre o campo e os laterais e alas sobem; sem ela, a defesa e o meio fecham por dentro e eles recuam
const ABRE: Record<Situacao, number> = {posse: 1.08, sem: 0.8, neutro: 1};
const SOBE: Record<Situacao, number> = {posse: 1, sem: -0.5, neutro: 0};
// a estratégia também: a retranca fecha ainda mais, o ataque total abre
const LARGURA: Record<string, number> = {retranca: 0.9, ataque: 1.05, posse: 1.03, equilibrado: 1};
// quem perde no fim do jogo se lança (as linhas sobem); quem ganha no fim segura o resultado (recua)
const FIM_PERDE = 70, FIM_GANHA = 80, LANCA = 4, SEGURA = -4;
// sem a bola, a defesa e o meio deslizam para o lado da bola (o goleiro, um pouco); os atacantes ficam esperando o contra-ataque
const DESLIZA: Record<Setor, number> = {G: 0.12, D: 0.3, M: 0.3, A: 0};
/** quanto cada setor anda com a bola, a partir do lugar dele com ela no meio do campo: no comprimento (sobe) e na largura, com
 *  a bola (abre) e sem ela (fecha) */
export const COM_A_BOLA = {sobe: {G: 0.05, D: 0.46, M: 0.52, A: 0.36}, abre: {G: 0, D: 0.2, M: 0.24, A: 0.12}, fecha: {G: 0, D: 0.36, M: 0.4, A: 0.15}} as const;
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
// cada uma na largura pelo número de jogadores nela e pela situação do time (abre: o quanto a defesa e o meio abrem), com uma
// folga sorteada; o visitante joga espelhado
function formar(G: Jogo, P: Partida, l: Lado, forca: number, empurra: number, sit: Situacao, abre: number, sd: (...xs: (string | number)[]) => number, mk: Map<Id, NoCampo["marca"]>, jog: NoCampo[]) {
  const L = P.L[l], por: Record<Setor, Id[]> = {G: [], D: [], M: [], A: []};
  // a ordem da lista (titulares primeiro, quem entrou no lugar de quem saiu) mantém cada um na sua faixa do campo
  for (const id of L.on) por[papel(G, L, id)].push(id);
  for (const s of ["G", "D", "M", "A"] as const) {
    const ids = por[s], n = ids.length;
    ids.forEach((id, j) => {
      const base = LINHA[s] + (s === "G" ? 0 : ANDA[s] * entre(forca, -1, 1.2) + empurra);
      // na largura: a faixa da linha; na defesa e no meio, os abertos (laterais, alas, meias pelos lados) sobem com a bola
      // e recuam sem ela. A folga é menor no ataque com 1 ou 2, para a dupla e o centroavante não escaparem do meio
      const [fy, fx] = s === "G" ? [0, 0] : faixa(s, n, j), aberto = s !== "A" && Math.abs(fy) >= 20;
      const dy = s === "D" || s === "M" ? fy * abre : fy, dx = fx + (aberto ? SOBE[sit] * (s === "D" ? 4 : 2) : 0);
      const ox = (sd(id, "x") - 0.5) * (s === "G" ? 1.5 : 5), oy = (sd(id, "y") - 0.5) * (s === "G" ? 4 : s === "A" && n <= 2 ? 3 : 5);
      let x = base + dx + ox, y = 32 + dy + oy;
      if (s !== "G") x = entre(x, 8, 88); else x = entre(x, 1.5, 12);
      x = l === "h" ? x : 100 - x; y = l === "h" ? y : 64 - y;
      jog.push({id, l, s, x: arred(entre(x, 1, 99)), y: arred(entre(y, 2, 62)), ...(mk.get(id) ? {marca: mk.get(id)} : {})});
    });
  }
}
/** o lugar de cada um na formação, no campo do mandante, só pela posição e pela ordem na lista (ids: os do time em campo): é
 *  sempre o mesmo, seja qual for o momento da partida */
export function formacaoDe(G: Jogo, ids: readonly Id[]): Map<Id, [x: number, y: number]> {
  const r = new Map<Id, [number, number]>();
  for (const s of ["G", "D", "M", "A"] as const) ids.filter(id => G.P[id].s === s).forEach((id, j, {length: n}) => { const [fy, fx] = s === "G" ? [0, 0] : faixa(s, n, j); r.set(id, [LINHA[s] + ANDA[s] * 0.35 + fx, CAMPINHO.alt / 2 + fy]); });
  return r;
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
  for (const t of ["h", "a"] as const) formar(G, P, t, -0.3, 0, "neutro", 1, sd, mk, jog);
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
export function quadroDoCampo(G: Jogo, P: Partida, m: number): QuadroCampo { const q = quadroDoMinuto(G, P, m); return m >= 45 ? {...q, virado: true} : q; }
function quadroDoMinuto(G: Jogo, P: Partida, m: number): QuadroCampo {
  const saida = saidaDeBola(P, m); if (saida) return quadroDaSaida(G, P, m, saida);
  // os sorteios valem para a jogada inteira (LANCE minutos); um gol ou uma chance tem a sua, e a jogada que sai do meio
  // depois de uma saída de bola também
  const doMinuto = P.ev.filter(e => e[0] === m && e[1] === "gol"), chance = (P.ch || []).filter(c => c[0] === m);
  // (com uma chance no meio, a jogada que saiu do meio do campo já acabou: o jogo não volta para lá)
  const ks = [m - 1, m - 2].find(k => k >= 0 && saidaDeBola(P, k) && !(k < m - 1 && (P.ch || []).some(c => c[0] === m - 1))) ?? -1, depois = ks >= 0 && !doMinuto.length && !chance.length ? saidaDeBola(P, ks) : null;
  const lance = doMinuto.length || chance.length ? `m${m}` : depois ? `p${ks + 1}` : `t${Math.ceil(m / LANCE)}`;
  const sd = (...xs: (string | number)[]) => sorteio(P.h, P.a, "campo", lance, ...xs);
  // pressão: a posse dos últimos minutos (0,5 é equilíbrio); quem tem mais, joga mais adiantado
  const pr = P.st?.pr ?? 0.5;
  // quem tem a bola neste minuto: sorteio pela posse recente; um gol, uma chance ou uma finalização decidem, e logo depois
  // da saída de bola, quem deu a saída
  const posse: Lado = doMinuto.length ? doMinuto[doMinuto.length - 1][3] : chance.length ? chance[chance.length - 1][1] : depois ?? (sd("posse") < pr ? "h" : "a");
  const ataque = doMinuto.length > 0 || chance.length > 0 || (!depois && sd("chute") < 0.18);
  const mk = marcas(P, m), jog: NoCampo[] = [];
  // o placar até este minuto: no fim do jogo, quem perde se lança e quem ganha segura
  const gols = {h: 0, a: 0}; for (const e of P.ev) if (e[1] === "gol" && e[0] <= m) gols[e[3]]++;
  const fim = (l: Lado) => { const d = gols[l] - gols[outro(l)]; return d < 0 && m >= FIM_PERDE ? LANCA : d > 0 && m >= FIM_GANHA ? SEGURA : 0; };
  // quanto cada time está adiantado: pressão (de -1 a 1), a estratégia, a posse do minuto e o placar no fim do jogo; e quanto
  // abre na largura: com a bola ou sem ela, e a estratégia
  for (const l of ["h", "a"] as const) {
    const est = estDe(P.L[l]), sit: Situacao = posse === l ? "posse" : "sem";
    formar(G, P, l, (l === "h" ? pr - 0.5 : 0.5 - pr) * 2 + (posse === l ? 0.35 : -0.35) + (posse === l && ataque ? 0.4 : 0), (EMPURRA[est] ?? 0) + fim(l), sit, ABRE[sit] * (LARGURA[est] ?? 1), sd, mk, jog);
  }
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
  // sem a bola, o time desliza para o lado em que ela está
  for (const j of jog) if (j.l !== posse && j.marca !== "vm") j.y = arred(entre(j.y + (bola.y - CAMPINHO.alt / 2) * DESLIZA[j.s], 2, 62));
  return {jog, bola, posse, ataque, lance};
}
/** o lugar de cada um no time com a bola no meio do campo: quando o time a tem (com) e quando não a tem (sem) */
export function taticaDe(G: Jogo, P: Partida): QuadroVivo["tatica"] {
  const pr = P.st?.pr ?? 0.5, sd = (...xs: (string | number)[]) => sorteio(P.h, P.a, "tatica", ...xs), mk = new Map<Id, NoCampo["marca"]>(), r: QuadroVivo["tatica"] = {};
  for (const l of ["h", "a"] as const) {
    const est = estDe(P.L[l]), f = (l === "h" ? pr - 0.5 : 0.5 - pr) * 2, larg = LARGURA[est] ?? 1, com: NoCampo[] = [], sem: NoCampo[] = [];
    formar(G, P, l, f + 0.35, EMPURRA[est] ?? 0, "posse", ABRE.posse * larg, sd, mk, com); formar(G, P, l, f - 0.35, EMPURRA[est] ?? 0, "sem", ABRE.sem * larg, sd, mk, sem);
    com.forEach((j, i) => { r[j.id] = {com: [j.x, j.y], sem: [sem[i].x, sem[i].y]}; });
  }
  return r;
}
/** o quadro q com o que a cena em 3D precisa para encenar as jogadas */
export function quadroVivo(G: Jogo, P: Partida, q: QuadroCampo): QuadroVivo {
  const chutes = {} as QuadroVivo["chutes"];
  for (const l of ["h", "a"] as const) {
    // as finalizações das estatísticas, sem os gols e os pênaltis perdidos, que têm a cena deles
    const st = P.st?.[l]; let fin = st?.fin ?? 0, alvo = st?.alvo ?? 0;
    for (const e of P.ev) if (e[3] === l) { if (e[1] === "gol") { fin--; alvo--; } else if (e[1] === "pp") { fin--; if (e[5] === "def") alvo--; } }
    chutes[l] = [fin, alvo];
  }
  const l = q.jog.filter(j => j.s !== "G"), media = l.reduce((t, j) => t + G.P[j.id].f, 0) / (l.length || 1), nivel: QuadroVivo["nivel"] = {};
  for (const j of q.jog) nivel[j.id] = entre((G.P[j.id].f - media) / 8, -1, 1);
  return {...q, tatica: taticaDe(G, P), chutes, est: {h: estDe(P.L.h), a: estDe(P.L.a)}, nivel};
}
/** o quadro do minuto m logo depois da cena de um lance dele que não foi gol: a bola fica com quem a cena mostrou, o goleiro na
 *  defesa e no tiro de meta, e um defensor na bola que bateu na trave ou foi tirada em cima da linha. Sem lance, o do minuto */
export function quadroDepois(G: Jogo, P: Partida, m: number): QuadroCampo {
  const q = quadroDoCampo(G, P, m); if (q.lance[0] === "s") return q;
  let ord = -1, l: Lado = "h", tipo = "";
  for (const c of P.ch || []) if (c[0] === m && c[5] > ord) [ord, l, tipo] = [c[5], c[1], c[2]];
  P.ev.forEach((e, i) => { if (e[0] === m && e[1] === "pp" && i + 1 > ord) [ord, l, tipo] = [i + 1, e[3], e[5] ?? "fora"]; });
  if (ord < 0) return q;
  const o = outro(l), f = o === "h" ? 1 : -1, fundo = o === "h" ? 0 : 100, meio = CAMPINHO.alt / 2, X = (j: NoCampo) => Math.abs(j.x - fundo), dele = q.jog.filter(j => j.l === o && j.marca !== "vm");
  const j = (tipo === "trave" || tipo === "linha" ? dele.filter(j => j.s === "D").sort((a, b) => X(a) + Math.abs(a.y - meio) * 0.5 - X(b) - Math.abs(b.y - meio) * 0.5)[0] : null) ?? dele.find(j => j.s === "G") ?? null; if (!j) return q;
  // o defensor tirou a bola de dentro da área
  if (j.s !== "G") { j.x = arred(fundo + f * Math.min(X(j), 12)); j.y = arred(entre(j.y, meio - 9, meio + 9)); }
  return {...q, bola: {x: arred(j.x + f * 1.4), y: arred(j.y + 0.6), dono: j.id}, posse: o, ataque: false};
}
/** antes da cena de um lance, o jogo vai até o começo dela em até isto (ms de bola rolando: na tela, menos, conforme o ritmo) */
export const DEIXA_MS = 3360;
/** no pênalti, a deixa vai até a falta; e, da falta até o lance começar (o apito e a corrida do batedor), passa isto: o árbitro aponta a marca,
 *  todos saem da área e a bola é posta nela. Com a corrida, uns 12 s de tela em 1x, da falta à batida */
export const PENALTI_MS = 12100;
/** na cobrança do pênalti, onde fica quem não bate nem está no gol: fora da área e da meia-lua, atrás da bola, quase todos na beira da área; dois
 *  zagueiros do time que cobra ficam mais atrás, com um atacante do outro. l: o time que cobra; jog: quem está em campo; fixos: quem já tem o
 *  lugar dele (os da cena) */
export function lugaresNoPenalti(l: Lado, jog: readonly NoCampo[], fixos: ReadonlyMap<Id, readonly [x: number, y: number]>): Map<Id, [number, number]> {
  const meio = CAMPINHO.alt / 2, X = (u: number) => l === "h" ? CAMPINHO.larg - u : u, U = (x: number) => l === "h" ? CAMPINHO.larg - x : x, {marca} = CAMPINHO, [fundo] = CAMPINHO.area, R = CAMPINHO.raio + 0.9, lugar = new Map<Id, [number, number]>(), ocupado: [number, number][] = [...fixos.values()].map(([x, y]) => [U(x), y - meio]);
  const livres = jog.filter(j => !fixos.has(j.id) && j.marca !== "vm"), atras = (lado: Lado, s: Setor, n: number) => livres.filter(j => j.l === lado && j.s === s).sort((a, b) => U(b.x) - U(a.x)).slice(0, n);
  const ficam = [...atras(l, "D", livres.filter(j => j.l === l && j.s === "D").length > 2 ? 2 : 1).map((j, i, t): [NoCampo, number, number] => [j, 47, t.length > 1 ? (i ? 1 : -1) * Math.sign(t[1].y - t[0].y || 1) * 8 : 0]), ...atras(outro(l), "A", 1).map((j): [NoCampo, number, number] => [j, 41, entre(j.y - meio, -9, 9)])];
  for (const j of livres) if (j.s === "G") lugar.set(j.id, [X(j.l === l ? 86 : 1), meio]); for (const [j, u, v] of ficam) lugar.set(j.id, [X(u), meio + v]);
  // as vagas: a beira da área, acompanhando a meia-lua, e mais uma fila atrás dela
  const vagas: [number, number][] = []; for (const fila of [0, 3.1]) for (let v = -18.2 + fila / 2; v <= 18.3; v += 2.6) { const r = R + fila, u0 = fundo + 1.1 + fila; vagas.push([Math.max(u0, Math.abs(v) < r ? marca + Math.sqrt(r * r - v * v) : 0), v]); }
  // (e ninguém fica no caminho de quem vem bater)
  const corridas = ocupado.filter(([u]) => u > marca + 1), livre = ([u, v]: [number, number]) => corridas.every(([a, b]) => { const k = entre(((u - marca) * (a - marca) + v * b) / ((a - marca) ** 2 + b * b), 0, 1); return Math.hypot(u - marca - (a - marca) * k, v - b * k) > 1.8; });
  const longe = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]), vem = livres.filter(j => !lugar.has(j.id)).map(j => ({j, p: [U(j.x), j.y - meio] as [number, number]})).sort((a, b) => a.p[0] - b.p[0]);
  for (const {j, p} of vem) { const v = vagas.filter(q => livre(q) && ocupado.every(o => longe(o, q) > 1.9)).sort((a, b) => longe(a, p) - longe(b, p))[0] ?? [fundo + 8, p[1]] as [number, number]; ocupado.push(v); lugar.set(j.id, [X(v[0]), meio + v[1]]); }
  return lugar;
}
/** a deixa no campo visto de cima, em etapas (parte: que parte dela cada uma dura): a bola e quem está na cena do lance vão para
 *  onde ela começa; os outros ficam no quadro q. Antes de um escanteio ou de um lateral, primeiro quem vai cobrar ataca por
 *  aquele lado, com um marcador na frente; daí a bola desvia nele e sai do campo. No pênalti, há a falta na área, todos saem dela, com a
 *  bola na marca, e o batedor toma distância */
export function quadrosDaDeixa(q: QuadroCampo, i: Inicio): {q: QuadroCampo; parte: number}[] {
  const onde = new Map(i.gente.map(g => [g.id, [g.x, g.y]])), f = i.l === "h" ? 1 : -1, meio = CAMPINHO.alt / 2, lado = Math.sign(i.bola[1] - meio) || 1;
  const faz = (x: number, y: number, dono: Id | null, lance: string): QuadroCampo => ({...q, jog: q.jog.map(j => { const g = onde.get(j.id); return g ? {...j, x: arred(entre(g[0], 1, 99)), y: arred(entre(g[1], 2, 62))} : j; }), bola: {x: arred(x), y: arred(y), dono}, posse: i.l, ataque: true, lance});
  if (i.parada === "pen") {
    const [fx, fy] = i.falta ?? i.bola, perto = (l: Lado) => q.jog.filter(j => j.l === l && j.s !== "G" && j.marca !== "vm" && j.id !== i.id).sort((a, b) => Math.hypot(a.x - fx, a.y - fy) - Math.hypot(b.x - fx, b.y - fy))[0], cai = perto(i.l), faz2 = perto(outro(i.l)), bate = i.id != null ? onde.get(i.id) : undefined, onde0 = new Map(onde);
    if (cai) onde.set(cai.id, [fx - f * 1.4, fy]); if (faz2) onde.set(faz2.id, [fx + f * 1.2, fy + 1.4]); const falta = {q: faz(fx, fy, cai?.id ?? null, "deixa"), parte: FALTA};
    onde.clear(); for (const [id, p] of onde0) onde.set(id, p); for (const [id, p] of lugaresNoPenalti(i.l, q.jog, onde0 as Map<Id, [number, number]>)) onde.set(id, p);
    if (i.id != null) onde.set(i.id, [i.bola[0] - f * 1.6, i.bola[1] + 0.5]); const sai = {q: faz(...i.bola, i.id, "deixa sai"), parte: (1 - FALTA) * 0.55}; if (i.id != null && bate) onde.set(i.id, bate);
    return [falta, sai, {q: faz(...i.bola, null, "deixa bate"), parte: (1 - FALTA) * 0.3}];
  }
  if (i.parada !== "esc" && i.parada !== "lat") return [{q: faz(entre(i.bola[0], 0.5, 99.5), entre(i.bola[1], 0.5, 63.5), i.parada ? null : i.id, "deixa"), parte: 1}];
  const esc = i.parada === "esc", x = esc ? 50 + f * 35 : i.bola[0], y = meio + lado * (esc ? 19 : 26), m = q.jog.filter(j => j.l !== i.l && j.s !== "G" && j.marca !== "vm").sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (m) onde.set(m.id, [x + f * 3.6, y - lado * (esc ? 1.2 : 0)]);
  const cobra = i.id != null ? onde.get(i.id) : undefined; if (cobra) onde.set(i.id!, [x, y]);
  const ataca = {q: faz(x + f * 1.4, y + 0.6, i.id, "deixa"), parte: 0.6}; if (cobra) onde.set(i.id!, cobra);
  return [ataca, {q: faz(esc ? 50 + f * 51.2 : x + f * 5, esc ? y + lado * 4 : meio + lado * (meio + 1.2), null, "deixa fora"), parte: 0.25}];
}
// que parte da deixa de um pênalti vai até a falta
const FALTA = DEIXA_MS / (DEIXA_MS + PENALTI_MS);
/** quanto dura, no campo visto de cima, a jogada até a falta de um caso (ms de bola rolando) */
export const CASO_DE_CIMA = 1700;
/** numa expulsão, até ele deixar o campo */
export const SAI_DE_CIMA = 2400;
/** e a preparação da cobrança, até ela ser batida */
export const COBRA_DE_CIMA = 1600;
/** o ponto mais perto de (x, y) fora da área do gol que o time l defende: dentro dela, a falta dele seria pênalti */
export function foraDaArea(l: Lado, x: number, y: number, folga = 1.2): [number, number] {
  const [fundo, larg] = CAMPINHO.area, u = l === "h" ? x : 100 - x, v = y - 32, du = fundo + folga - u, dv = larg / 2 + folga - Math.abs(v); if (du <= 0 || dv <= 0) return [x, y];
  return du <= dv ? [l === "h" ? x + du : x - du, y] : [x, 32 + (v < 0 ? -1 : 1) * (larg / 2 + folga)];
}
/** a altura de quem está do lado de fora da lateral dos bancos, no campo visto de cima */
const FORA_DE_CIMA = -1.8;
/** um cartão ou uma lesão no campo visto de cima: quem faz a falta e a bola vão até quem a sofre, no meio do caminho dos dois, fora
 *  da área de quem a faz; sem falta, a bola vai até quem é o dono do caso */
export function quadroDoCaso(q: QuadroCampo, c: {id: Id; jeito: JeitoDoCaso}): QuadroCampo {
  const o = q.jog.find(j => j.id === c.id); if (!o) return q;
  const f = o.l === "h" ? 1 : -1, longe = (a: {x: number; y: number}, b: {x: number; y: number}) => Math.hypot(a.x - b.x, a.y - b.y), dois = c.jeito !== "sozinho" && c.jeito !== "reclama" && c.jeito !== "cera" && c.jeito !== "simula";
  const v = dois ? q.jog.filter(j => j.l !== o.l && j.s !== "G" && j.marca !== "vm").sort((a, b) => longe(a, o) + longe(a, q.bola) * 0.5 - longe(b, o) - longe(b, q.bola) * 0.5)[0] : null;
  if (!v) return {...q, bola: {x: arred(entre(o.x + f * 1.4, 1, 99)), y: arred(entre(o.y + 0.6, 1, 63)), dono: o.id}, lance: `${q.lance} caso`};
  // o goleiro sai do gol, mas não vai longe
  const m = entre((o.x + v.x) / 2, 3, 97), perto = o.s !== "G" ? m : o.l === "h" ? Math.min(m, 18) : Math.max(m, 82), y0 = entre((o.y + v.y) / 2, 3, 61), [x, y] = c.jeito === "dividida" ? [perto, y0] : foraDaArea(o.l, perto, o.s === "G" ? entre(y0, 18, 46) : y0, 2);
  return {...q, jog: q.jog.map(j => j === o ? {...j, x: arred(x - f * 1.3), y: arred(y)} : j === v ? {...j, x: arred(x + f * 1.3), y: arred(y + 0.4)} : j), bola: {x: arred(x + f * 0.4), y: arred(entre(y + 1.6, 1, 63)), dono: c.jeito === "dividida" ? o.id : v.id}, lance: `${q.lance} caso`};
}
/** o quadro do caso c no minuto m: todos seguem onde estavam antes dele, mesmo com um a menos (T: a partida como a tela a conta, que diz
 *  quem está em campo e as marcas; quem entrou desde então vai para o lugar dele, e quem já tinha sido expulso no mesmo minuto segue fora) */
export function quadroNoCaso(G: Jogo, T: Partida, m: number, c: {id: Id; jeito: JeitoDoCaso; antes: Partida}): QuadroCampo {
  const q = quadroDoCaso(quadroDoCampo(G, c.antes, m), c), era = new Map(q.jog.map(j => [j.id, j]));
  return {...q, jog: quadroDoCampo(G, T, m).jog.map(j => { const e = era.get(j.id); return j.marca === "vm" && j.id !== c.id ? {...j, y: FORA_DE_CIMA} : e ? {...j, x: e.x, y: e.y} : j; })};
}
/** o expulso deixa o campo, no campo visto de cima (q: o quadro do caso): ele vai até o lado de fora da lateral dos bancos */
export const quadroDoExpulso = (q: QuadroCampo, c: {id: Id}): QuadroCampo => ({...q, jog: q.jog.map(j => j.id === c.id ? {...j, x: arred(j.x + entre((50 - j.x) * 0.3, -8, 8)), y: q.virado ? CAMPINHO.alt - FORA_DE_CIMA : FORA_DE_CIMA, marca: "vm"} : j), lance: `${q.lance} saida`});
/** a cobrança de depois do cartão, no campo visto de cima (q: o quadro do caso): a bola parada, quem vai bater atrás dela e os
 *  adversários a 9,15 m, na barreira se o gol está perto */
export function quadroDaCobranca(q: QuadroCampo, c: {id: Id; volta: Volta | null}): QuadroCampo {
  const o = q.jog.find(j => j.id === c.id); if (!o || !c.volta) return q;
  const l: Lado = c.volta === "meta" ? o.l : o.l === "h" ? "a" : "h", f = l === "h" ? 1 : -1, gol = l === "h" ? 100 : 0, longe = (a: {x: number; y: number}, x: number, y: number) => Math.hypot(a.x - x, a.y - y);
  const [bx, by] = c.volta === "meta" ? [l === "h" ? 5 : 95, 32 + (o.y < 32 ? -5 : 5)] : foraDaArea(o.l, entre(q.bola.x, 2, 98), entre(q.bola.y, 2, 62)), raio = CAMPINHO.raio + 0.4, D = longe({x: gol, y: 32}, bx, by) || 1, ux = (gol - bx) / D, uy = (32 - by) / D;
  const vivos = q.jog.filter(j => j.marca !== "vm"), deles = vivos.filter(j => j.l !== l && j.s !== "G"), bate = c.volta === "meta" && o.marca !== "vm" ? o : vivos.filter(j => j.l === l && j.s !== "G").sort((a, b) => longe(a, bx, by) + (a.s === "D" ? 3 : 0) - longe(b, bx, by) - (b.s === "D" ? 3 : 0))[0];
  const barreira = c.volta !== "meta" && D < 34 ? deles.sort((a, b) => longe(a, bx + ux * raio, by + uy * raio) - longe(b, bx + ux * raio, by + uy * raio)).slice(0, D < 26 ? 4 : 3) : [];
  const lugar = (j: NoCampo): [number, number] => {
    const i = barreira.indexOf(j); if (j === bate) return [bx - f * 1.7, by]; if (i >= 0) { const k = (i - (barreira.length - 1) / 2) * 2.3; return [bx + ux * raio - uy * k, by + uy * raio + ux * k]; }
    const d = longe(j, bx, by) || 1, pede = j.l === l ? 4 : raio; return d >= pede || j.s === "G" ? [j.x, j.y] : [bx + (j.x - bx) / d * pede, by + (j.y - by) / d * pede];
  };
  const fora = quadroDoExpulso(q, c).jog.find(j => j.id === c.id)!;
  return {...q, jog: q.jog.map(j => { if (j.marca === "vm") return j === o ? fora : j; const [x, y] = lugar(j); return {...j, x: arred(entre(x, 1, 99)), y: arred(entre(y, 1, 63))}; }), bola: {x: arred(bx), y: arred(by), dono: bate?.id ?? null}, lance: `${q.lance} cobranca`};
}
/** quando a tarja da bola parada aparece, no campo visto de cima (que parte da deixa já passou): na que sai do campo, já fora */
export const avisoDaDeixa = (i: Inicio): number => i.parada === "pen" ? FALTA * 1.05 : i.parada === "esc" || i.parada === "lat" ? 0.8 : 0.6;
/** o que a cena em 3D do campinho recebe no minuto m, na ordem (ela tem o ritmo dela e faz o caminho entre os quadros). era: a
 *  jogada que já está nela (null: nenhuma); voltou: a cena estava escondida por um replay. corte: todos aparecem no lugar, em
 *  vez de correr até ele (no começo, na saída de bola e na volta). seguiu: a chance perdida aconteceu nela mesma, e o jogo segue de onde
 *  todos estão */
export function quadrosDaCena(G: Jogo, P: Partida, m: number, era: string | null, voltou: boolean, seguiu = false): {q: QuadroVivo; corte: boolean}[] {
  if (seguiu && !voltou) return [{q: quadroVivo(G, P, quadroDepois(G, P, m)), corte: false}];
  const q = voltou ? quadroDepois(G, P, m) : quadroDoCampo(G, P, m);
  // a jogada que sai do meio começa na saída, mesmo se ela não chegou a ser desenhada
  const k = q.lance[0] === "p" ? +q.lance.slice(1) - 1 : -1;
  if (k >= 0 && (voltou || era == null || (era !== q.lance && era !== `s${k}`))) return [{q: quadroVivo(G, P, quadroDoCampo(G, P, k)), corte: true}, {q: quadroVivo(G, P, q), corte: false}];
  return [{q: quadroVivo(G, P, q), corte: voltou || era == null || (q.lance[0] === "s" && q.lance !== era)}];
}
