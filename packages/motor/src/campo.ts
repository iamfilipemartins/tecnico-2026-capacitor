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

/** o campinho no minuto m do seu jogo (o minuto que acabou de passar) */
export function quadroDoCampo(G: Jogo, P: Partida, m: number): QuadroCampo {
  // os sorteios valem para a jogada inteira (LANCE minutos); um gol ou uma chance tem a sua
  const doMinuto = P.ev.filter(e => e[0] === m && e[1] === "gol"), chance = (P.ch || []).filter(c => c[0] === m);
  const lance = doMinuto.length || chance.length ? `m${m}` : `t${Math.ceil(m / LANCE)}`;
  const sd = (...xs: (string | number)[]) => sorteio(P.h, P.a, "campo", lance, ...xs);
  // pressão: a posse dos últimos minutos (0,5 é equilíbrio); quem tem mais, joga mais adiantado
  const pr = P.st?.pr ?? 0.5;
  // quem tem a bola neste minuto: sorteio pela posse recente; um gol, uma chance ou uma finalização decidem
  const posse: Lado = doMinuto.length ? doMinuto[doMinuto.length - 1][3] : chance.length ? chance[chance.length - 1][1] : sd("posse") < pr ? "h" : "a";
  const ataque = doMinuto.length > 0 || chance.length > 0 || sd("chute") < 0.18;
  const mk = marcas(P, m), jog: NoCampo[] = [];
  for (const l of ["h", "a"] as const) {
    const L = P.L[l], empurra = EMPURRA[estDe(L)] ?? 0;
    // quanto o time está adiantado: pressão (de -1 a 1), a estratégia e a posse do minuto
    const forca = (l === "h" ? pr - 0.5 : 0.5 - pr) * 2 + (posse === l ? 0.35 : -0.35) + (posse === l && ataque ? 0.4 : 0);
    const por: Record<Setor, Id[]> = {G: [], D: [], M: [], A: []};
    // a ordem da lista (titulares primeiro, quem entrou no lugar de quem saiu) mantém cada um na sua faixa do campo
    for (const id of L.on) por[papel(G, L, id)].push(id);
    for (const s of ["G", "D", "M", "A"] as const) {
      const ids = por[s], n = ids.length;
      ids.forEach((id, j) => {
        const base = LINHA[s] + (s === "G" ? 0 : ANDA[s] * entre(forca, -1, 1.2) + empurra);
        // espalhados na largura; quem é único na linha fica no meio, com uma folga para o lado
        const y0 = n === 1 ? 32 : 6 + (52 / (n - 1)) * j, ox = (sd(id, "x") - 0.5) * (s === "G" ? 1.5 : 5), oy = (sd(id, "y") - 0.5) * (s === "G" ? 4 : 7);
        let x = base + ox, y = y0 + oy;
        if (s !== "G") x = entre(x, 8, 88); else x = entre(x, 1.5, 12);
        x = l === "h" ? x : 100 - x; y = l === "h" ? y : 64 - y;  // o visitante joga espelhado
        jog.push({id, l, s, x: arred(entre(x, 1, 99)), y: arred(entre(y, 2, 62)), ...(mk.get(id) ? {marca: mk.get(id)} : {})});
      });
    }
  }
  // quem expulso ainda aparece um minuto, com o cartão, antes de sair
  for (const [mm, t, id, l] of P.ev) if (t === "vm" && mm === m && !jog.some(j => j.id === id)) {
    const s = G.P[id].s, x = l === "h" ? LINHA[s] + 6 : 94 - LINHA[s];
    jog.push({id, l, s, x: arred(x), y: l === "h" ? 63 : 1, marca: "vm"});
  }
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
