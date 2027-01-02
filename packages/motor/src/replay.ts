// Replay do gol: a jogada que o narrador descreve, contada com as camisas no campinho. Cada frase de "como saiu o gol"
// (NARRA.gol, em narrador.ts) tem aqui a sua jogada, na mesma posição da lista; o roteiro sai do mesmo sorteio do
// narrador, então o mesmo lance tem sempre a mesma cena, sem nada guardado no jogo salvo. O motor só escreve o roteiro
// (quem está em cena, por onde cada um passa e o caminho da bola); quem desenha é a tela.
//
// O campo da cena é a metade do ataque, vista de cima: x de 0 a 100 de uma lateral à outra (68 m), y a partir da linha
// do gol (y = 0) até o meio-campo (y = 77,2), na mesma escala. As jogadas são escritas vindo da esquerda e espelhadas
// por sorteio (ou pelo lado que a frase diz).
import {GOL_CORES, LIM_COR, corGoleiro, distCor, uniformesDoJogo, type Kit} from "./uniformes.ts";
import {CAMPINHO, COM_A_BOLA, formacaoDe} from "./campo.ts";
import {NARRA, comoDaChance, comoDoGol, goleiroAte, narraCobranca, narraEvento, semente, tipoErro, type GrupoGol, type Como} from "./narrador.ts";
import type {Chance, Id, Jogo, Lado, Partida, Setor, Sigla} from "./tipos.ts";

// ---------- o roteiro ----------
/** onde um ator está num instante (t de 0 a 1 na cena) */
export type Quadro = [t: number, x: number, y: number];
/** a bola num instante: posição e altura (0 no chão; 1 vale ALTURA unidades do campo) */
export type QuadroBola = [t: number, x: number, y: number, h: number];
/** a: quem marcou; b: quem deu o passe; g: o goleiro; c: outros do time que ataca; d: quem defende */
export type Papel = "a" | "b" | "c" | "d" | "g";
export interface AtorCena {
  k: string;
  papel: Papel;
  /** o jogador (null: camisa sem número, quando falta gente em campo) */
  id: Id | null;
  q: Quadro[];
}
/** camisa de um time na cena: corpo e mangas */
export type CoresCamisa = [corpo: string, mangas: string];
/** como termina uma cobrança da disputa */
export type FimCobranca = "gol" | "def" | "trave" | "fora";
/** como termina um lance: as da cobrança e a bola tirada em cima da linha (grande chance) */
export type FimLance = FimCobranca | "linha";
/** os tipos de grande chance perdida (P.ch) */
export type TipoChance = Chance[2];
/** cada drible tem o seu movimento (packages/cena3d/src/elenco.ts) */
export type TipoDrible = "finta" | "pedalada" | "elastico" | "corte" | "caneta" | "chapeu" | "giro" | "goleiro";
/** quem dribla (k), em cima de quem (de; o goleiro: "g"), de quando começa a fintar (ini) até a hora em que sai com a bola (t) e para
 *  que lado (1: para +x). vezes: quantas pedaladas; cai: o marcador fica no chão */
export interface Drible {k: string; de: string; tipo: TipoDrible; ini: number; t: number; lado: 1 | -1; vezes?: number; cai?: true}
export interface Roteiro {
  /** o lance (posição em P.ev), o lado que marcou e a jogada (a marca dela na tabela JOGADAS) */
  i: number;
  l: Lado;
  jogada: string;
  /** duração da cena em ms, na velocidade 1x */
  dur: number;
  atores: AtorCena[];
  bola: QuadroBola[];
  /** as bolas no ar ou com curva, do primeiro ao último ponto de cada uma em bola: são parábolas, para quem quiser a curva
   *  inteira em vez dos pedaços retos */
  arcos: [de: number, ate: number][];
  /** os passes rasteiros, do primeiro ao último ponto de cada um em bola: saem mais depressa do pé e perdem força (rolando) */
  rolos: [de: number, ate: number][];
  /** instante em que a bola cruza a linha, por onde (x) e se entra pelo alto */
  tGol: number;
  gx: number;
  alto: boolean;
  /** no gol, onde ela entra de verdade: gx fica longe da trave o bastante para a bola do desenho visto de cima, que é grande */
  canto?: number;
  /** quem está na barreira. No roteiro, ela tem o espaço das camisas do desenho visto de cima; em 3D, fica ombro a ombro, em volta
   *  do segundo dela (packages/cena3d/src/elenco.ts), e é por essa que a bola passa */
  barreira?: string[];
  /** a finalização que quica antes do gol: o instante do quique */
  quica?: number;
  /** o salto do goleiro: quando ele sai do chão e para onde vai (nos atores ele desliza até lá, para a vista de cima). bola:
   *  quando a mão dele encontra a bola, se não é no fim do lance (o chute que dá rebote) */
  salto?: {t: number; x: number; y: number; bola?: number};
  /** instantes dos toques na bola */
  toques: number[];
  dribles?: Drible[];
  /** quem finaliza cai no gramado depois de bater */
  cai?: true;
  /** como quem marcou comemora */
  festa?: Festa;
  /** a jogada foi escrita no campinho, de onde todos estavam (escrever.ts): a frase dela no narrador */
  como?: Como;
  /** cobrança da disputa de pênaltis (a posição em P.pen.seq; aí i é -1) e como ela termina; sem fim, é gol. Nos erros,
   *  tGol é o instante em que a bola para no goleiro, bate na trave ou sai */
  disp?: number;
  /** grande chance perdida (a posição em P.ch; aí i é -1). No pênalti perdido no jogo, i é o lance "pp" e só fim diz
   *  que ele não entrou */
  ch?: number;
  fim?: FimLance;
  /** o goleiro segura a bola e fica com ela (na defesa por cobertura); sem isto, ela bate nele e volta para o campo */
  segura?: true;
  /** as camisas: quem ataca, quem defende e o goleiro. um: o clube de quem está com a camisa 1 (a tela desenha as
   *  listras e faixas dela, desenhoCamisa); null, o visitante que trocou de camisa: lisa, nas cores dadas */
  cores: {at: CoresCamisa; def: CoresCamisa; gol: string; um: {at: Sigla | null; def: Sigla | null}};
}
/** medidas do campo da cena, para quem desenha. rede: a profundidade do gol, mais funda que a de verdade (a bola é
 *  desenhada bem maior que a de verdade, e assim cabe inteira lá dentro) */
export const CAMPO = {fundo: 77.2, gol: [44.62, 55.38], rede: 5.4, area: [20.35, 79.65, 24.26], pequena: [36.53, 63.47, 8.09], marca: 16.18, raio: 13.46} as const;

// ---------- as jogadas de cada frase ----------
// Na mesma ordem das listas de NARRA.gol. Cada jogada: como a bola chega a quem marca, o que ele faz com ela (se faz) e
// a finalização ("x:"); @E e @D prendem o lado que a frase diz.
export const JOGADAS: Record<GrupoGol, readonly string[]> = {
  "cab.com": ["cruz:ponta:A:m x:cab:c", "cruz:esc:A:m x:cab:alto", "cruz:inter:A:1 x:cab:cz", "cruz:ponta:A:2 x:cab:bx @D", "cruz:fal:A:1 x:cab:ang", "cruz:ponta:A:1 x:peixe:c @E",
    "cruz:bp:A:pa:sozinho x:cab:m", "cruz:esc:A:1 x:cab:cp", "cruz:ponta:A:m x:cab:c:ctr", "cruz:ponta:A:m x:cab:c", "cruz:esc:A:2:casq x:cab:c", "cruz:ponta:A:m:livra x:cab:m",
    "cruz:fundo:A:1 x:cab:cp"],
  "cab.sem": ["sobra:esc:bate:perto x:cab:c", "cruz:inter:A:m:sozinho x:cab:c", "sobra:esc:alto:m x:cab:c", "cruz:fal:A:1 x:cab:cz:ctr", "sobra:ponta:alto:m x:cab:alto", "cruz:esc:A:2:sozinho x:cab:c",
    "cruz:ponta:A:m x:cab:m", "cruz:ponta:A:2 x:cab:bx", "cruz:lat:A:1 x:cab:cz", "cruz:esc:A:m x:cab:ang"],
  "fin.com": ["pas:rola:ea x:prim:ang", "pas:curto:ea dom x:bomba:c", "pas:enfia:lat dom x:rast:cz", "pas:cabb:area x:vol:ang", "pas:curto:area gira x:rast:c", "pas:curto:area dom x:saida:c:sai",
    "pas:curto:ml dom x:col:ang", "pas:lado:ea x:col:c", "pas:rola:ml x:rast:c", "pas:curto:ea aj x:bomba:ang", "pas:curto:ea x:prim:c", "pas:lanca:area peito x:vol:c", "pas:curto:ea dom x:col:ang"],
  "fin.sem": ["solo:longe cond x:rast:c", "sobra:ponta:afasta:ea x:bomba:ang", "solo:meio:rouba corre x:rast:cz", "pas:curto:ea aj x:col:c", "solo:longe x:bomba:ang", "solo:longe aj x:curva:ang",
    "sobra:ponta:afasta:ml x:prim:c", "solo:int dri1 x:rast:c", "solo:ea x:bomba:alto", "pas:curto:ea dom x:col:c", "solo:bico x:col:angz"],
  "dri.com": ["pas:curto:ea dri2 x:saida:c:sai", "pas:tab:area driG x:emp:m:vaz", "pas:lanca:ea chap x:vol:c", "pas:abre:ponta dentro x:col:cz", "pas:curto:ea dri1:chao x:col:c", "pas:rola:area corta x:rast:c",
    "pas:curto:area gira x:col:c", "pas:abre:ponta fora x:bomba:cp", "pas:curto:ea dri1:ped x:rast:c", "pas:enfia:ml dri1 driG x:emp:m:vaz"],
  "dri.sem": ["solo:int arr x:rast:c", "solo:area dri2 x:bate:c", "solo:int dri3 x:saida:c:sai", "solo:meio:contra corre x:rast:cz", "solo:costas gira x:rast:c", "solo:meio dri2 corre x:saida:c:sai",
    "solo:int dri3 x:col:c", "solo:ea dri1:ela x:rast:c", "solo:ponta dri1 dentro x:bate:c @E", "solo:ea dri1:ped2 x:rast:c"],
  "zag.com": ["sobra:ponta:afasta:m x:prim:c", "sobra:esc:cai:pa x:emp:m", "sobra:fal:quica:perto x:prim:c", "cruz:fundo:R:pa x:emp:m", "cruz:fal:R:1 x:toque:cz:ctr", "pas:enfia:lat x:rast:cz",
    "sobra:lat:cai:m x:prim:c"],
  "zag.sem": ["sobra:esc:bate:perto x:prim:c", "reb:fal:frente x:emp:c", "sobra:esc:cai:pa x:emp:m", "cruz:ponta:R:m x:prim:c", "sobra:fal:bate:pa x:carr:m", "sobra:esc:volta:m x:prim:c",
    "sobra:fal:bate:pa x:emp:m"],
  "comum.com": ["cruz:ponta:R:m x:prim:c", "pas:curto:area dom x:col:c", "pas:contra:area x:bate:c", "pas:enfia:costas av x:saida:c:sai", "pas:troca:pa x:emp:m", "pas:divide:costas av x:bate:c",
    "pas:troca:area dom x:col:c", "cruz:fundo:R:pa x:emp:m", "pas:rouba:area x:bate:c", "cruz:esc:A:2:curto x:cab:c", "pas:invade:area x:prim:c", "pas:ens:ea x:rast:dir", "pas:pivo:ea x:prim:c"],
  "comum.sem": ["reb:chute:frente x:emp:c", "sobra:nada:bate:m x:prim:c", "erro:saida x:bate:c", "reb:chute:lado x:emp:m", "sobra:ponta:afasta:m x:prim:c", "solo:ea x:desvio:c", "sobra:ponta:cai:pa x:emp:m",
    "sobra:nada:bate:pa x:emp:m", "reb:chute:meio x:prim:c", "cruz:ponta:R:m x:saida:c:sai", "sobra:nada:bate:pa x:carr:m", "erro:recuo x:cob:m:sai", "erro:press av x:saida:c:sai"],
  pas: ["pas:enfia:costas av x:saida:c:sai", "pas:lanca:lat dom x:rast:cz", "pas:enfia:pa x:emp:cp:par", "pas:lanca40:area x:vol:c", "pas:calc:ea x:prim:c", "pas:enfia:costas av x:saida:c:sai",
    "pas:lanca:area peito x:bate:c", "pas:enfia:costas x:prim:c", "pas:enfia:area dom x:col:c", "pas:vira:ponta diag x:rast:c"],
  driAst: ["da:fundo:1:rola:pa x:emp:m", "da:ponta:1:rast:m x:prim:c", "da:ea:2:rola:pen x:bomba:c", "da:area:1:tras:ea x:prim:c", "da:int:2:rola:area:chao dom x:bate:c", "da:meio:arr:lado:lado x:bate:c",
    "da:ponta:1:alto:m x:cab:c", "da:ea:can:rola:pa x:emp:m"],
  pen: ["pen:desloca", "pen:firme", "pen:desloca", "pen:meio", "pen:cav", "pen:alto", "pen:dist", "pen:ang", "pen:parad", "pen:quase"],
  fal: ["fal:ang", "fal:cima", "fal:efeito", "fal:ang", "fal:baixo", "fal:desvio", "fal:cantog", "fal:cai", "fal:quica"]};

// ---------- a cena em construção ----------
/** como alguém corre de um ponto a outro: s, sai parado e para na chegada; in, sai parado e chega correndo; out, sai depressa e
 *  vai parando; l, já vem correndo e segue. Quem corre arranca, mantém a velocidade e freia: [arranca, freia], a parte do tempo */
export type Curva = "s" | "l" | "in" | "out";
const RAMPA: Record<Curva, [number, number]> = {s: [0.25, 0.25], l: [0, 0], in: [0.35, 0], out: [0.12, 0.45]};
/** o caminho feito (0 a 1) na parte s do tempo; e o quanto a velocidade máxima passa da média */
const maximo = (c: Curva) => 1 / (1 - (RAMPA[c][0] + RAMPA[c][1]) / 2);
const curva = (c: Curva, s: number) => { const [a, f] = RAMPA[c], v = maximo(c); return a && s < a ? v * s * s / (2 * a) : f && s > 1 - f ? 1 - v * (1 - s) * (1 - s) / (2 * f) : v * (s - a / 2); };
export const lerp = (a: number, b: number, s: number) => a + (b - a) * s;
export const dist = (x0: number, y0: number, x1: number, y1: number) => Math.hypot(x1 - x0, y1 - y0);
export const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** a bola nos pés: à frente da camisa, do lado do gol */
export const PE = 3.4;
/** A cena é escrita em segundos "de jogo" e mostrada mais devagar: um deles dura RITMO segundos na tela. */
export const RITMO = 1.7;
/** depois do gol: a corrida da comemoração, e a festa em volta de quem marcou (s de jogo) */
export const CAUDA = 2.15;

// ---------- o tempo de verdade ----------
/** quantos metros vale uma unidade do campo (a largura, 100, são 68 m) */
export const METRO = 0.68;
/** quantas unidades do campo vale a altura 1 da bola (o travessão, a 2,44 m, fica em 0,9); e a gravidade (unidades por s², na tela) */
export const ALTURA = 3.76, GRAVIDADE = 9.81 / METRO;
// quanto tempo cada bola leva na vida real, em segundos de jogo (d em unidades). Rasteira: sai de 10 m/s e, quanto mais longe,
// mais forte, até 17; firme: quanto mais depressa que um passe comum. Pelo alto: sobe é a inclinação com que ela sai do pé
// (0,5, uns 27°, num lançamento; 0,45 num cruzamento), e quanto mais longe ela cai, mais alta e mais demorada. Chute: na velocidade dele
export const rasteira = (d: number, firme = 1) => d * METRO / Math.min(17, 10 + 0.35 * d * METRO) / firme / RITMO;
export const peloAlto = (d: number, sobe = 0.5) => Math.sqrt(2 * d * METRO * sobe / 9.81) / RITMO;
export const forte = (d: number, ms: number) => d * METRO / ms / RITMO;
/** o passe rasteiro: quanto do caminho a bola já fez na parte s do tempo dele. Sai mais depressa do pé, e a grama a segura */
const ROLA = 0.62;
export const rolando = (s: number) => (1 - Math.exp(-ROLA * s)) / (1 - Math.exp(-ROLA));
/** a velocidade média de cada chute até o gol (m/s). A cobertura e a cavadinha sobem e caem: valem os tempos delas (s) */
export const VEL: Record<string, number> = {bomba: 29, vol: 27, desvio: 25, firme: 25, prim: 24, bate: 24, pen: 23, rast: 22, curva: 22, fal: 22, carr: 21, col: 19, parad: 18, saida: 17, toque: 15, emp: 15, cab: 13, peixe: 14, cob: 15};
const COBRE = 1.5, CAVA = 1.1;
/** o efeito: a bola que gira é empurrada para o lado (m/s²), e por isso a curva cresce com o tempo no ar, e não com a distância. De peito de
 *  pé, quase nada; de chapa, um pouco; na falta e no cruzamento, mais */
export const EFEITO = {bomba: 1, vol: 1, prim: 1, bate: 1.4, col: 4.5, curva: 5.8, cruza: 4.6, fal: 5.6, folha: 3} as const;
/** o quanto ela se afasta da reta no meio do caminho (m), empurrada a g m/s² durante T segundos */
export const desvioDaCurva = (g: number, T: number): number => g * T * T / 8;
/** o pé bom de cada um: 1, o direito; 0, o esquerdo (um em cada cinco). De chapa, com o direito, a bola fecha para a esquerda de quem bate */
export const peBom = (id: number): 0 | 1 => id % 5 ? 1 : 0;
/** até quanto alguém corre, sem a bola e com ela (unidades por segundo de jogo: uns 8,2 e uns 7,2 m/s) */
export const CORRE = 20.5, LEVA = 18;
/** um toque de cabeça, um rebote ou uma bola espirrada não vão mais depressa do que isto (m/s) */
const ESPIRRA = 14;

/** o goleiro pode ficar em cima da linha do gol (no pênalti); os outros, um passo à frente dela */
const NA_LINHA: Record<string, number> = {g: 0.45};

export class Cena {
  atores = new Map<string, AtorCena>();
  bola: QuadroBola[] = [];
  toques: number[] = []; dribles: Drible[] = []; cai = false; festa: Festa | null = null;
  /** quando a bola vai no pé de alguém */
  levou: [number, number][] = [];
  /** as bolas soltas: do ponto a ao ponto b de bola; se vai pelo ar (e quanto cai mais do que uma sem efeito) e o tempo mínimo */
  voos: {a: number; b: number; ar: boolean; cai: number; curva: boolean; min: number}[] = [];
  tGol = 0;
  gx = 50;
  alto = false;
  segura = false;
  canto: number | null = null; barreira: string[] | null = null;
  quica: number | null = null;
  salto: Roteiro["salto"] | null = null;
  /** põe alguém em campo (a chave diz o papel: a, b, g, c1, c2..., d1, d2...) */
  novo(k: string, x: number, y: number) { if (!this.atores.has(k)) this.atores.set(k, {k, papel: k[0] as Papel, id: null, q: [[0, entre(x, 1, 99), entre(y, NA_LINHA[k] ?? 1.4, 76.6)]]}); }
  tem(k: string) { return this.atores.has(k); }
  q(k: string) { return this.atores.get(k)!.q; }
  /** onde alguém está no instante t */
  em(k: string, t: number): [number, number] {
    const q = this.q(k);
    for (let j = q.length - 1; j >= 0; j--) if (t >= q[j][0]) { const n = q[j + 1]; if (!n) return [q[j][1], q[j][2]]; const s = (t - q[j][0]) / (n[0] - q[j][0] || 1); return [lerp(q[j][1], n[1], s), lerp(q[j][2], n[2], s)]; }
    return [q[0][1], q[0][2]];
  }
  /** vai de onde está em t0 até (x, y) em t1; antes de t0, fica parado. Se o tempo não dá para uma pessoa correr até lá, ele
   *  sai antes (a partir de quando está livre) */
  vai(k: string, t0: number, t1: number, x: number, y: number, c: Curva = "s") {
    const q = this.q(k), u = q[q.length - 1];
    y = entre(y, NA_LINHA[k] ?? 1.4, 76.6); x = entre(x, 1, 99); if (k !== "g") t0 = Math.min(t0, t1 - dist(u[1], u[2], x, y) * maximo(c) / CORRE);
    t0 = Math.max(t0, u[0]); t1 = Math.max(t1, t0 + 0.05);
    if (t0 > u[0] + 1e-3) q.push([t0, u[1], u[2]]);
    const n = c === "l" || t1 - t0 < 0.2 ? 1 : 4;
    for (let j = 1; j <= n; j++) { const s = j / n, e = curva(c, s); q.push([lerp(t0, t1, s), lerp(u[1], x, e), lerp(u[2], y, e)]); }
  }
  /** o goleiro pula para (x, y) no instante t0 e está lá em t1; bola: ver Roteiro.salto */
  pula(t0: number, t1: number, x: number, y: number, bola?: number) {
    const q = this.q("g"), t = Math.max(t0, q[q.length - 1][0]); this.salto = {t, x: entre(x, 1, 99), y, ...(bola == null ? {} : {bola})}; this.vai("g", t0, t1, x, y, "out");
  }
  /** esquece o que alguém ia fazer depois do instante t: ele faz outra coisa a partir dali */
  larga(k: string, t: number) { const a = this.atores.get(k)!, [x, y] = this.em(k, t); if (a.q[a.q.length - 1][0] > t) { a.q = a.q.filter(q => q[0] < t); a.q.push([Math.max(0, t), x, y]); } }
  bolaFim() { return this.bola[this.bola.length - 1]; }
  bolaEm(t: number, x: number, y: number, h = 0) { const u = this.bolaFim(); this.bola.push([u && t <= u[0] ? u[0] + 0.005 : t, x, y, h]); }
  /** a bola solta vai de onde está até (x, y). ar: ela sobe e cai (a altura sai do tempo que ela leva, em fecha); h1: a altura na
   *  chegada; efeito: a força do efeito (EFEITO), com a bola abrindo para a esquerda de quem chuta, e fechando para a direita, se positivo; certo: o tempo já é o de
   *  verdade (sem isso, a cena se demora se ele for curto demais para um passe); cai: a bola que gira para a frente cai mais */
  bolaVai(t0: number, t1: number, x: number, y: number, ar = false, h1 = 0, efeito = 0, certo = false, cai = 1) {
    const u = this.bolaFim();
    if (t0 > u[0] + 1e-3) this.bola.push([t0, u[1], u[2], u[3]]); else t0 = u[0];
    t1 = Math.max(t1, t0 + 0.04); ar ||= u[3] > 0 || h1 > 0;
    const dx = x - u[1], dy = y - u[2], d = Math.hypot(dx, dy) || 1, chao = !ar && !efeito, abre = Math.sign(efeito) * desvioDaCurva(Math.abs(efeito), (t1 - t0) * RITMO) / METRO, n = chao ? d > 3 ? 4 : 1 : d > 14 ? 8 : 4, a = this.bola.length - 1;
    for (let j = 1; j <= n; j++) { const s = chao ? rolando(j / n) : j / n, arco = 4 * s * (1 - s); this.bola.push([lerp(t0, t1, j / n), lerp(u[1], x, s) + dy / d * abre * arco, lerp(u[2], y, s) - dx / d * abre * arco, lerp(u[3], h1, s)]); }
    this.voos.push({a, b: a + n, ar, cai, curva: !!efeito, min: certo ? 0 : ar ? forte(d, ESPIRRA) : rasteira(d)});
  }
  /** a bola acompanha quem a conduz, entre t0 e t1 */
  conduz(k: string, t0: number, t1: number) {
    this.levou.push([t0, t1]);
    const ts = [t0, ...this.q(k).map(x => x[0]).filter(t => t > t0 + 1e-3 && t < t1 - 1e-3), t1];
    for (const t of ts) { const [x, y] = this.em(k, t); this.bolaEm(t, x, y - PE); }
  }
  toque(t: number) { this.toques.push(t); }
  /** fica onde está até o instante t */
  fica(k: string, t: number) { const q = this.q(k), u = q[q.length - 1]; if (t > u[0] + 1e-3) q.push([t, u[1], u[2]]); }
  /** a altura das bolas que vão pelo ar, na hora em que já se sabe quanto tempo cada uma leva: uma parábola, que cai na gravidade */
  sobe(quando: (t: number) => number) {
    const B = this.bola;
    for (const {a, b, ar, cai} of this.voos) if (ar) { const T = (quando(B[b][0]) - quando(B[a][0])) * RITMO, pico = GRAVIDADE * cai * T * T / 8 / ALTURA, h0 = B[a][3], h1 = B[b][3]; for (let j = a + 1; j < b; j++) { const s = (j - a) / (b - a); B[j][3] = Math.max(0, lerp(h0, h1, s) + pico * 4 * s * (1 - s)); } }
  }
  /** passa tudo para o tempo da cena (ver ritmo): dali em diante, a velocidade escrita é a da tela */
  estica() {
    this.sobe(t => t); const q = this.ritmo(); for (const a of this.atores.values()) for (const p of a.q) p[0] = q(p[0]); for (const p of this.bola) p[0] = q(p[0]);
    this.toques = this.toques.map(q); this.levou = this.levou.map(([a, b]) => [q(a), q(b)]); this.tGol = q(this.tGol); if (this.quica != null) this.quica = q(this.quica);
    if (this.salto) this.salto = {...this.salto, t: q(this.salto.t), ...(this.salto.bola == null ? {} : {bola: q(this.salto.bola)})}; for (const d of this.dribles) { d.ini = q(d.ini); d.t = q(d.t); } for (const v of this.voos) v.min = 0;
  }
  /** quando alguém vai (ou leva a bola) mais depressa do que uma pessoa corre, ou toca nela e precisa estar longe demais no
   *  toque seguinte, ou a bola iria mais depressa do que um passe, a cena se demora ali: do instante escrito para o da cena */
  ritmo(): (t: number) => number {
    const lentos: [t0: number, t1: number, quanto: number][] = [], lim = (t0: number, t1: number, d: number, v: number) => { if (t1 > t0 + 1e-3 && d / v > t1 - t0) lentos.push([t0, t1, d / v / (t1 - t0) - 1]); }, B = this.bola;
    for (let j = 1; j < B.length; j++) if (this.levou.some(([u, v]) => B[j - 1][0] >= u - 1e-6 && B[j][0] <= v + 1e-6)) lim(B[j - 1][0], B[j][0], dist(B[j - 1][1], B[j - 1][2], B[j][1], B[j][2]), LEVA);
    for (const v of this.voos) if (v.min && B[v.a][0] < this.tGol) lim(B[v.a][0], B[v.b][0], v.min, 1);
    for (const {papel, q} of this.atores.values()) if (papel !== "g") for (let j = 1; j < q.length; j++) if (q[j - 1][0] < this.tGol) lim(q[j - 1][0], q[j][0], dist(q[j - 1][1], q[j - 1][2], q[j][1], q[j][2]), CORRE * 1.05);
    // os encontros de cada um com a bola, em ordem
    const de = new Map<string, [number, number, number]>(), noMeio = new Set(this.voos.flatMap(v => B.slice(v.a + 1, v.b))), ts = [...this.toques, ...this.levou.flat(), ...B.filter(p => !noMeio.has(p)).map(p => p[0])].filter(t => t <= this.tGol).sort((x, y) => x - y);
    for (const t of ts) {
      let j = B.length - 1; while (j > 0 && B[j][0] > t + 1e-6) j--;
      const p = B[j], n = B[j + 1] ?? p, s = entre((t - p[0]) / (n[0] - p[0] || 1), 0, 1), bx = lerp(p[1], n[1], s), by = lerp(p[2], n[2], s); if (lerp(p[3], n[3], s) > 0.1) continue;
      for (const [k, a] of this.atores) { if (a.papel === "g") continue; const [x, y] = this.em(k, t); if (Math.abs(x - bx) > 0.6 || Math.abs(Math.abs(y - by) - PE) > 0.6) continue; const u = de.get(k); if (u) lim(u[0], t, dist(u[1], u[2], bx, by), LEVA * 0.92); de.set(k, [t, bx, by]); }
    }
    const cortes = [...new Set([0, ...lentos.flatMap(l => [l[0], l[1]])])].sort((x, y) => x - y), mais = [0]; for (let j = 1; j < cortes.length; j++) mais.push(mais[j - 1] + (cortes[j] - cortes[j - 1]) * Math.max(0, ...lentos.filter(l => l[0] <= cortes[j - 1] + 1e-9 && l[1] >= cortes[j] - 1e-9).map(l => l[2])));
    return t => { const j = cortes.findIndex(c => c > t); return j <= 0 ? t + (j < 0 ? mais[mais.length - 1] : 0) : t + mais[j - 1] + (mais[j] - mais[j - 1]) * (t - cortes[j - 1]) / (cortes[j] - cortes[j - 1]); };
  }
}

/** a jogada em andamento: a cena, o sorteio dela, quem dá o passe (b, ou um companheiro quando o gol não tem
 *  assistência), o instante e o lugar em que quem marca está com a bola, os defensores ainda sem papel e o goleiro
 *  (já caído ou fora do gol) */
export interface Ctx {
  C: Cena;
  r: (marca: string) => number;
  q: string;
  t: number;
  x: number;
  y: number;
  livres: string[];
  gk: string;
  /** a altura em que a próxima etapa pede a bola (0: no chão): no peito, no pé de quem vai dar o chapéu, no voleio ou na cabeça */
  ar: number;
  /** quem recebe fica de costas para o gol */
  costas: boolean;
  /** o que vem depois da etapa */
  prox?: string;
  /** a finalização não entra (grande chance): como termina */
  fim?: FimLance;
  /** a jogada é escrita de onde cada um está no campinho (escrever.ts): ninguém aparece do nada, nem chega aonde não daria tempo */
  vivo?: NoCampo;
}
/** o que muda numa jogada escrita a partir do campinho: os defensores são os de verdade, e o goleiro anda com a bola */
export interface NoCampo {
  /** o defensor livre que chega antes a (x, y) vai para lá, até o instante t */
  zagueiro(c: Ctx, x: number, y: number, t: number): string;
  /** quem está no caminho do chute, no instante t0: o que isso pesa, e o passo para o lado que alguém ainda dá */
  abre(c: Ctx, t0: number, x0: number, y0: number, x1: number, y1: number): void;
  /** o goleiro anda entre a bola e o gol, até o instante t */
  guarda(c: Ctx, t: number): void;
  /** o quanto a jogada fica forçada */
  pesa(quanto: number): void;
}
// defensores da jogada, do primeiro que aparece na frente da bola ao último; nenhum em cima do goleiro
function zaga(c: Ctx, ...pts: [number, number][]) {
  pts.forEach(([x, y], j) => { c.C.novo("d" + (j + 1), entre(x, 3, 97), Math.max(6, y)); });
  c.livres = pts.map((_, j) => "d" + (j + 1));
}
// o defensor livre mais próximo vai fechar em (x, y) até o instante t
function zagueiro(c: Ctx, x: number, y: number, t: number): string {
  const {C} = c; y = Math.max(5.5, y); if (c.vivo) return c.vivo.zagueiro(c, x, y, t);
  let k = c.livres.slice().sort((p, q) => { const a = C.em(p, t), b = C.em(q, t); return dist(a[0], a[1], x, y) - dist(b[0], b[1], x, y); })[0];
  if (k) c.livres = c.livres.filter(z => z !== k);
  else { k = "d" + ([...C.atores.keys()].filter(z => z[0] === "d").length + 1); C.novo(k, x + (x < 50 ? 7 : -7), y - 5); }
  const [x0, y0] = C.em(k, t);
  C.vai(k, t - 0.3, t, x, y);
  return k;
}

// ---------- como a bola chega ----------
const DE: Record<string, [number, number]> = {ponta: [9, 25], fundo: [8.5, 6.5], esc: [1.4, 1.6], fal: [15, 37], lat: [1.6, 21], inter: [24, 41]};
/** na bola parada, a cabeçada é fora do alcance do goleiro: mais perto do gol, ele sairia e ficaria com a bola */
const LONGE_DO_GOLEIRO: Record<string, [number, number]> = {"1": [42, 12.8], "2": [59.6, 12.8]};
const ALVO: Record<string, [number, number]> = {"1": [43, 10.4], "2": [59, 10.4], m: [50.5, 13.8], pa: [52.5, 10.2], pen: [50, 16.2]};
// quem levanta a bola na área: parado (escanteio, falta, lateral) ou vindo com ela pela ponta; devolve a hora do cruzamento
function levanta(c: Ctx, de: string, q: string): number {
  const {C} = c, [ox, oy] = DE[de];
  if (de === "esc" || de === "fal" || de === "lat") {
    C.bolaEm(0, ox, oy, de === "lat" ? 0.6 : 0);
    if (de === "lat") { C.novo(q, ox, oy + 0.6); return 0.3; }
    C.novo(q, ox + 1.6, oy + 5); C.vai(q, 0.05, 0.3, ox + 0.5, oy + 3.3, "l");
    return 0.3;
  }
  C.novo(q, ox - 1, oy + 15); C.bolaEm(0, ox - 1, oy + 15 - PE);
  C.vai(q, 0, 0.5, ox, oy + PE, "l"); C.conduz(q, 0, 0.5);
  return 0.5;
}
// cruzamento: de onde sai (de), pelo alto (A) ou rasteiro (R), onde cai (alvo) e uma variação
function cruz(c: Ctx, de: string, alt: string, alvo: string, v = "") {
  const {C} = c, alto = alt === "A";
  if (de === "bp") de = c.r("bp") < 0.5 ? "esc" : "fal";
  const [ox, oy] = DE[de], parada = de === "esc" || de === "fal" || de === "lat", [ax, ay] = parada && alto && LONGE_DO_GOLEIRO[alvo] || ALVO[alvo];
  C.novo("g", 48.6, 2.6);
  let t0: number, t1: number;
  if (v === "curto") {  // escanteio curto: da bandeira para b, que cruza de mais perto
    C.novo("c1", 3, 6.4); C.novo("b", 14, 16.5); C.bolaEm(0, ox, oy);
    C.vai("c1", 0.05, 0.25, 1.9, 4.9, "l"); C.toque(0.25); C.bolaVai(0.25, 0.55, 13, 11.6);
    C.vai("b", 0.3, 0.55, 13, 15, "l"); t0 = 0.64;
  } else t0 = levanta(c, de, v === "casq" ? "c1" : c.q);
  const u = C.bolaFim(), tx = ax, ty = alto ? ay : ay - PE;
  C.toque(t0);
  if (v === "casq") {  // b desvia na primeira trave e a bola segue para a segunda
    const [nx, ny] = ALVO["1"], tA = t0 + peloAlto(dist(u[1], u[2], nx, ny), 0.45);
    C.novo("b", nx + 5, ny + 8); C.vai("b", tA - 0.4, tA, nx, ny); C.bolaVai(t0, tA, nx, ny, true, 0.75, -EFEITO.cruza, true);
    C.toque(tA); t1 = tA + 0.36; C.bolaVai(tA, t1, tx, ty, true, 0.75);
  } else {
    const d = dist(u[1], u[2], tx, ty); t1 = t0 + (alto ? peloAlto(d, 0.45) : rasteira(d, 1.25));
    C.bolaVai(t0, t1, tx, ty, alto, alto ? c.ar === 0.38 ? 0.38 : 0.75 : 0, alto && de !== "lat" ? -EFEITO.cruza : 0, true);
  }
  // quem marca chega junto com a bola; na bola alta, o marcador disputa com ele, do lado do gol; na rasteira, chega atrasado
  const colado = alto && c.ar !== 0.38 ? 1.6 : 3.6;
  const [lx, ly] = alvo === "2" ? [ax + 4, ay + 12] : alvo === "1" ? [ax + 7, ay + 10.5] : [ax + 3.5, ay + 13.5], so = v === "sozinho";
  C.novo("a", lx, ly);
  if (v === "livra") C.vai("a", t1 - 1.05, t1 - 0.66, lx + 5, ly - 2.5);
  C.vai("a", t1 - 0.44, t1, ax, ay, "s");
  C.novo("d1", lx - (so ? 9 : 2), ly - 5.5);
  if (v === "livra") C.vai("d1", t1 - 1.03, t1 - 0.6, lx + 4.5, ly - 7);
  C.vai("d1", t1 - (so ? 0.36 : 0.46), t1 + (so || !alto ? 0.06 : 0), ax + (so ? -9 : alvo === "2" ? -colado : colado), ay + (so ? 2 : -0.9));
  C.novo("d2", alvo === "1" ? 51.5 : 43, alvo === "1" ? 8.4 : 7.8);
  if (parada) C.novo("d3", de === "fal" ? ox + 6 : ox + 13.5, de === "fal" ? oy - 13 : oy + (de === "lat" ? -3 : 6.5));
  else { C.novo("d3", ox + 9, oy - (de === "fundo" ? -5 : 4)); C.vai("d3", 0.1, t0, ox + 5.4, oy + (de === "fundo" ? 4 : 0.5)); }
  // mais um de cada lado na área, do outro lado do lance
  const [mx, my, sg] = alvo === "1" ? [60, 13.5, 1] : [alvo === "2" ? 44 : 40.5, 15, -1];
  C.novo("c2", mx - sg * 2, my + 9); C.vai("c2", t1 - 0.5, t1, mx, my);
  C.novo("d4", mx - sg * 4, my + 3); C.vai("d4", t1 - 0.45, t1, mx - sg * 2.6, my - 5);
  C.vai("g", t0, t1, ax < 50 ? 48 : 51.6, 2.7);
  c.t = t1; c.x = ax; c.y = ay; c.livres = [];
}
const ONDE: Record<string, [number, number]> = {pa: [54.5, 10], perto: [55, 13.4], m: [53, 17], ea: [51, 27.5], ml: [50, 30]};
// sobra: a bola vai para a área, ninguém fica com ela e sobra para quem marca. modo: bate (bate-rebate), afasta (a zaga
// afasta mal), quica, cai (sobra no chão), alto (segunda bola pelo alto) ou volta (afastam e a bola volta para a área)
function sobra(c: Ctx, de: string, modo: string, onde: string) {
  const {C} = c, kx = 45.5, ky = 12.8, [fx, fy] = ONDE[onde], chao = modo === "quica" || modo === "cai";
  C.novo("g", 49, 2.6);
  let t1: number;
  if (de === "nada") { C.bolaEm(0, 40, 17.5, 0.1); t1 = 0.3; C.bolaVai(0, t1, kx, ky - 1, true, 0.25); }  // bola viva na área
  else {
    const t0 = levanta(c, de, c.q), u = C.bolaFim();
    t1 = t0 + peloAlto(dist(u[1], u[2], kx, ky), chao ? 0.5 : 0.45);
    C.toque(t0); C.bolaVai(t0, t1, kx, ky, true, chao ? 0.05 : 0.75, de === "lat" ? 0 : -EFEITO.cruza, true);
  }
  // a disputa: um de cada time no ponto em que a bola cai
  C.novo("d1", kx + 2.4, ky - 5); C.novo("c2", kx - 4.5, ky + 6);
  C.vai("d1", t1 - 0.3, t1, kx + 1.2, ky - 1.6); C.vai("c2", t1 - 0.32, t1, kx - 2.2, ky + 2);
  C.novo("d2", 49.6, 8.6); C.novo("d3", 40, 8.4); C.novo("c3", 62, 19);
  C.toque(t1);
  let t2: number;
  if (modo === "bate") {
    C.bolaVai(t1, t1 + 0.2, 50.2, 12, true, 0.1); C.toque(t1 + 0.2);
    C.vai("c2", t1 + 0.1, t1 + 0.42, 46.4, 20.5, "l"); C.bolaVai(t1 + 0.2, t1 + 0.42, 47, 17.4, true, 0.05); C.toque(t1 + 0.42);
    t2 = t1 + 0.64; C.bolaVai(t1 + 0.42, t2, fx, fy - PE);
  } else if (modo === "afasta") { t2 = t1 + 0.52; C.bolaVai(t1, t2, fx, fy - PE, true); }
  else if (modo === "quica") { t2 = t1 + 0.36; C.bolaVai(t1, t2, fx, fy - PE, true); }
  else if (modo === "cai") { t2 = t1 + 0.28; C.bolaVai(t1, t2, fx, fy - PE, true); }
  else if (modo === "alto") { t2 = t1 + 0.52; C.bolaVai(t1, t2, fx, fy, true, 0.75); }
  else {  // volta: afastam para fora da área e um companheiro devolve de primeira
    C.novo("c4", 29, 36); C.bolaVai(t1, t1 + 0.42, 29.5, 32.6, true); C.vai("c4", t1, t1 + 0.42, 29.5, 36, "l"); C.toque(t1 + 0.44);
    t2 = t1 + 0.96; C.bolaVai(t1 + 0.44, t2, fx, fy - 2, true, 0.3);
  }
  const longe = onde === "ea" || onde === "ml";
  C.novo("a", fx + (longe ? 5 : 6.5), fy + (longe ? 8.5 : 10)); C.vai("a", t2 - 0.44, t2, fx, fy);
  C.vai("d2", t2 - 0.25, t2 + 0.15, fx - (longe ? 3.4 : modo === "alto" ? 1.3 : 4.8), fy - (longe ? 7 : modo === "alto" ? 0.9 : 1.4), "l");
  C.vai("g", t1, t2, 49.8, 2.8);
  c.t = t2; c.x = fx; c.y = fy; c.livres = [];
}
// rebote: um chute (ou uma cobrança de falta) que o goleiro não segura; para onde a bola espirra
function rebote(c: Ctx, de: string, para: string) {
  const {C} = c, [rx, ry] = para === "frente" ? [50.5, 12] : para === "meio" ? [50.5, 16] : [57.5, 11.5];
  C.novo("g", 49.5, 2.6); C.novo("d1", de === "fal" ? 39.6 : 44, 14.6); C.novo("d2", 56.5, 18);
  let t0: number;
  if (de === "fal") {
    C.bolaEm(0, 41, 31); C.novo("c1", 43.4, 38.6); [-3.4, 0, 3.4].forEach((dx, j) => C.novo("d" + (j + 3), 40.2 + dx, 18.2)); C.barreira = ["d3", "d4", "d5"];  // a bola passa ao lado da barreira
    C.vai("c1", 0.1, 0.45, 41.6, 34.2, "in"); t0 = 0.45;
  } else {
    C.novo("c1", 34, 38); C.bolaEm(0, 34, 38 - PE); C.novo("d3", 39, 23);
    C.vai("c1", 0, 0.35, 35, 29 + PE, "l"); C.conduz("c1", 0, 0.35); C.vai("d3", 0.1, 0.4, 37.5, 25); t0 = 0.36;
  }
  const ts = t0 + forte(dist(C.bolaFim()[1], C.bolaFim()[2], 46.6, 3.6), VEL[de === "fal" ? "fal" : "bate"]);
  C.toque(t0); C.bolaVai(t0, ts, 46.6, 3.6, true, 0.26, 0, true, de === "fal" ? 1.3 : 1);
  C.pula(ts - 0.34, ts, 47, 3, ts); C.toque(ts);
  const t2 = ts + 0.36; C.bolaVai(ts, t2, rx, ry - PE, true);
  C.novo("a", rx + 6, ry + 13.5); C.vai("a", t2 - 0.5, t2, rx, ry);
  C.vai("d2", ts, t2 + 0.12, rx + 5.6, ry + 2.2, "l");
  c.t = t2; c.x = rx; c.y = ry; c.livres = []; c.gk = "cai";
}
const REC: Record<string, [number, number]> = {ea: [52, 27.5], ml: [50, 30], area: [53, 17.5], lat: [67, 16.5], pa: [53.5, 10.4], ponta: [85, 27], costas: [56, 21.5]};
// passe para quem marca: o tipo do passe e onde ele recebe
function passe(c: Ctx, tipo: string, onde: string) {
  const {C, q} = c; let [rx, ry] = REC[onde];
  C.novo("g", 50.4, 2.6);
  // o passe final: sai de onde a bola está e chega aos pés (ou, pelo alto, ao peito) de quem marca
  const serve = (t0: number, alto = false, h1 = 0) => {
    const u = C.bolaFim(), ty = ry - (c.costas ? -PE : h1 > 0.3 ? 0.6 : PE), d = dist(u[1], u[2], rx, ty), t1 = t0 + Math.max(0.24, alto ? peloAlto(d) : rasteira(d));
    C.toque(t0); C.bolaVai(t0, t1, rx, ty, alto, h1, 0, true); return t1;
  };
  let t1: number;
  if (tipo === "curto" || tipo === "rola" || tipo === "lado") {
    const [dx, dy] = c.costas ? [-8, 13] : tipo === "curto" ? [-15, 6] : tipo === "rola" ? [-14, -2.5] : [-10.5, 0.6];
    C.novo(q, rx + dx - 1, ry + dy + 5); C.bolaEm(0, rx + dx - 1, ry + dy + 5 - PE);
    C.vai(q, 0, 0.32, rx + dx, ry + dy, "l"); C.conduz(q, 0, 0.32);
    // de costas para o gol, ele vem buscar a bola, com o marcador atrás dele
    C.novo("a", rx + (c.costas ? 1 : 2.5), ry + (c.costas ? -4 : 4.5));
    t1 = serve(0.34); C.vai("a", 0.12, t1, rx, ry);
    zaga(c, c.costas ? [rx + 1.5, ry - 7] : [rx + 2, ry - 8], [rx - 9, ry - 9.5], [rx + dx + 5.5, ry + dy - 6.5]);
    C.vai("d3", 0.05, 0.32, rx + dx + 4, ry + dy - 4.5); c.livres = ["d1", "d2"];
  } else if (tipo === "enfia") {  // por entre os zagueiros, para quem vem na corrida
    C.novo(q, 39, 46); C.bolaEm(0, 39, 46 - PE); C.vai(q, 0, 0.3, 40, 42.5, "l"); C.conduz(q, 0, 0.3);
    C.novo("a", rx + 3, ry + 15.5);
    t1 = serve(0.32); C.vai("a", 0.1, t1, rx, ry, "in");
    zaga(c, [rx - 9, ry + 9], [rx + 7.5, ry + 8.5], [rx - 2, ry - 9]);
    C.vai("d1", 0.4, t1 + 0.3, rx - 6.5, ry + 4); C.vai("d2", 0.4, t1 + 0.3, rx + 6.5, ry + 4.5); c.livres = ["d3"];
  } else if (tipo === "lanca" || tipo === "lanca40" || tipo === "vira") {  // pelo alto, por cima da defesa
    const [px, py] = tipo === "lanca" ? [30, 58] : tipo === "lanca40" ? [23, 71] : [13, 50];
    C.novo(q, px, py + 4); C.bolaEm(0, px, py + 4 - PE); C.vai(q, 0, 0.28, px + 0.5, py, "l"); C.conduz(q, 0, 0.28);
    C.novo("a", rx + (tipo === "vira" ? 5 : 2), ry + 22);
    t1 = serve(0.3, true, c.ar); C.vai("a", 0.15, t1, rx, ry, "in");
    zaga(c, [rx - 4, ry + 8.5], [rx + 9.5, ry + 10], [rx - 1, ry - 9]);
    C.vai("d1", 0.35, t1 + 0.2, rx - 4.5, ry + 3); c.livres = ["d3", "d2"];
  } else if (tipo === "calc") {  // um companheiro toca em b, de costas para o gol, e ele devolve de calcanhar
    const hx = rx - 6, hy = ry - 11;
    C.novo("c1", 35, 39); C.bolaEm(0, 35, 39 - PE); C.novo("b", hx, hy); C.novo("a", rx + 4, ry + 10);
    C.toque(0.14); C.bolaVai(0.14, 0.5, hx, hy + PE); C.vai("a", 0.2, 0.76, rx, ry, "in");
    t1 = serve(0.54);
    zaga(c, [hx + 0.6, hy - 4.8], [rx + 9.5, ry - 6], [rx - 15, ry - 3]); c.livres = ["d2"];
  } else if (tipo === "pivo") {  // toca em b, que faz o pivô, e recebe de volta
    const hx = rx - 5, hy = ry - 10;
    C.novo("a", rx - 6, ry + 13); C.bolaEm(0, rx - 6, ry + 13 - PE); C.novo("b", hx, hy);
    C.toque(0.12); C.bolaVai(0.12, 0.42, hx, hy + PE); C.vai("a", 0.14, 0.7, rx, ry);
    t1 = serve(0.46);
    zaga(c, [hx + 0.6, hy - 4.8], [rx + 9, ry - 8], [rx - 16, ry - 4]); c.livres = ["d2"];
  } else if (tipo === "tab") {  // tabela: toca em b, passa pelo marcador e recebe na frente
    C.novo("a", rx - 6, ry + 15.5); C.bolaEm(0, rx - 6, ry + 15.5 - PE); C.novo("b", rx + 5.5, ry + 9);
    zaga(c, [rx - 5.6, ry + 10.5], [rx + 10, ry + 3]);
    C.toque(0.12); C.bolaVai(0.12, 0.36, rx + 5.5, ry + 9 - PE); C.vai("a", 0.14, 0.68, rx, ry, "in");
    t1 = serve(0.4); C.vai("d1", 0.3, 0.85, rx - 4.5, ry + 5.5); c.livres = [];
  } else if (tipo === "cabb") {  // bola levantada, e b ajeita de cabeça
    const hx = rx + 6.5, hy = ry - 6.5, tA = 0.2 + peloAlto(dist(12.5, 26.6, hx, hy), 0.45);
    C.novo("c1", 12.5, 30); C.bolaEm(0, 12.5, 26.6); C.novo("b", hx + 2.5, hy + 7); C.novo("a", rx + 1, ry + 10);
    C.toque(0.2); C.bolaVai(0.2, tA, hx, hy, true, 0.75, -EFEITO.cruza, true); C.vai("b", tA - 0.42, tA, hx, hy);
    C.toque(tA); t1 = tA + 0.3; C.bolaVai(tA, t1, rx, ry - 1.2, true, c.ar ? 0.33 : 0.45); C.vai("a", tA - 0.25, t1, rx, ry, "in");
    zaga(c, [hx + 4.6, hy - 0.5], [rx - 7, ry - 4.5], [21, 27]); c.livres = [];
  } else if (tipo === "abre") {  // abre na ponta
    C.novo(q, 45, 47); C.bolaEm(0, 45, 47 - PE); C.vai(q, 0, 0.28, 46, 43.5, "l"); C.conduz(q, 0, 0.28);
    C.novo("a", rx + 1, ry + 8);
    t1 = serve(0.3); C.vai("a", 0.2, t1, rx, ry);
    zaga(c, [rx - 5, ry - 9], [62, 16], [51, 30]); c.livres = ["d1", "d2"];
  } else if (tipo === "rouba") {  // b toma a bola de um defensor e serve
    C.novo("b", 30, 45); zaga(c, [35, 33], [rx + 2.5, ry - 7.5], [rx - 10, ry - 6]);
    C.bolaEm(0, 35, 33 + PE); C.vai("d1", 0, 0.3, 35.5, 36, "l"); C.bolaVai(0, 0.3, 35.5, 36 + PE);
    C.vai("b", 0, 0.32, 34.8, 41.8, "in"); C.toque(0.32);
    C.vai("b", 0.32, 0.56, 37.5, 37, "l"); C.bolaVai(0.32, 0.56, 37.5, 37 - PE); C.vai("d1", 0.32, 0.7, 32, 41, "out");
    C.novo("a", rx + 2, ry + 9.5);
    t1 = serve(0.58); C.vai("a", 0.25, t1, rx, ry); c.livres = ["d2", "d3"];
  } else if (tipo === "divide") {  // ganha a dividida no meio e lança
    C.novo("b", 39, 71); zaga(c, [41, 62], [rx - 6, ry + 13], [rx + 8.5, ry + 15]); C.bolaEm(0, 40, 66.2);
    C.vai("d1", 0, 0.28, 40.7, 65, "in"); C.vai("b", 0, 0.28, 39.6, 67.6, "in"); C.toque(0.28);
    C.vai("d1", 0.28, 0.62, 44.5, 68, "out"); C.bolaVai(0.28, 0.46, 38.4, 62.4); C.vai("b", 0.28, 0.46, 38.4, 65.8, "l");
    C.novo("a", rx + 3, ry + 23);
    t1 = serve(0.5, true); C.vai("a", 0.2, t1, rx, ry, "in");
    C.vai("d2", 0.5, t1 + 0.25, rx - 5, ry + 4.5); C.vai("d3", 0.5, t1 + 0.25, rx + 6.5, ry + 6.5); c.livres = [];
  } else if (tipo === "contra") {  // contra-ataque: b conduz desde o meio e serve quem vem ao lado
    rx = 60; ry = 22.5;
    C.novo("b", 44, 75); C.bolaEm(0, 44, 75 - PE); C.vai("b", 0, 0.82, 42, 38, "l"); C.conduz("b", 0, 0.82);
    C.novo("a", 63, 76.5);
    zaga(c, [49, 58], [57, 64]); C.vai("d1", 0, 0.82, 45, 29.5, "l"); C.vai("d2", 0.05, 1.2, 57, 30, "l");
    t1 = serve(0.84); C.vai("a", 0, t1, rx, ry, "l"); c.livres = [];
  } else if (tipo === "invade") {  // b entra na área com a bola e rola para quem chega
    C.novo(q, 19, 32); C.bolaEm(0, 19, 32 - PE); C.vai(q, 0, 0.62, 31, 14.5, "l"); C.conduz(q, 0, 0.62);
    C.novo("a", rx + 3, ry + 14);
    zaga(c, [25, 27], [rx - 5.5, ry - 8], [rx + 9, ry + 5]);
    C.vai("d1", 0.05, 0.66, 34, 17.5, "l");
    t1 = serve(0.64); C.vai("a", 0.2, t1, rx, ry, "in"); C.vai("d3", 0.4, t1 + 0.2, rx + 6, ry + 3); c.livres = [];
  } else if (tipo === "troca") {  // troca de passes: um companheiro e b tabelam até b servir
    C.novo("c1", 30, 43); C.novo("b", 41, 37); C.bolaEm(0, 30, 43 - PE);
    C.toque(0.1); C.bolaVai(0.1, 0.3, 41, 37 - PE); C.vai("c1", 0.12, 0.55, 33.5, 28, "s");
    C.toque(0.32); C.bolaVai(0.32, 0.55, 33.5, 28 - PE); C.vai("b", 0.34, 0.8, 43.5, 22, "s");
    C.toque(0.57); C.bolaVai(0.57, 0.8, 43.5, 22 - PE);
    C.novo("a", rx + 3.5, ry + 13);
    zaga(c, [36.5, 34], [46.5, 28.5], [rx + 7, ry + 6]);
    C.vai("d1", 0.3, 0.6, 37.5, 28.5); C.vai("d2", 0.55, 0.85, 46, 23.5);
    t1 = serve(0.83); C.vai("a", 0.45, t1, rx, ry, "in"); C.vai("d3", 0.5, t1 + 0.2, rx + 6, ry + 2.5); c.livres = [];
  } else {  // ens: falta ensaiada; b rola de lado e quem marca vem batendo
    rx = 50.8; ry = 35.8;
    C.bolaEm(0, 45, 33); C.novo("b", 43.4, 36.8); C.novo("a", 53.5, 44.5);
    zaga(c, [41.6, 19.8], [45.2, 19.6], [48.8, 19.6]); C.novo("c2", 61, 21); C.novo("d4", 62.5, 16.5);
    C.vai("b", 0.2, 0.38, 44.2, 36.2, "l"); t1 = serve(0.4); C.vai("a", 0.2, t1, rx, ry, "in"); c.livres = [];
  }
  c.t = t1; c.x = rx; c.y = ry;
}
const INI: Record<string, [number, number]> = {meio: [48, 60.5], int: [46, 46], ea: [48, 31], bico: [25, 25], ponta: [10, 36], area: [35, 25], longe: [47, 42]};
// jogada individual: de onde quem marca parte com a bola (ou como ele fica com ela)
function solo(c: Ctx, ini: string, v = "") {
  const {C} = c;
  C.novo("g", 50, 2.6);
  if (ini === "costas") {  // recebe de costas para o gol, com o zagueiro colado
    C.novo("c1", 39, 41); C.bolaEm(0, 39, 41 - PE); C.novo("a", 51, 23.5);
    zaga(c, [51.6, 18.8], [41, 24], [61, 22]);
    C.toque(0.12); C.bolaVai(0.12, 0.44, 51, 23.5 + PE - 0.5);
    c.t = 0.48; c.x = 51; c.y = 23.5; c.livres = ["d1"]; return;
  }
  const [x, y] = INI[ini];
  if (v === "rouba") {  // toma a bola de um adversário que saía jogando
    zaga(c, [x, y - 6], [55, y - 30], [44, y - 40]);
    C.bolaEm(0, x, y - 6 + PE); C.vai("d1", 0, 0.3, x + 0.5, y - 3.5, "l"); C.bolaVai(0, 0.3, x + 0.5, y - 3.5 + PE);
    C.novo("a", x + 4, y + 6.4); C.vai("a", 0, 0.3, x + 1, y + 3.4, "in"); C.toque(0.3);
    C.vai("a", 0.3, 0.64, x - 1.6, y - 1.8, "l"); C.bolaVai(0.3, 0.64, x - 1.6, y - 1.8 - PE); C.vai("d1", 0.3, 0.7, x + 4, y + 1, "out");
    c.t = 0.64; c.x = x - 1.6; c.y = y - 1.8; c.livres = ["d2", "d3"]; return;
  }
  C.novo("a", x, y + 4.5); C.bolaEm(0, x, y + 4.5 - PE); C.vai("a", 0, 0.24, x, y, "l"); C.conduz("a", 0, 0.24);
  if (v === "contra") { zaga(c, [53, y - 30], [43, y - 40]); C.vai("d1", 0, 1.3, 55, 24, "l"); C.vai("d2", 0, 1.2, 46.5, 17, "l"); c.livres = []; }
  else if (ini === "meio") zaga(c, [x + 3, y - 15], [x - 5, y - 29], [56, 22]);
  else if (ini === "int") zaga(c, [x + 1.5, y - 11], [x - 4, y - 22], [x + 6, y - 31]);
  else if (ini === "ea") zaga(c, [x + 1, y - 9], [x - 9.5, y - 9.5], [59, 20]);
  else if (ini === "longe") zaga(c, [x + 2.5, y - 13], [x - 8.5, y - 15], [57, 25]);
  else if (ini === "bico") zaga(c, [x + 6.5, y - 7], [43, 13], [55, 15]);
  else if (ini === "ponta") zaga(c, [x + 4, y - 9], [29, 21], [47, 15]);
  else zaga(c, [x + 5.5, y - 6], [x + 13, y - 9.5], [57, 13]);
  // um companheiro acompanha a jogada, mais atrás
  C.novo("c1", entre(x + (x < 30 ? 30 : 22), 8, 92), Math.min(75, y + 7)); C.vai("c1", 0.1, 1.3, x < 30 ? 56 : 66, Math.max(20, y - 14), "l");
  c.t = 0.24; c.x = x; c.y = y;
}
const INI_B: Record<string, [number, number]> = {fundo: [12, 16], ponta: [9, 34], ea: [35, 33], area: [24, 21], int: [38, 48], meio: [46, 70]};
const ALVO_A: Record<string, [number, number]> = {pa: [51.5, 9.8], pen: [50, 16.8], m: [50.5, 13.4], ea: [50, 25.5], lado: [59, 19], area: [53, 17]};
// jogada de quem dá o passe: de onde parte, o drible (1 ou 2 marcadores, caneta ou arrancada), como serve e onde
function driblaEServe(c: Ctx, ini: string, dri: string, serv: string, alvo: string, qual = "") {
  const {C} = c, [x, y] = INI_B[ini], [ax, ay] = ALVO_A[alvo];
  C.novo("g", 48.8, 2.6);
  C.novo("b", x, y + 4.5); C.bolaEm(0, x, y + 4.5 - PE); C.vai("b", 0, 0.22, x, y, "l"); C.conduz("b", 0, 0.22);
  zaga(c, [x + 3, y - 9], [x + 9, y - 17], [ax + 4, ay + 7]); c.livres = ["d1", "d2"];
  c.t = 0.22; c.x = x; c.y = y;
  if (dri === "arr") {  // arrancada desde o meio: atrai a marcação
    const t1 = c.t + 1; C.vai("b", c.t, t1, 44, 30, "l"); C.conduz("b", c.t, t1);
    C.vai("d1", c.t, t1, 46, 24.5, "l"); C.vai("d2", c.t + 0.1, t1, 41.5, 23.5, "l"); c.t = t1; c.x = 44; c.y = 30;
  } else dribles(c, "b", dri === "2" ? 2 : 1, dri === "can" ? dri : qual, serv === "tras" || ini === "fundo" ? 6.2 : 8);
  const alto = serv === "alto", u = C.bolaFim(), ty = alto ? ay : ay - PE, t0 = c.t + 0.05;
  const d = dist(u[1], u[2], ax, ty), t1 = t0 + Math.max(0.26, alto ? peloAlto(d, 0.45) : rasteira(d, serv === "rast" ? 1.25 : 1));
  C.toque(t0); C.bolaVai(t0, t1, ax, ty, alto, alto ? 0.75 : 0, 0, true);
  C.novo("a", ax + 4, ay + 13.5); C.vai("a", t1 - 0.5, t1, ax, ay, "in");
  C.vai("d3", t1 - 0.45, t1 + 0.1, ax + 5.6, ay + 1.5);
  C.vai("g", t0, t1, ax < 50 ? 48.4 : 51, 2.7);
  c.t = t1; c.x = ax; c.y = ay; c.livres = [];
}
// erro da defesa: saída de bola errada, recuo fraco para o goleiro ou a bola tomada na pressão
function erro(c: Ctx, v: string) {
  const {C} = c;
  C.novo("g", 50, 2.8);
  if (v === "saida") {  // o passe entre os zagueiros fica no meio do caminho
    zaga(c, [37, 21.5], [62, 23.5]); C.novo("a", 54, 34.5); C.novo("c1", 39, 37);
    C.bolaEm(0, 38.6, 24.6); C.toque(0.28); C.bolaVai(0.28, 0.66, 50.6, 25.2);
    C.vai("a", 0.3, 0.66, 50.6, 28.6, "in"); C.vai("d2", 0.5, 0.95, 57, 24.5); C.vai("d1", 0.5, 1, 42, 21);
    c.t = 0.68; c.x = 50.6; c.y = 28.6; c.livres = [];
  } else if (v === "recuo") {  // o recuo sai fraco: o atacante chega antes do goleiro
    zaga(c, [41, 33.5], [58, 27]); C.novo("c1", 38.5, 40); C.novo("a", 55.5, 31);
    C.bolaEm(0, 41.6, 30.4); C.vai("c1", 0, 0.3, 40, 37, "l");
    C.toque(0.26); C.bolaVai(0.26, 0.74, 48.6, 15.4);
    C.vai("a", 0.3, 0.76, 49.2, 19, "in"); C.vai("g", 0.42, 0.84, 49.6, 9.4, "s"); C.vai("d2", 0.45, 1, 55, 20.5);
    c.t = 0.78; c.x = 49.2; c.y = 19; c.livres = []; c.gk = "saiu";
  } else {  // pressiona quem sai jogando e toma a bola
    zaga(c, [50, 25.5], [38, 23], [61, 22]); C.novo("a", 52, 38.5); C.novo("c1", 40, 40);
    C.bolaEm(0, 50, 25.5 + PE); C.vai("a", 0, 0.38, 50.5, 31.4, "in"); C.toque(0.38);
    C.vai("a", 0.38, 0.58, 53.5, 26, "l"); C.bolaVai(0.38, 0.58, 53.5, 26 - PE); C.vai("d1", 0.38, 0.75, 47, 28.5, "out");
    C.vai("d3", 0.4, 0.9, 59, 21);
    c.t = 0.6; c.x = 53.5; c.y = 26; c.livres = [];
  }
}

// ---------- o que quem marca faz com a bola ----------
// em metros e segundos de verdade: uma jogada individual é toda feita de distâncias curtas
export const seg = (s: number) => s / RITMO, met = (m: number) => m / METRO;
/** cada drible: quanto tempo antes da arrancada ele começa a fintar (s) e a que velocidade anda enquanto finta (m/s) */
const FINTA: Record<TipoDrible, [number, number]> = {finta: [0.42, 3.4], pedalada: [0.5, 3.2], elastico: [0.38, 3], corte: [0.36, 2.2], caneta: [0.3, 3.4], chapeu: [0.2, 3], giro: [0.4, 1], goleiro: [0.42, 3.6]};
// passa por um marcador: chega controlando a bola, finta a pouco mais de 1 m dele para um lado e arranca pelo outro (s: 1, para
// +x). av: o quanto avança (unidades); abre: o quanto sai para o lado (m). O marcador recua de frente para ele, vai na finta e
// fica para trás
function dribla(c: Ctx, k: string, tipo: TipoDrible, s: 1 | -1, av: number, {abre = 2.3, vezes = 1, cai = false} = {}) {
  const {C} = c, x0 = c.x, y0 = c.y, reto = tipo === "caneta", [tf0, vf] = FINTA[tipo], tf = tf0 + 0.34 * (vezes - 1), total = av * METRO;
  const sai = reto ? entre(total * 0.6, 2.5, 3) : entre(total * 0.42, 1, 2.3), F = Math.min(tf * vf, Math.max(0.6, total * 0.4)), A = Math.max(0.3, total - sai - F);
  const tF = c.t + seg(A / 5.4), tb = tF + seg(tf), xb = x0 - (reto ? 0 : s * met(0.3)), yb = y0 - met(A + F), x1 = x0 + s * met(reto ? 0.62 : abre), y1 = yb - met(sai), tE = tb + seg(Math.hypot(sai, reto ? 1.6 : abre) / 5.8);
  // o marcador: recua, vai na finta (ou abre as pernas) e só então vira
  const yd = yb - PE - met(tipo === "corte" ? 1.5 : 1.15), d = zagueiro(c, x0 + s * met(0.1), yd + met(0.8), c.t + seg(0.1)), tR = tb - seg(0.14);
  C.vai(d, c.t + seg(0.1), tR, x0 - (reto ? 0 : s * met(0.1)), yd, "l");
  if (reto) C.vai(d, tb + seg(0.3), tb + seg(0.7), x0 - s * met(0.5), yd - met(0.3), "out");
  else C.vai(d, tR, tb + seg(0.36), x0 - s * met(tipo === "corte" ? 1.7 : 1.3), yd + met(tipo === "corte" ? 1.3 : 0.2), "out");
  C.vai(k, c.t, tF, x0, y0 - met(A), "l"); C.vai(k, tF, tb, xb, yb, "l"); C.toque(tb);
  if (tipo === "elastico") C.toque(tb - seg(0.2)); else if (tipo === "corte") C.toque(tF);  // no corte, ele prende a bola antes
  if (reto) {  // a bola passa por entre as pernas do marcador; ele, por fora
    const tm = lerp(tb, tE, 0.5); C.conduz(k, c.t, tb); C.vai(k, tb, tm, x0 + s * met(1.5), yd + PE * 0.5, "l"); C.vai(k, tm, tE, x1, y1, "l"); C.bolaVai(tb, tE, x1, y1 - PE, false, 0, 0, true);
  } else {  // sai mais para o lado e só então para a frente, longe do marcador
    C.vai(k, tb, lerp(tb, tE, 0.5), x0 + s * met(abre * 0.62), yb - met(sai * 0.3), "l"); C.vai(k, lerp(tb, tE, 0.5), tE, x1, y1, "l"); C.conduz(k, c.t, tE);
  }
  C.dribles.push({k, de: d, tipo, ini: tF, t: tb, lado: s, ...(vezes > 1 ? {vezes} : {}), ...(cai ? {cai: true as const} : {})});
  c.t = tE; c.x = x1; c.y = y1;
}
// em sequência, um para cada lado. qual: o que a frase diz (ped, ela, can; ped2: duas pedaladas; chao: o marcador cai); sem ela,
// é sorteado, sem repetir
export function dribles(c: Ctx, k: string, n: number, qual = "", passo = 10) {
  let s: 1 | -1 = c.x < 50 ? 1 : -1, era: TipoDrible | "" = "";
  for (let j = 0; j < n; j++) {
    const sorte: TipoDrible[] = (["finta", "pedalada", "elastico", "corte"] as const).filter(x => x !== era), tipo: TipoDrible = qual.startsWith("ped") ? "pedalada" : qual === "ela" ? "elastico" : qual === "can" ? "caneta" : sorte[Math.floor(c.r("drible" + j) * sorte.length)];
    dribla(c, k, tipo, s, entre((c.y - (c.prox === "driG" ? 21 : 13)) / (n - j), 3, passo), {vezes: qual === "ped2" || (tipo === "pedalada" && !qual && c.r("vezes") < 0.4) ? 2 : 1, cai: qual === "chao" && j === n - 1}); era = tipo; s = -s as 1 | -1;
  }
}
export function acao(c: Ctx, nome: string, qual = "") {
  const {C} = c, k = "a", dir = c.x < 50 ? 1 : -1, lado = -dir;  // dir: para o meio; lado: para a lateral
  const leva = (t1: number, x: number, y: number, cv: Curva = "l") => { C.vai(k, c.t, t1, x, y, cv); C.conduz(k, c.t, t1); c.t = t1; c.x = x; c.y = y; };
  // leva a bola dx e dy metros, a v m/s
  const anda = (dx: number, dy: number, v: number) => leva(c.t + seg(Math.hypot(dx, dy) / v), c.x + met(dx), c.y + met(dy));
  if (nome === "dom") leva(c.t + 0.24, c.x + dir * 1.2, c.y - 1.2);  // domina
  else if (nome === "aj") leva(c.t + 0.34, c.x + dir * 4, c.y - 0.8);  // ajeita para a perna boa
  else if (nome === "cond") leva(c.t + 0.3, c.x + dir, c.y - 7.5);
  else if (nome === "av") {  // avança para o gol
    const ny = Math.max(15, c.y - 12), nx = c.x + (50 - c.x) * 0.25;
    leva(c.t + Math.max(0.3, dist(c.x, c.y, nx, ny) / 32), nx, ny);
  } else if (nome === "corre") {  // carrega a bola até a área
    const nx = c.x < 50 ? 41 : 59, ny = 20.5;
    leva(c.t + Math.max(0.3, dist(c.x, c.y, nx, ny) / 42), nx, ny);
  } else if (nome === "diag") leva(c.t + 0.48, c.x + dir * 13, c.y - 10);  // entra na diagonal
  else if (nome === "gira") {  // de costas para o gol, com o marcador nas costas: puxa a bola para o lado, gira o corpo e sai
    const x0 = c.x, y0 = c.y, t0 = c.t, by = C.bolaFim()[2], ta = t0 + seg(0.36), t1 = ta + seg(0.42), t2 = t1 + seg(0.56), d = zagueiro(c, x0 - dir * met(0.1), by - met(1.5), t0), x1 = x0 + dir * met(2.1), y1 = by - met(2.7);
    C.toque(t0); C.vai(k, ta, t1, x0 + dir * met(0.8), y0 + met(0.1), "l"); C.vai(k, t1, t2, x1, y1 + PE, "l");
    // a bola: amortece, vai para o lado, longe do marcador, e contorna os dois
    C.bolaVai(t0, ta, x0 + dir * met(0.15), by + met(0.12), false, 0, 0, true); C.toque(ta); C.bolaVai(ta, t1, x0 + dir * met(1.25), by - met(0.6), false, 0, 0, true); C.toque(t1); C.bolaVai(t1, t2, x1, y1, false, 0, 0, true);
    C.vai(d, ta, t1 + seg(0.15), x0 - dir * met(0.8), by - met(1.3), "out");
    C.dribles.push({k, de: d, tipo: "giro", ini: t0, t: t1, lado: dir}); c.t = t2; c.x = x1; c.y = y1 + PE;
  } else if (nome === "corta") {  // corte seco: o zagueiro passa reto
    dribla(c, k, "corte", dir, 6, {abre: 2.8});
  } else if (nome === "dri1" || nome === "dri2" || nome === "dri3") dribles(c, k, +nome[3], qual);
  else if (nome === "chap") {  // chapéu: a bola por cima do zagueiro, ele por fora, e a pega do outro lado sem deixar cair
    const t0 = c.t + seg(0.05), t1 = t0 + seg(1.25), tm = lerp(t0, t1, 0.5), x0 = c.x, y0 = c.y, by = y0 - PE, d = zagueiro(c, x0, by - met(1.9), t0), fx = x0 + dir * met(0.6), fy = y0 - met(5);
    C.toque(t0); C.bolaVai(t0, t1, fx, fy - 2, true, 0.31, 0, true);
    C.vai(k, t0, tm, x0 + dir * met(1.7), y0 - met(2.6), "l"); C.vai(k, tm, t1, fx, fy, "l");
    C.vai(d, t0 + seg(0.15), t0 + seg(0.7), x0 - dir * met(0.4), by - met(2.7), "out");
    C.dribles.push({k, de: d, tipo: "chapeu", ini: t0 - seg(0.2), t: t0, lado: dir}); c.t = t1; c.x = fx; c.y = fy;
  } else if (nome === "peito") {  // mata no peito, e a bola cai na frente dele
    const t1 = c.t + seg(0.42); C.toque(c.t); C.bolaVai(c.t, t1, c.x + dir * 0.8, c.y - 1.6, true, 0.2, 0, true); C.vai(k, c.t, t1, c.x + dir * 0.8, c.y - 1, "l"); c.t = t1; c.x += dir * 0.8; c.y -= 1;
  } else if (nome === "arr") {  // arrancada: o marcador fica para trás
    const d = zagueiro(c, c.x + dir * 2.5, c.y - 6, c.t + 0.02), t0 = c.t, x0 = c.x, y0 = c.y;
    leva(t0 + seg(1.8), x0 - dir * 2, y0 - 19); C.vai(d, t0 + seg(0.25), t0 + seg(1.8), x0 + dir * 1.5, y0 - 13, "in");
  } else if (nome === "driG") {  // dribla o goleiro: ele sai, quem marca finge que vai chutar, vai por fora e fica com o gol vazio
    if (c.y > 21) leva(c.t + Math.max(0.25, (c.y - 19.5) / 17), c.x + (50 - c.x) * 0.3, 19.5);
    const s: 1 | -1 = c.x < 50 ? -1 : 1, t0 = c.t, x0 = c.x, y0 = c.y, tb = t0 + seg(0.46), t1 = tb + seg(0.5), t2 = t1 + seg(0.36); c.vivo?.guarda(c, Math.max(0, tb - seg(1.1)));
    C.vai("g", tb - seg(1.1), tb - seg(0.2), x0 - s * 0.4, Math.max(8, y0 - PE - met(3.6)), "out");
    C.vai(k, t0, tb, x0 - s * met(0.2), y0 - met(1.4), "l"); C.vai(k, tb, t1, x0 + s * met(2.3), y0 - met(2.7), "l"); C.vai(k, t1, t2, x0 + s * met(2.5), y0 - met(4.6), "l"); C.conduz(k, t0, t2);
    C.toque(tb); C.pula(tb - seg(0.06), tb + seg(0.46), x0 - s * met(1.9), Math.max(8, y0 - PE - met(3.2)));
    C.dribles.push({k, de: "g", tipo: "goleiro", ini: t0, t: tb, lado: s}); c.t = t2; c.x = x0 + s * met(2.5); c.y = y0 - met(4.6); c.gk = "vaz";
  } else if (nome === "fora") {  // por fora do lateral, até entrar na área
    dribla(c, k, "finta", lado as 1 | -1, 9); anda(-lado * 5.4, -(c.y - 13.5) * METRO, 6.6);
  } else if (nome === "dentro") {  // corta para dentro
    dribla(c, k, c.r("drible0") < 0.5 ? "corte" : "elastico", dir, 6.5, {abre: 2.6}); anda(dir * 5.2, -1.6, 6);
  }
}

// ---------- a finalização ----------
// ninguém fica no caminho da bola: quem está na linha do chute (fora o goleiro) dá um passo para o lado em que já está
function abre(c: Ctx, t0: number, x0: number, y0: number, x1: number, y1: number) {
  if (c.vivo) return c.vivo.abre(c, t0, x0, y0, x1, y1);
  const {C} = c, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  for (const [k, at] of C.atores) {
    if (at.papel === "a" || at.papel === "g") continue;
    const [px, py] = C.em(k, t0), s = ((px - x0) * dx + (py - y0) * dy) / l2;
    if (s < 0.08 || s > 1.02) continue;
    const qx = x0 + dx * s, qy = y0 + dy * s, d = dist(px, py, qx, qy);
    if (d >= 4.6) continue;
    const nx = d > 0.3 ? (px - qx) / d : px < 50 ? -1 : 1, ny = d > 0.3 ? (py - qy) / d : 0;
    const q = C.q(k), ini = Math.max(q[q.length - 1][0], t0 - 0.32);
    C.vai(k, ini, Math.max(t0, ini + 0.24), qx + nx * 5, qy + ny * 5);
  }
}
// o tipo do chute, onde a bola entra (c: um canto; cp: o canto mais perto; cz: cruzado; ang e angz: no ângulo; m, alto,
// bx; esq e dir: o canto, sem depender de onde ele chuta) e o que o goleiro faz (sai: fecha o ângulo; ctr: no contrapé;
// par: só olha)
// o goleiro sai do gol e fecha o ângulo em (x, y), no instante do chute
function sai(C: Cena, t0: number, x: number, y: number) { const t = Math.max(0, t0 - 0.5); C.larga("g", t); C.vai("g", t, t0, x, y, "out"); }
// a cobertura: ele fica no meio do caminho, onde a bola passa mais alta, e depois dela volta para o gol, ao lado dela
function encobre(C: Cena, t0: number, tL: number, bx: number, by: number, gx: number) {
  const x = lerp(bx, gx, 0.52), y = by * 0.48; sai(C, t0, x, y); C.vai("g", lerp(t0, tL, 0.6), tL + 0.35, gx + (x < gx ? -3.4 : 3.4), Math.max(2.4, y * 0.4));
}
/** a que altura cada chute chega ao gol (de h a h; o travessão fica em 0,9): o rasteiro e o toque curto vão pelo chão; os outros, à
 *  meia altura, uns mais e outros menos */
const SOBE: Record<string, [number, number]> = {bomba: [0.18, 0.6], vol: [0.12, 0.5], prim: [-0.08, 0.42], bate: [-0.05, 0.45], col: [0.16, 0.58], curva: [0.3, 0.6], firme: [0.12, 0.4], pen: [-0.05, 0.3]};
const aAltura = (c: Ctx, tipo: string) => { const f = SOBE[tipo]; if (!f) return 0; const h = lerp(f[0], f[1], c.r("altura")); return h < 0.05 ? 0 : h; };
/** quanto ele anda depois do chute (m) */
const PASSOS: Record<string, number> = {bomba: 1.7, vol: 0.7, prim: 1.1, bate: 1.3, rast: 1.3, curva: 1, col: 0.9, saida: 1, emp: 0.9, toque: 0.5, cob: 0.5, cab: 0.8, desvio: 0.6, carr: 1.3, peixe: 1.5};
export function chute(c: Ctx, tipo: string, dest: string, gk = "") {
  const {C} = c, cab = tipo === "cab" || tipo === "peixe";
  let t0 = c.t + (cab ? 0 : 0.03);
  if (tipo === "carr") { C.vai("a", t0, t0 + 0.14, c.x + (50 - c.x) * 0.2, c.y - 2.6, "in"); t0 += 0.14; C.bolaEm(t0, C.bolaFim()[1], C.bolaFim()[2]); }
  // no canto, uns mais perto da trave do que outros; no rebote, longe de onde o goleiro caiu
  const [, bx, by] = C.bolaFim(), beira = 45.1 + c.r("beira") * 1.5, perto = c.x < 50 ? beira : 100 - beira, longe = 100 - perto, caido = c.gk === "cai";
  const gx = caido ? (dest === "m" ? 52.6 : 54) : dest === "m" ? 50 + (c.r("m") - 0.5) * 3 : dest === "alto" ? 50 + (c.r("m") - 0.5) * 5 : dest === "cz" || dest === "angz" ? longe : dest === "cp" ? perto : dest === "esq" ? beira : dest === "dir" ? 100 - beira
    : dest === "bx" ? (c.r("bx") < 0.5 ? 46.6 : 53.4) : c.r("canto") < 0.5 ? perto : longe;
  const alto = dest === "ang" || dest === "angz" || dest === "alto", d = dist(bx, by, gx, 0); if (c.gk !== "cai" && c.gk !== "vaz") c.vivo?.guarda(c, t0);
  const dur = tipo === "cob" ? COBRE / RITMO : forte(d, VEL[tipo]), g = C.em("g", t0), modo = gk || c.gk, tL = t0 + dur, hL = alto ? 0.8 : cab ? 0.15 : aAltura(c, tipo), efeito = (gx > bx ? -1 : 1) * ((EFEITO as Record<string, number>)[tipo] ?? 0), ar = tipo === "cob" || tipo === "curva" || hL > 0;
  C.toque(t0);
  if (tipo !== "desvio") abre(c, t0, bx, by, gx, 0);
  // depois de bater, ele segue um ou dois passos, de acordo com a força; no carrinho, no peixinho e quando cai, fica no chão um pouco
  const vai = PASSOS[tipo] ?? 1, no = dist(bx, by, gx, 0) || 1, [ax, ay] = C.em("a", t0), [px, py] = C.em("a", t0 - seg(0.25)), vx = (ax - px) * METRO / 0.25, vy = (ay - py) * METRO / 0.25, v = Math.min(8, Math.hypot(vx, vy));
  // quem vem correndo não para de uma vez: segue no embalo enquanto freia
  if (v > 3.4) { const d = v * v / 13, k = d / Math.hypot(vx, vy) * 0.75, s = d * 0.25 / no; C.vai("a", t0, t0 + seg(2 * d / v), ax + met(vx * k + (gx - bx) * s), Math.max(3, ay + met(vy * k - by * s)), "out"); }
  else C.vai("a", t0, t0 + seg(0.32 + 0.2 * vai), c.x + (gx - bx) / no * met(vai), c.y - by / no * met(vai), "out");
  C.cai = tipo === "vol" ? c.r("cai") < 0.6 : (tipo === "prim" || tipo === "bate") && c.r("cai") < 0.25;
  if (C.cai || tipo === "carr" || tipo === "peixe") C.fica("a", t0 + seg(1.35));
  if (c.fim && c.fim !== "gol") {
    perde(c, c.fim, {t0, tL, bx, by, gx, alto, hL, ar, cob: tipo === "cob", efeito, modo, g, vel: VEL[tipo]});
    return;
  }
  // o goleiro
  if (modo === "sai") {  // sai nos pés do atacante; a bola passa ao lado dele
    if (tipo === "cob") encobre(C, t0, tL, bx, by, gx);
    else { const fx = lerp(g[0], bx, 0.45), fy = Math.min(11, lerp(g[1], by, 0.45)); sai(C, t0, fx, fy); C.vai("g", t0, t0 + 0.22, fx + (gx < fx ? 1.6 : -1.6), fy + 0.6, "out"); }
  } else if (modo === "ctr") C.pula(t0 - 0.05, t0 + 0.24, g[0] + (gx < 50 ? 3.4 : -3.4), 2.6);  // já ia para o outro lado
  else if (!modo && tipo !== "desvio") { const y = c.vivo ? entre(g[1] * 0.72, 1.6, 6) : 2.3, s = c.vivo ? y / (by || 1) : 0; C.pula(t0 + 0.07, lerp(tL, t0, s) + 0.08, lerp(g[0], lerp(gx, bx, s), alto ? 0.5 : 0.62), y); }
  // a bola: até a linha e até a rede
  if (tipo === "desvio") {  // bate no zagueiro e muda de direção: o goleiro já tinha ido para o outro canto
    const ox = 100 - gx, mx = lerp(bx, ox, 0.45), my = lerp(by, 0, 0.45), tM = t0 + dur * 0.45, z = zagueiro(c, mx + 0.6, my - 1.2, tM - 0.05);
    C.vai(z, tM, tM + 0.2, mx + 0.6, my - 0.4, "l");
    C.bolaVai(t0, tM, mx, my, true, 0.05, 0, true); C.toque(tM); C.pula(t0 + 0.05, tM + 0.16, lerp(g[0], ox, 0.75), 2.4);
    C.bolaVai(tM, tL + 0.1, gx, 0, true, 0.3, 0, true); C.tGol = tL + 0.1;
  } else if (dest === "bx") {  // para baixo: quica antes da linha e entra
    const tQ = lerp(t0, tL, 0.7); C.bolaVai(t0, tQ, lerp(bx, gx, 0.7), by * 0.3, true, 0, 0, true); C.quica = tQ; C.bolaVai(tQ, tL, gx, 0, true, 0.16, 0, true); C.tGol = tL;
  } else { C.bolaVai(t0, tL, gx, 0, ar, hL, efeito, true); C.tGol = tL; }
  rede(C, gx, alto);
}
// a grande chance que não entra: o goleiro pega (ou fecha o ângulo e a bola bate nele), a bola explode na trave (ou no
// travessão, se ia pelo alto), sai rente à trave (ou por cima) ou um defensor tira em cima da linha. tGol é o instante em
// que tudo se decide: a bola na mão do goleiro, na trave, na linha de fundo ou no pé do zagueiro
interface Chute {t0: number; tL: number; bx: number; by: number; gx: number; alto: boolean; hL: number; ar: boolean; cob: boolean; efeito: number; modo: string; g: [number, number]; vel: number}
function perde(c: Ctx, fim: Exclude<FimLance, "gol">, {t0, tL, bx, by, gx, alto, hL, ar, cob, efeito, modo, g, vel}: Chute) {
  const {C} = c, lado = gx < 50 ? -1 : 1;
  // o goleiro que sai nos pés: fecha o ângulo e fica para trás
  const fecha = () => { if (cob) return encobre(C, t0, tL, bx, by, gx); const fx = lerp(g[0], bx, 0.45), fy = Math.min(11, lerp(g[1], by, 0.45)); sai(C, t0, fx, fy); C.vai("g", t0, t0 + 0.22, fx + (gx < fx ? 1.6 : -1.6), fy + 0.6, "out"); };
  if (fim === "def" && modo === "sai" && cob) {  // ele volta de costas, olhando a cobertura, pega a bola quando ela cai e a traz para o peito
    const s = 0.8, tD = lerp(t0, tL, s), x = lerp(bx, gx, s), y = by * (1 - s), z = Math.max(1.6, y - 0.8);
    sai(C, t0, lerp(bx, gx, 0.6), by * 0.4); C.vai("g", t0 + 0.12, tD, x, z);
    C.bolaVai(t0, tD, x, y, true, GRAVIDADE * (COBRE * COBRE) * s * (1 - s) / 2 / ALTURA, 0, true); C.toque(tD); C.tGol = tD; C.gx = x; C.segura = true;
    const {bola} = C, h = bola[bola.length - 1][3]; bola.push([tD + 0.06, x, y - 0.12, h - 0.04], [tD + 0.28, x, z + 0.65, 0.47]);
  } else if (fim === "def" && modo === "sai") {  // o goleiro sai nos pés e a bola bate no corpo dele
    const fx = lerp(g[0], bx, 0.5), fy = Math.min(11, lerp(g[1], by, 0.5)), tD = t0 + Math.max(0.1, forte(dist(bx, by, fx, fy), vel));
    sai(C, t0, fx, fy);
    C.bolaVai(t0, tD, fx, fy + 0.8, false, 0, 0, true); C.toque(tD); C.tGol = tD; C.gx = fx;
    C.bolaVai(tD, tD + 0.45, fx + lado * 9, fy + 9, true);
  } else if (fim === "def") {  // voa no canto e espalma para fora da área do gol
    const vai = alto ? 3.7 : 4.1, sy = c.vivo ? entre(g[1] * 0.7, 1.7, 6) : alto ? 1.7 : 2.2, sx = entre(c.vivo ? lerp(gx, bx, sy / (by || 1)) : lerp(50, gx, 0.9), g[0] - vai, g[0] + vai), tD = lerp(t0, tL, c.vivo ? 1 - sy / (by || 1) : 0.9);
    C.pula(t0 + 0.03, tD, sx, sy);
    C.bolaVai(t0, tD, sx, sy, ar, hL, efeito, true); C.toque(tD); C.tGol = tD; C.gx = sx;
    C.bolaVai(tD, tD + 0.45, sx + lado * 10, 7.5, true);
  } else if (fim === "trave") {  // na trave (no travessão, se ia pelo alto) e a bola volta para a área
    const px = alto ? entre(gx, CAMPO.gol[0] + 1.5, CAMPO.gol[1] - 1.5) : lado < 0 ? CAMPO.gol[0] : CAMPO.gol[1];
    if (modo === "sai") fecha(); else C.pula(t0 + 0.07, tL + 0.08, lerp(g[0], gx, 0.6), 2.3);
    C.bolaVai(t0, tL, px, 0.3, ar, alto ? 1 : hL, efeito, true); C.toque(tL); C.tGol = tL; C.gx = px; C.alto = alto;
    C.bolaVai(tL, tL + 0.5, lerp(px, 50, 0.45), 11.5, true);
  } else if (fim === "fora") {  // rente à trave ou por cima do gol
    const fx = alto ? entre(gx, CAMPO.gol[0] + 1, CAMPO.gol[1] - 1) : lado < 0 ? CAMPO.gol[0] - 2.2 : CAMPO.gol[1] + 2.2;
    if (!cob) tL = t0 + forte(dist(bx, by, fx, 0), vel);
    if (modo === "sai") fecha(); else C.pula(t0 + 0.07, tL + 0.08, lerp(g[0], gx, 0.6), 2.3);
    // (de perto, ela passa raspando o travessão: mais alta que isso, subiria a perder de vista)
    C.bolaVai(t0, tL, fx, 0, ar, alto ? entre(0.9 + by * 0.025, 1.05, 1.25) : hL, efeito, true); C.tGol = tL; C.gx = fx; C.alto = alto;
    segueReto(C, fx + (fx - 50) * 0.15, PRA_FORA);
  } else {  // o goleiro já foi; o defensor mais perto chega antes da bola e tira em cima da linha
    const tS = lerp(t0, tL, 0.92), lx = lerp(bx, gx, 0.97);
    if (modo === "sai") fecha(); else C.pula(t0 + 0.05, tS, lerp(g[0], gx, 0.6), 2.6);
    // quem chega mais folgado (o caminho até a linha no tempo que ele tem livre); ninguém a tempo: um defensor que já
    // fazia a cobertura do gol
    const livre = (k: string) => C.q(k)[C.q(k).length - 1][0], folga = (k: string) => { const [x, y] = C.em(k, livre(k)); return dist(x, y, lx, 1.6) / Math.max(0.05, tS - livre(k)); };
    const ds = [...C.atores.keys()].filter(k => k[0] === "d" && livre(k) < tS - 0.2).sort((p, q) => folga(p) - folga(q));
    let z = ds[0];
    if (c.vivo && z) c.vivo.pesa(Math.max(0, folga(z) - 20) * 0.12); else if (!z || folga(z) > 45) { z = "d" + ([...C.atores.keys()].filter(k => k[0] === "d").length + 1); C.novo(z, lx - lado * 6, 7.5); }
    const [zx, zy] = C.em(z, livre(z));
    C.vai(z, Math.max(livre(z), tS - Math.max(0.3, dist(zx, zy, lx, 1.6) / 35)), tS, lx + lado * 0.4, 1.6, "out");
    C.bolaVai(t0, tS, lx, 1, ar, Math.min(hL, 0.09), 0, true); C.toque(tS); C.tGol = tS; C.gx = lx;
    C.bolaVai(tS, tS + 0.45, lx + lado * 15, 13, true); C.vai(z, tS, tS + 0.45, lx + lado * 2, 3, "out");
  }
}
// ---------- quem está sem a bola ----------
/** m/s na tela, em unidades por segundo do roteiro */
const vel = (ms: number) => ms * RITMO / METRO;
/** ninguém chega a menos disso de onde a bola ainda vai passar, nem de outro jogador */
const DA_BOLA = 3.1 / METRO, DE_OUTRO = 1.7 / METRO, ACELERA = 4.2 * RITMO * RITMO / METRO;
/** a jogada já está escrita: quem não toca na bola acompanha. A defesa recua entre ela e o gol, e quem ficou para trás persegue; o
 *  ataque entra na área, atrás da linha da bola. Quem espera a hora de correr já vai trotando para lá. O começo da cena não muda */
export function acompanha(c: Ctx) {
  const {C} = c; C.estica(); const B = C.bola, fim = C.tGol, parados = new Set([...(C.barreira ?? []), ...C.dribles.filter(d => d.cai).map(d => d.de)]);
  const bola = (t: number): [number, number, number] => { let j = 0; while (j < B.length - 2 && B[j + 1][0] < t) j++; const p = B[j], n = B[j + 1] ?? p, s = entre((t - p[0]) / (n[0] - p[0] || 1), 0, 1); return [lerp(p[1], n[1], s), lerp(p[2], n[2], s), lerp(p[3], n[3], s)]; };
  // a distância até o caminho da bola, de t até o fim do lance (a que passa por cima da cabeça não conta) e até os outros
  const caminho: [number, number, number][] = []; for (let t = 0; t < fim + 0.05; t += 0.05) { const [x, y, h] = bola(t); if (h * ALTURA * METRO < 2.4) caminho.push([t, x, y]); }
  const daBola = (x: number, y: number, t: number) => { let m = 99; for (const [s, bx, by] of caminho) if (s >= t - 0.05) m = Math.min(m, dist(x, y, bx, by)); return m; };
  const dosOutros = (k: string, x: number, y: number, t: number) => { let m = 99; for (const o of C.atores.keys()) if (o !== k) { const [ox, oy] = C.em(o, t); m = Math.min(m, dist(x, y, ox, oy)); } return m; };
  // a linha do impedimento: a bola ou o penúltimo defensor (o goleiro é o último)
  const linha = (t: number) => { let m = bola(t)[1]; for (const [k, a] of C.atores) if (a.papel === "d") m = Math.min(m, C.em(k, t)[1]); return m; };

  // quem espera e depois corre
  for (const [k, {papel, q}] of C.atores) if (papel !== "g" && !parados.has(k)) for (let j = 1; j < q.length - 1; j++) {
    const [t0, x0, y0] = q[j - 1], [t1, x1, y1] = q[j]; if (t1 - t0 < 0.3 || t1 > fim || dist(x0, y0, x1, y1) > 0.2) continue;
    // até onde ele vai em linha reta
    let e = j + 1; const ux = q[e][1] - x1, uy = q[e][2] - y1, n = Math.hypot(ux, uy) || 1; while (e + 1 < q.length) { const vx = q[e + 1][1] - q[e][1], vy = q[e + 1][2] - q[e][2], m = Math.hypot(vx, vy); if (m < 0.05 || (vx * ux + vy * uy) / m / n < 0.985) break; e++; }
    const L = dist(x1, y1, q[e][1], q[e][2]), f = Math.min(0.42, vel(2.3) * (t1 - t0) * 0.62 / (L || 1)), [, ex, ey] = q[e]; if (L < 2 || q[e][0] > fim) continue;
    let serve = true; for (let i = 1; i <= 4 && serve; i++) { const t = lerp(t0, t1, i / 4), g = f * (i / 4) ** 1.6, x = lerp(x1, ex, g), y = lerp(y1, ey, g), [bx, by, h] = bola(t); serve = (dist(x, y, bx, by) > DA_BOLA || h > 0.7) && dosOutros(k, x, y, t) > Math.min(DE_OUTRO, dosOutros(k, x0, y0, t)) && (papel === "d" || y >= Math.min(y0, linha(t))); }
    if (!serve) continue;
    for (let i = j; i < e; i++) { q[i][1] = lerp(q[i][1], ex, f); q[i][2] = lerp(q[i][2], ey, f); }
    const meio: Quadro[] = [1, 2, 3].map(i => [lerp(t0, t1, i / 4), lerp(x0, ex, f * (i / 4) ** 1.6), lerp(y0, ey, f * (i / 4) ** 1.6)]); q.splice(j, 0, ...meio); j = e + 3;
  }

  // quem já fez a parte dele
  const gente = [...C.atores].filter(([k, a]) => "bcd".includes(a.papel) && !parados.has(k)), atras = new Map<string, number>();
  for (const [k, {papel, q}] of gente) {
    let [t, x, y] = q[q.length - 1]; if (fim - t < 0.25) continue;
    const p = q[q.length - 2], t0 = t, x0 = x, [bx0, by0] = bola(t), y0 = y, espera = c.vivo ? 0 : 0.1 + 0.16 * c.r("reage" + k); let vx = p && t - p[0] > 1e-3 ? (x - p[1]) / (t - p[0]) : 0, vy = p && t - p[0] > 1e-3 ? (y - p[2]) / (t - p[0]) : 0;
    const v0 = Math.min(1, CORRE * 0.95 / (Math.hypot(vx, vy) || 1)); vx *= v0; vy *= v0;
    while (t < fim + (papel === "d" || c.fim && c.fim !== "gol" ? 0.35 : 0)) {
      const dt = 0.13, n = t + dt, [bx, by] = bola(Math.min(fim, n + 0.12)), dB = dist(bx, by, 50, 0) || 1; let tx = x, ty = y, v = 0;
      if (t >= fim || t < t0 + espera) { /* ainda não reagiu, ou o lance acabou */ }
      else if (papel !== "d") {
        const lado = x < 50 ? -1 : 1; if (y < by + 1) { tx = x + lado * 5; ty = y; v = 2.2; } else { tx = 50 + lado * entre(Math.abs(x - 50), 8, 24); ty = Math.min(y, Math.max(by + 3, 11)); v = dist(x, y, tx, ty) > 7 ? 5.4 : 2.8; }
      } else if (atras.has(k) || dist(x, y, 50, 0) > dB - 1) {  // ficou para trás: corre atrás de quem está com ela
        if (!atras.has(k)) atras.set(k, atras.size); const i = atras.get(k)!; tx = bx + (bx - 50) / dB * 2 + (x < bx ? -1 : 1) * (1.5 + 3 * i); ty = by + PE + 3 + 2.4 * i; v = 6.8;
      } else { tx = x0 + (bx - bx0) * 0.5; ty = entre(y0 + (by - by0) * 0.45, Math.min(7, y0), 70); v = 3.6; }
      const L = dist(x, y, tx, ty), s = L < 0.3 ? 0 : Math.min(vel(v), L / 0.3), ang = Math.atan2(ty - y, tx - x); let achou = false;
      const linhaN = papel === "d" ? 0 : linha(n), bA = daBola(x, y, t), oA = dosOutros(k, x, y, n);
      for (const g of [0, 0.6, -0.6, 1.2, -1.2, 9]) {
        // muda de velocidade aos poucos; se não há por onde ir, freia
        const ox = g === 9 ? 0 : Math.cos(ang + g) * s, oy = g === 9 ? 0 : Math.sin(ang + g) * s, a = Math.hypot(ox - vx, oy - vy), m = Math.min(1, ACELERA * (g === 9 ? 2 : 1) * dt / (a || 1)), wx = vx + (ox - vx) * m, wy = vy + (oy - vy) * m, nx = x + wx * dt, ny = y + wy * dt;
        if (g !== 9 && (nx < 2 || nx > 98 || ny < 5 || daBola(nx, ny, n) < Math.min(DA_BOLA, bA) - 1e-6 || dosOutros(k, nx, ny, n) < Math.min(DE_OUTRO, oA) - 1e-6 || (papel !== "d" && ny < Math.min(y, linhaN)))) continue;
        vx = wx; vy = wy; x = entre(nx, 1, 99); y = entre(ny, 1.4, 76.6); achou = true; break;
      }
      if (!achou) vx = vy = 0; t = n; q.push([t, x, y]);
    }
  }
}
/** para onde alguém ia no instante t (unitário) e a que velocidade (m/s) */
function embalo(C: Cena, k: string, t: number): [number, number, number] { const [x0, y0] = C.em(k, t - 0.18), [x1, y1] = C.em(k, t), d = dist(x0, y0, x1, y1); return d < 0.05 ? [0, 0, 0] : [(x1 - x0) / d, (y1 - y0) / d, d * METRO / 0.18 / RITMO]; }
// quem perdeu a chance para e lamenta
export function lamenta(C: Cena) {
  const q = C.q("a"), t = Math.max(C.tGol + 0.15, q[q.length - 1][0]), [ax, ay] = C.em("a", t);
  const [mx, my, v] = embalo(C, "a", t);
  if (v > 1.2) C.vai("a", t, t + 0.5, ax + mx * met(v * 0.4), Math.max(3, ay + my * met(v * 0.4)), "out"); else C.vai("a", t, t + 0.55, ax + (ax < 50 ? -1.5 : 1.5), ay + 2.4, "out");
}
// a bola que sai pela linha de fundo (ao lado do gol ou por cima dele) vai até depois do fundo da rede
const PRA_FORA = -(CAMPO.rede + 0.6);
// a bola que cruza a linha segue na velocidade em que vinha (e na altura em que está)
function segueReto(C: Cena, x: number, y: number, h = C.bolaFim()[3]): number {
  const B = C.bola, v = C.voos[C.voos.length - 1], p = B[v.a], u = B[v.b], t1 = u[0] + (u[0] - p[0]) * dist(u[1], u[2], x, y) / (dist(p[1], p[2], u[1], u[2]) || 1);
  B.push([t1, x, y, h]); return t1;
}
// a bola morre na rede: cruza a linha entre as traves sem encostar nelas (do jeito que é desenhada, grande), vai até o
// fundo (a rede estufa ali; ver estufaCena) e cai lá dentro, encostada na rede. Dentro do gol ela é desenhada menor
// (DESENHO.dentro), e também não encosta nas traves
function rede(C: Cena, gx: number, alto: boolean) {
  const t = C.tGol, [p0, p1] = CAMPO.gol, {bola: rb, dentro, esc} = DESENHO, x = entre(gx, p0 + rb + 0.2, p1 - rb - 0.2);
  C.canto = entre(gx, p0 + 0.5, p1 - 0.5);
  // o fim do chute vai um pouco para dentro: a correção cresce do último toque até a linha
  const tq = Math.max(0, ...C.toques.filter(q => q < t - 1e-3));
  if (x !== gx) for (const p of C.bola) if (p[0] > tq && p[0] <= t + 1e-6) p[1] += (x - gx) * (p[0] - tq) / (t - tq || 1);
  const naRede = (v: number) => entre(v, p0 + rb * dentro + 0.2, p1 - rb * dentro - 0.2);
  const fundo = segueReto(C, naRede(x + (x - 50) * 0.08), -(CAMPO.rede - 0.25), alto ? 0.15 : 0);
  C.bola.push([fundo + 0.33, naRede(x + (x - 50) * 0.05), -(CAMPO.rede - rb * dentro / esc - 0.15), 0]);
  C.gx = x; C.alto = alto;
}

// ---------- pênalti e falta: a cena inteira ----------
/** a corrida do pênalti em cada jeito de bater: de onde o batedor sai (x, y), em quanto tempo chega à bola (s) e, se ele quebra o ritmo no meio
 *  dela, que parte do caminho faz até aí. Quem bate firme vem de longe e depressa; quem espera o goleiro, devagar */
const CORRIDA: Record<string, [x: number, y: number, s: number, quebra?: number]> = {firme: [55.4, 30.2, 1.5], desloca: [54.4, 27, 1.55, 0.55], meio: [52.6, 27.6, 1.3], cav: [51.6, 28.8, 1.4], alto: [56, 27.2, 1.35], dist: [55, 34, 1.85], ang: [57, 24.6, 1.25], quase: [52.8, 24.8, 1], parad: [54, 28, 1.2]};
// so: só o cobrador e o goleiro (disputa de pênaltis); fim: a cobrança perdida (defesa, trave ou fora). O goleiro fica em cima da linha até a
// batida; o batedor espera parado, atrás da bola, o apito do árbitro
function penalti(c: Ctx, v: string, so = false, fim: FimCobranca = "gol") {
  const {C} = c, by = CAMPO.marca, cx = c.r("canto") < 0.5 ? 45.6 : 54.4, ox = 100 - cx;
  C.novo("g", 50, NA_LINHA.g); C.bolaEm(0, 50, by);
  if (!so) { C.novo("c1", 32, 27.6); C.novo("d1", 39.6, 28.6); C.novo("d3", 46.6, 33.4); C.novo("c2", 60.4, 31); C.novo("d2", 67.6, 28); }
  const parad = v === "parad", [ax, ay, demora, quebra] = CORRIDA[v] ?? CORRIDA.desloca, px = 50.7, py = by + PE + 0.1, k = lerp(0.9, 1.1, c.r("distancia")), ix = px + (ax - px) * k, iy = py + (ay - py) * k, t1 = so ? seg(0.95) : 0.15;
  C.novo("a", ix, iy);
  let t0 = t1 + seg(demora * lerp(0.94, 1.08, c.r("ritmo")));
  if (parad) { const t = t0; C.vai("a", t1, t, 51.4, 22, "in"); t0 = t + seg(0.92); C.vai("a", t0 - seg(0.28), t0, px, py, "l"); }  // corre, para e só então bate
  else if (quebra) { const t = lerp(t1, t0, 0.58); C.vai("a", t1, t, lerp(ix, px, quebra), lerp(iy, py, quebra), "s"); C.vai("a", t, t0, px, py, "in"); }  // segura o passo, à espera do goleiro
  else C.vai("a", t1, t0, px, py, "in");
  // na linha, ele dá um passo para o lado, e volta ao meio antes da batida (ou, na paradinha, antes de pular)
  const passo = t0 - seg(parad ? 2.1 : 1.35); if (passo > 0.05) { const t = passo, d = c.r("passo") < 0.5 ? 1.1 : -1.1; C.vai("g", t, t + seg(0.42), 50 + d, NA_LINHA.g); C.vai("g", t + seg(0.5), t + seg(1), 50, NA_LINHA.g); }
  // onde a bola entra e para onde o goleiro vai
  const gx = v === "meio" || v === "cav" ? 50.2 : v === "alto" ? 50.9 : v === "quase" ? (cx < 50 ? 45.2 : 54.8) : cx, alto = v === "alto" || v === "ang";
  const vel = VEL[parad ? "parad" : v === "alto" || v === "firme" || v === "ang" ? "firme" : "pen"], ate = (x: number, y = 0) => t0 + forte(dist(50, by, x, y), vel), tL = v === "cav" ? t0 + CAVA / RITMO : ate(gx);
  // (os outros só entram na área depois da batida, e correm para onde a bola pode sobrar)
  const entram = (x: number, y: number, ate: number) => { if (!so) ["d3", "c2", "d1", "d2", "c1"].forEach((z, n) => { const t = t0 + 0.05 + 0.04 * n, [zx, zy] = C.em(z, t), vx = x + [1.5, -2.5, -5, 6, -9][n], vy = y + [3, 5, 6.5, 7.5, 9][n], d = dist(zx, zy, vx, vy), s = Math.min(1, (ate - t) * CORRE * 0.62 / (d || 1)); C.vai(z, t, ate, lerp(zx, vx, s), lerp(zy, vy, s), "in"); }); };
  const mergulho = (x: number, quando: number, ate = 1, y = 2) => C.pula(quando, quando + 0.26, lerp(50, x, ate), y), h = alto ? 0.8 : v === "cav" ? 0.32 : v === "meio" ? 0.42 : v === "dist" ? 0 : aAltura(c, v === "firme" ? "firme" : "pen");
  c.t = t0; c.x = px; c.y = py;
  if (fim !== "gol") {
    C.toque(t0); C.gx = cx; C.alto = false;
    if (fim === "def") {  // o goleiro acerta o canto e espalma para o lado
      const tD = ate(lerp(50, cx, 0.94), 2.6); mergulho(cx, t0 - 0.02, 0.92);
      C.bolaVai(t0, tD, lerp(50, cx, 0.94), 2.6, true, 0.08 + c.r("altura") * 0.4, 0, true); C.toque(tD); C.tGol = tD;
      C.bolaVai(tD, tD + 0.45, cx + (cx < 50 ? -11 : 11), 7.5, true); entram(cx + (cx < 50 ? -9 : 9), 8.5, tD + 0.72);
    } else if (fim === "trave") {  // na trave, e a bola volta para a área
      const gt = cx < 50 ? CAMPO.gol[0] : CAMPO.gol[1], tT = ate(gt); mergulho(v === "desloca" ? ox : cx, t0 - 0.01, 0.7);
      C.bolaVai(t0, tT, gt, 0.3, true, 0.1 + c.r("altura") * 0.45, 0, true); C.toque(tT); C.tGol = tT; C.gx = gt;
      C.bolaVai(tT, tT + 0.5, lerp(gt, 50, 0.55), 12.5, true); entram(lerp(gt, 50, 0.55), 12.5, tT + 0.72);
    } else if (v === "alto") {  // isolou: por cima do gol
      const tF = ate(cx); mergulho(cx, t0 + 0.03, 0.45);
      C.bolaVai(t0, tF, lerp(50, cx, 0.5), 0, true, 1.25, 0, true); C.tGol = tF; C.gx = lerp(50, cx, 0.5); C.alto = true;
      segueReto(C, lerp(50, cx, 0.6), PRA_FORA); entram(50, 12, tF + 0.3);
    } else {  // para fora, rente à trave
      const fx = cx < 50 ? CAMPO.gol[0] - 2.3 : CAMPO.gol[1] + 2.3, tF = ate(fx); mergulho(cx, t0 - 0.01, 0.85);
      C.bolaVai(t0, tF, fx, 0, h > 0, h, 0, true); C.tGol = tF; C.gx = fx;
      segueReto(C, fx + (fx - 50) * 0.25, PRA_FORA); entram(50, 12, tF + 0.3);
    }
    return;
  }
  if (v === "desloca") mergulho(ox, t0 - 0.03);
  else if (v === "meio" || v === "cav") mergulho(c.r("lado") < 0.5 ? 45.8 : 54.2, t0 - 0.02);
  else if (parad) mergulho(ox, t0 - seg(0.86), 1, 1);  // a paradinha: ele pula para um lado, rente à linha, e só então a bola vai para o outro
  else if (v === "quase") mergulho(gx, t0 - 0.01, 0.8);
  else if (v === "alto") mergulho(45.8, t0 - 0.01);  // no alto, no meio do gol: ele já caiu para o canto
  else mergulho(gx, t0 + 0.04, 0.55);
  C.toque(t0); C.bolaVai(t0, tL, gx, 0, h > 0, h, 0, true);
  C.tGol = tL; rede(C, gx, alto || v === "cav"); entram(50, 13, tL + 0.25);
}
function falta(c: Ctx, v: string) {
  const {C} = c, [bx, by] = v === "cima" ? [50, 31] : v === "cantog" ? [46.5, 28] : v === "quica" ? [40, 30] : [44, 31.5];
  // a barreira fica a 9,15 m da bola, do lado da primeira trave; o goleiro cobre o outro canto
  const k = CAMPO.raio / dist(bx, by, 46, 0), wx = lerp(bx, 46, k), wy = lerp(by, 0, k);
  C.bolaEm(0, bx, by); C.novo("g", v === "quica" ? 50.6 : 52.2, 2.6);
  [-3.4, 0, 3.4, 6.8].forEach((dx, j) => C.novo("d" + (j + 1), wx + dx + (v === "quica" ? -1.5 : v === "efeito" ? 1.5 : 0), wy)); C.barreira = ["d1", "d2", "d3", "d4"];
  C.novo("a", bx + 3.8, by + 9); C.novo("c1", bx - 6, by + 3.5); C.novo("c2", 61.5, 20.5); C.novo("d5", 63.5, 16.5);
  const t0 = 0.66; C.vai("a", 0.15, t0, bx + 0.7, by + 3.4, "in");
  const perto = 45.7, longe = 54.3;
  let gx = perto, alto = false, tL: number; const ate = (x: number, y = 0, vel = VEL.fal, de: [number, number] = [bx, by]) => forte(dist(de[0], de[1], x, y), vel);
  C.toque(t0);
  if (v === "ang" || v === "cima") {  // por cima da barreira, no ângulo
    alto = true; tL = t0 + ate(gx, 0, 20); C.bolaVai(t0, tL, gx, 0, true, 0.8, -EFEITO.fal, true, 1.3);
    if (v === "ang") C.pula(t0 + 0.24, tL + 0.06, 48.4, 2.3);
  } else if (v === "efeito") {  // por fora da barreira, que ficou um pouco para dentro: sai aberta e fecha no canto
    tL = t0 + ate(gx, 0, 21); C.bolaVai(t0, tL, gx, 0, true, 0.22, EFEITO.fal, true, 0.8); C.pula(t0 + 0.24, tL + 0.06, 48.4, 2.3);
  } else if (v === "baixo") {  // a barreira pula e a bola passa por baixo
    for (const z of ["d1", "d2", "d3", "d4"]) { const [x, y] = C.em(z, 0); C.vai(z, t0, t0 + 0.14, x, y - 1.6, "out"); C.vai(z, t0 + 0.14, t0 + 0.32, x, y, "in"); }
    gx = 47.2; tL = t0 + ate(gx, 0, 24); C.bolaVai(t0, tL, gx, 0, false, 0, 0, true); C.pula(t0 + 0.2, tL + 0.1, 49.6, 2.3);
  } else if (v === "desvio") {  // desvia na barreira e vai para o outro lado
    gx = longe; const mx = wx + 1.6, my = wy + 0.9, tM = t0 + ate(mx, my); C.bolaVai(t0, tM, mx, my, true, 0.3, 0, true); C.toque(tM);
    C.pula(t0 + 0.12, tM + 0.24, 48, 2.4); tL = tM + ate(gx, 0, 16, [mx, my]); C.bolaVai(tM, tL, gx, 0, true, 0.25, 0, true);
  } else if (v === "cantog") {  // no canto do goleiro, que tinha dado o passo para o outro lado
    gx = longe; C.vai("g", t0 - 0.36, t0 + 0.06, 49.8, 2.6); tL = t0 + ate(gx); C.bolaVai(t0, tL, gx, 0, true, 0.1, -EFEITO.fal, true);
    C.pula(t0 + 0.18, tL + 0.06, 52.6, 2.3);
  } else if (v === "cai") {  // sobe muito e cai no ângulo
    alto = true; tL = t0 + ate(gx, 0, 17); C.bolaVai(t0, tL, gx, 0, true, 0.75, -EFEITO.folha, true, 1.2); C.pula(t0 + 0.4, tL, 48.8, 2);
  } else {  // quica: forte, ao lado da barreira; quica na frente do goleiro e entra
    gx = 54.2; const tQ = t0 + ate(51.9, 5.8, 25); C.bolaVai(t0, tQ, 51.9, 5.8, true, 0, 0, true); C.quica = tQ;
    tL = tQ + ate(gx, 0, 19, [51.9, 5.8]); C.pula(t0 + 0.16, tL, 52.8, 2.6); C.bolaVai(tQ, tL, gx, 0, true, 0.3, 0, true);
  }
  C.tGol = tL; rede(C, gx, alto);
  c.t = t0; c.x = bx + 0.7; c.y = by + 3.4;
}
// a comemoração: quem marcou corre para a bandeira do lado dele; quem deu o passe e os companheiros vão atrás
export type Festa = "bracos" | "soco" | "joelhos" | "abraco";
const FESTAS: readonly Festa[] = ["bracos", "soco", "abraco", "joelhos", "bracos", "soco", "abraco"];
export function comemora(c: Ctx) {
  const {C} = c, t = C.tGol + 0.14, livre = Math.max(t, C.q("a")[C.q("a").length - 1][0]), [ax, ay] = C.em("a", livre), lado = ax < 50 ? -1 : 1, tem0 = Math.max(0.3, t + 1.3 - livre);
  // os companheiros, do mais perto ao mais longe; sem ninguém por perto, não há abraço; quem
  // já caiu ao bater não vai ao chão de novo
  const perto = [...C.atores].filter(([, at]) => at.papel === "b" || at.papel === "c").map(([k]): [string, number] => [k, dist(...C.em(k, livre), ax, ay)]).sort((p, q) => p[1] - q[1]), quis = FESTAS[Math.floor(c.r("festa") * FESTAS.length)], festa = quis === "abraco" && !(perto[0]?.[1] < 34) || quis === "joelhos" && livre > t + 0.2 ? "bracos" : quis, abraca = festa === "abraco";
  // corre para a lateral (no abraço, ao encontro do mais perto), por onde não há ninguém no caminho
  const [ox, oy] = abraca ? C.em(perto[0][0], livre) : [50 + lado * 36, 13], L = dist(ax, ay, ox, oy) || 1, anda = abraca ? Math.max(0, Math.min(13, L * 0.5 - 0.8)) : Math.min(L * 0.7, Math.min(18, tem0 * CORRE * 0.72)), [mx, my, v] = embalo(C, "a", livre), rumo = Math.atan2(oy - ay, ox - ax);
  const alvo = (g: number): [number, number] => [entre(ax + Math.cos(rumo + g) * anda, 3, 97), entre(ay + Math.sin(rumo + g) * anda, 3, 70)], outros = [...C.atores].filter(([, at]) => at.papel === "d" || at.papel === "g").map(([k]) => C.em(k, livre + tem0));
  // vira o menos possível em relação a para onde já ia, e nunca corre para dentro do gol
  const vira = (g: number) => v < 1.5 ? 0 : 1 - Math.cos(rumo + g) * mx - Math.sin(rumo + g) * my, noGol = ([x, y]: [number, number]) => y < 9 && Math.abs(x - 50) < 13;
  const folga = ([x, y]: [number, number]) => { let m = 99; for (const [px, py] of outros) for (let s = 0.15; s <= 1; s += 0.1) m = Math.min(m, dist(px, py, lerp(ax, x, s), lerp(ay, y, s))); return m; }, giros = abraca ? [0, 0.25, -0.25] : [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8], custo = (g: number) => Math.abs(g) * 0.55 + vira(g) + (folga(alvo(g)) > 2.6 ? 0 : 2) + (noGol(alvo(g)) ? 3 : 0), g = giros.reduce((m, g) => custo(g) < custo(m) - 1e-9 ? g : m, 0), [fx, fy] = alvo(g);
  C.festa = festa; C.vai("a", livre, livre + (abraca ? Math.min(tem0, Math.max(0.6, anda / 13)) : tem0), fx, fy, v > 2.5 ? "out" : "s");
  perto.forEach(([k], n) => {
    // quem ainda corria na jogada vai logo depois; ninguém corre mais do que pode no tempo que sobra
    const q = C.q(k), ini = Math.max(t + 0.08 * (n + 1), q[q.length - 1][0]), tem = Math.min(abraca ? 1.3 : 0.95, t + 1.3 - ini), [x, y] = C.em(k, ini); if (tem < 0.3) return;
    // no abraço, chegam em volta dele; nas outras, vão na direção dele
    const volta = Math.atan2(y - fy, x - fx) + (n ? (n % 2 ? 0.9 : -0.9) : 0), px = abraca ? fx + Math.cos(volta) * met(0.85) : fx - lado * 4 * (n + 1), py = abraca ? fy + Math.sin(volta) * met(0.85) : fy + 5;
    const cv: Curva = embalo(C, k, ini)[2] > 2 ? "out" : "s", s = Math.min(abraca ? 1 : k === "b" ? 0.6 : 0.3, tem * CORRE / maximo(cv) / (dist(x, y, px, py) || 1)); C.vai(k, ini, ini + tem, lerp(x, px, s), lerp(y, py, s), cv);
  });
}

// ---------- o roteiro de um gol ----------
export const sorteioDe = (sd: number) => (marca: string) => semente(sd, marca) % 1000 / 1000;
/** monta a cena de uma jogada da tabela (sem o elenco); espelha: a jogada vem da direita */
export function montarCena(jogada: string, sd: number, temB: boolean): Omit<Roteiro, "i" | "l" | "cores"> {
  const c = jogar(jogada, sd, temB);
  if (!/^(pen|fal)/.test(jogada)) acompanha(c); comemora(c);
  return fecha(c.C, jogada, ladoDa(jogada) ?? c.r("lado") < 0.5, CAUDA);
}
// o lado que a frase prende (@E, @D); null: sorteado
const ladoDa = (jogada: string) => jogada.includes("@E") ? false : jogada.includes("@D") ? true : null;
// as etapas da jogada, até a bola decidir o lance (fim: a finalização não entra)
function jogar(jogada: string, sd: number, temB: boolean, fim?: FimLance): Ctx {
  const C = new Cena(), r = sorteioDe(sd), c: Ctx = {C, r, q: temB ? "b" : "c1", t: 0, x: 50, y: 30, livres: [], gk: "", ar: 0, costas: false, fim};
  const etapas = jogada.split(" ").filter(x => x[0] !== "@");
  etapas.forEach((etapa, j) => {
    const [nome, ...p] = etapa.split(":"), prox = etapas[j + 1] || "";
    c.ar = prox === "peito" ? 0.5 : prox === "chap" ? 0.16 : prox.startsWith("x:vol") ? 0.31 : prox.startsWith("x:cab") ? 0.7 : prox.startsWith("x:peixe") ? 0.38 : 0; c.costas = prox === "gira"; c.prox = prox;
    if (nome === "cruz") cruz(c, p[0], p[1], p[2], p[3]);
    else if (nome === "sobra") sobra(c, p[0], p[1], p[2]);
    else if (nome === "reb") rebote(c, p[0], p[1]);
    else if (nome === "pas") passe(c, p[0], p[1]);
    else if (nome === "solo") solo(c, p[0], p[1]);
    else if (nome === "da") driblaEServe(c, p[0], p[1], p[2], p[3], p[4]);
    else if (nome === "erro") erro(c, p[0]);
    else if (nome === "pen") penalti(c, p[0]);
    else if (nome === "fal") falta(c, p[0]);
    else if (nome === "x") chute(c, p[0], p[1], p[2]);
    else acao(c, nome, p[0]);
  });
  return c;
}
// espelha (a jogada foi escrita vindo da esquerda), põe o tempo de 0 a 1 e arredonda
export function fecha(C: Cena, jogada: string, esp: boolean, cauda: number): Omit<Roteiro, "i" | "l" | "cores"> {
  C.sobe(t => t); const quando = C.ritmo(); C.sobe(quando); const tGol = quando(C.tGol), T = tGol + cauda, X = (x: number) => Math.round((esp ? 100 - x : x) * 10) / 10, N = (v: number) => Math.round(v * 10) / 10, Tn = (t: number) => Math.round(Math.min(1, quando(t) / T) * 1e4) / 1e4;
  const ordem: Record<Papel, number> = {d: 0, c: 1, g: 2, b: 3, a: 4};
  return {jogada, dur: Math.round(T * 1000 * RITMO),
    atores: [...C.atores.values()].sort((p, q) => ordem[p.papel] - ordem[q.papel]).map(at => ({...at, q: at.q.map(([t, x, y]): Quadro => [Tn(t), X(x), N(y)])})),
    bola: C.bola.map(([t, x, y, h]): QuadroBola => [Tn(t), X(x), N(y), Math.round(h * 1000) / 1000]), arcos: C.voos.filter(v => v.ar || v.curva).map(v => [v.a, v.b]), rolos: C.voos.filter(v => !v.ar && !v.curva && v.b > v.a + 1).map(v => [v.a, v.b]),
    tGol: Tn(C.tGol), gx: X(C.gx), alto: C.alto, toques: C.toques.map(Tn).sort((a, b) => a - b), ...(C.cai ? {cai: true as const} : {}), ...(C.festa ? {festa: C.festa} : {}), ...(C.dribles.length ? {dribles: C.dribles.map(d => ({...d, ini: Tn(d.ini), t: Tn(d.t), lado: (esp ? -d.lado : d.lado) as 1 | -1}))} : {}), ...(C.segura ? {segura: true as const} : {}), ...(C.canto == null ? {} : {canto: X(C.canto)}), ...(C.quica == null ? {} : {quica: Tn(C.quica)}), ...(C.barreira ? {barreira: C.barreira} : {}),
    ...(C.salto ? {salto: {...C.salto, t: Tn(C.salto.t), x: X(C.salto.x), y: N(C.salto.y), ...(C.salto.bola == null ? {} : {bola: Tn(C.salto.bola)})}} : {})};
}

/** quem estava em campo de um lado logo depois do lance i (titulares, trocas, expulsões e lesões sem troca) */
export function emCampoNoLance(P: Pick<Partida, "ev"> & {L: Record<Lado, {ini?: Id[]; on?: Id[]; fora: [Id, string, Id?][]}>}, l: Lado, i: number): Id[] {
  const L = P.L[l], ids = [...(L.ini || L.on || [])], semTroca = new Set(L.fora.filter(x => x[1] === "les").map(x => x[0]));
  for (let j = 0; j <= i && j < P.ev.length; j++) {
    const [, t, id, l2, x] = P.ev[j]; if (l2 !== l) continue;
    if (t === "sub") { const k = ids.indexOf(x as Id); if (k >= 0) ids[k] = id; else if (!ids.includes(id)) ids.push(id); }
    else if (t === "vm" || (t === "les" && semTroca.has(id))) { const k = ids.indexOf(id); if (k >= 0) ids.splice(k, 1); }
  }
  return ids;
}
/** as camisas da cena: as da partida (uniformesDoJogo: o visitante troca para a camisa 2 quando o corpo das duas
 *  camisas 1 se confunde); o goleiro, a cor que mais se distingue das duas e do gramado */
export function coresDaCena(P: Pick<Partida, "h" | "a">, l: Lado): Roteiro["cores"] {
  const u = uniformesDoJogo(P.h, P.a), cam = (k: Kit): CoresCamisa => [k.corpo, k.mangas];
  const kAt = l === "h" ? u.h : u.a, kDef = l === "h" ? u.a : u.h, at = cam(kAt), def = cam(kDef);
  // o goleiro, com a cor de sempre do clube; se ela some entre as camisas ou no gramado, a que mais se destaca
  const folga = (k: string) => Math.min(distCor(k, kAt.principal), distCor(k, kDef.principal), distCor(k, "#2f7a3d") * 1.4), usual = corGoleiro(kDef.s);
  const gol = folga(usual) >= LIM_COR ? usual : [...GOL_CORES, "#ff8a1f", "#35b6ff", "#e85ab0", "#16181c"].map(k => [k, folga(k)] as const).sort((x, y) => y[1] - x[1])[0][0];
  return {at, def, gol, um: {at: kAt.um ? kAt.s : null, def: kDef.um ? kDef.s : null}};
}
/** o roteiro do gol do lance i (null: o lance não é gol): a jogada da frase do narrador, com quem marcou, quem deu o
 *  passe, o goleiro e, no resto da cena, quem estava em campo */
export function roteiroGol(G: Jogo, P: Partida, i: number, onde: Onde = null): Roteiro | null {
  const e = P.ev[i]; if (!e || e[1] !== "gol") return null;
  const cg = comoDoGol(G, P, i), jogada = JOGADAS[cg.grupo][cg.k]; if (!jogada) return null;
  const l = e[3], o: Lado = l === "h" ? "a" : "h", sd = semente(P.h, P.a, i, e[0], "replay"), r = sorteioDe(sd);
  const cena = montarCena(jogada, sd, !!cg.ast);
  escalar(G, P, cena, l, i, r, e[2], e[4] ?? null, cg.gid, onde);
  return {...cena, i, l, cores: coresDaCena(P, l)};
}
// o ponto (x, y) da cena no campo inteiro do campinho, no ataque do time l
export const noCampinho = (l: Lado, x: number, y: number): [number, number] => { const u = 100 - y / CAMPO.fundo * 50, z = CAMPINHO.alt * x / 100; return l === "h" ? [u, z] : [100 - u, CAMPINHO.alt - z]; };
/** onde está cada jogador no campinho da tela, agora (null: ela não sabe) */
export type Onde = ReadonlyMap<Id, readonly [x: number, y: number]> | null;
/** a que distância de um ponto da cena cada jogador está; sem saber onde, a que ele costuma estar com a bola em (x, y): o lugar
 *  dele na formação (casa), puxado para o lado dela (de quem não está em campo, o meio). Só usa o que não muda depois do lance */
function lugares(G: Jogo, casa: Record<Lado, Map<Id, [number, number]>>, l: Lado, x: number, y: number, onde: Onde): (id: Id, time: Lado, px: number, py: number) => number {
  const [bx, bz] = noCampinho(l, x, y), {sobe, abre, fecha} = COM_A_BOLA;
  return (id, d, px, py) => {
    const [qx, qz] = noCampinho(l, px, py), ja = onde?.get(id); if (ja) return dist(ja[0], ja[1], qx, qz);
    const s = G.P[id].s, meu = d === l, [cx, cz] = casa[d].get(id) ?? [40, CAMPINHO.alt / 2], k = d === "h" ? [cx, cz] : [100 - cx, CAMPINHO.alt - cz];
    return dist(k[0] + (bx - 50) * sobe[s], k[1] + (bz - CAMPINHO.alt / 2) * (meu ? abre : fecha)[s], qx, qz);
  };
}
// a cena vista do outro lado do campo
type Espelhada = Pick<Roteiro, "atores" | "bola" | "gx" | "canto" | "salto" | "dribles">;
function espelhar(c: Espelhada) { const X = (x: number) => Math.round((100 - x) * 10) / 10; for (const a of c.atores) for (const q of a.q) q[1] = X(q[1]); for (const q of c.bola) q[1] = X(q[1]); c.gx = X(c.gx); if (c.canto != null) c.canto = X(c.canto); if (c.salto) c.salto = {...c.salto, x: X(c.salto.x)}; if (c.dribles) c.dribles = c.dribles.map(d => ({...d, lado: -d.lado as 1 | -1})); }
// os jogadores da cena: quem finaliza (a), quem deu o passe (b), o goleiro (g) e, no resto do elenco, quem está (ou costuma
// estar) mais perto de onde a cena começa (na defesa, de preferência os defensores); i: o lance (quem estava em campo logo
// depois dele). Quando a frase não diz o lado da jogada, ela vem do lado em que esses jogadores estão
function escalar(G: Jogo, P: Partida, cena: Espelhada & Pick<Roteiro, "jogada" | "arcos">, l: Lado, i: number, r: (marca: string) => number, a: Id, b: Id | null, gk: Id | null, onde: Onde = null) {
  const o: Lado = l === "h" ? "a" : "h", extra: Record<Setor, number> = {D: 0, M: 9, A: 28, G: 60}, gol = goleiroAte(G, P, l, i);
  const livres = {c: emCampoNoLance(P, l, i).filter(id => id !== a && id !== b && id !== gol), d: emCampoNoLance(P, o, i).filter(id => id !== gk)};
  const casa = {h: formacaoDe(G, emCampoNoLance(P, "h", i)), a: formacaoDe(G, emCampoNoLance(P, "a", i))};
  const daBola = (at: AtorCena) => dist(at.q[0][1], at.q[0][2], cena.bola[0][1], cena.bola[0][2]);
  // na falta com efeito, o lado é o do pé de quem bate: a bola contorna (ou encobre) a barreira e fecha no canto
  const u = cena.arcos[cena.arcos.length - 1], giro = cena.jogada.startsWith("fal") && u ? abertura(cena, u)[0] : 0;
  if (Math.abs(giro) > 0.2) { if (giro > 0 === !!peBom(a)) espelhar(cena); }
  else if (ladoDa(cena.jogada) == null && !cena.jogada.startsWith("pen")) {
    // quem toca na bola primeiro pesa mais
    const custo = () => {
      const de = lugares(G, casa, l, cena.bola[0][1], cena.bola[0][2], onde);
      return cena.atores.reduce((s, at) => {
        const [, x, y] = at.q[0], id = at.papel === "a" ? a : at.papel === "b" ? b : null, comeca = daBola(at) < 5;
        if (id != null) return s + de(id, l, x, y) * (comeca ? 3 : 1);
        return comeca && (at.papel === "c" || at.papel === "d") ? s + 3 * Math.min(60, ...livres[at.papel].map(id => de(id, at.papel === "d" ? o : l, x, y))) : s;
      }, 0);
    };
    const daqui = custo(); espelhar(cena); if (custo() > daqui + (r("lado do time") - 0.5) * 6) espelhar(cena);
  }
  // quem começa com a bola escolhe primeiro
  const de = lugares(G, casa, l, cena.bola[0][1], cena.bola[0][2], onde);
  for (const at of [...cena.atores].sort((p, q) => daBola(p) - daBola(q))) {
    if (at.papel !== "c" && at.papel !== "d") { at.id = at.papel === "a" ? a : at.papel === "b" ? b : gk; continue; }
    const l2 = livres[at.papel], d = at.papel === "d", [, x, y] = at.q[0]; let m = -1, n = 1e9;
    l2.forEach((id, j) => { const k = de(id, d ? o : l, x, y) + (d ? extra[G.P[id].s] : 0); if (k < n) { n = k; m = j; } }); at.id = m < 0 ? null : l2.splice(m, 1)[0];
  }
  if (Math.abs(giro) <= 0.2) curvaDoPe(cena);
}
/** nos outros chutes e cruzamentos, a curva vira para o lado do pé de quem bate */
export function curvaDoPe(cena: Pick<Roteiro, "atores" | "arcos" | "bola">) {
  for (const arco of cena.arcos) {
    const [abre, nx, ny] = abertura(cena, arco), [t, x, y] = cena.bola[arco[0]]; if (Math.abs(abre) < 0.15) continue;
    const quem = cena.atores.filter(at => at.papel !== "g" && at.id != null).map(at => { const [px, py] = lugarEm(at.q, t); return {at, d: dist(px, py, x, y)}; }).sort((p, q) => p.d - q.d)[0]; if (!quem || quem.d > 6 || abre > 0 !== !!peBom(quem.at.id!)) continue;
    const [p, q] = arco, N = (n: number) => Math.round(n * 10) / 10; for (let j = p + 1; j < q; j++) { const b = cena.bola[j], k = (b[1] - x) * nx + (b[2] - y) * ny; b[1] = N(b[1] - 2 * k * nx); b[2] = N(b[2] - 2 * k * ny); }
  }
}
/** o quanto a bola abre para a esquerda de quem bate no meio do voo que vai do ponto p ao ponto q (negativo: para a direita), e essa direção */
function abertura(cena: Pick<Roteiro, "bola">, [p, q]: readonly [number, number] | readonly number[]): [abre: number, nx: number, ny: number] {
  const a = cena.bola[p], b = cena.bola[q], m = cena.bola[(p + q) >> 1], dx = b[1] - a[1], dy = b[2] - a[2], d = Math.hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d; return [(m[1] - a[1]) * nx + (m[2] - a[2]) * ny, nx, ny];
}
// ---------- a finalização ----------
/** o chute do gol: quando ele sai (t, de 0 a 1), de quantos metros do meio do gol e a velocidade dele (km/h). Na cabeçada, na bola empurrada e na
 *  que vai por cima do goleiro, sem a velocidade: não é ela que conta */
export function finalizacao(rot: Pick<Roteiro, "jogada" | "dur" | "tGol" | "toques" | "bola">): {t: number; metros: number; kmh: number | null} {
  const l = rot.toques.filter(q => q < rot.tGol - 1e-3).sort((a, b) => a - b), {jogada} = rot, parada = jogada.startsWith("fal:"), i = parada ? 0 : Math.max(0, l.length - (jogada.includes("x:desvio") ? 2 : 1)), t = l[i] ?? 0, ate = l[i + 1] ?? rot.tGol, [ax, ay] = lugarEm(rot.bola, t), [bx, by] = lugarEm(rot.bola, ate);
  return {t, metros: dist(ax, ay, 50, 0) * METRO, kmh: /x:(cab|peixe|emp|toque|cob)|pen:cav/.test(jogada) ? null : dist(ax, ay, bx, by) * METRO / Math.max(0.05, (ate - t) * rot.dur / 1000) * 3.6};
}
// ---------- o replay curto ----------
/** o fim de uma jogada de gol: de onde (de) até onde (ate) da cena, quanto dura (ms, em 1x) e em que ponto da cena está cada instante dele */
export interface Trecho {de: number; ate: number; dur: number; em(ms: number): number}
/** no replay curto: o quanto antes do último passe ele começa, e entre o quê antes da finalização; o quanto depois do gol acaba (s); a câmera
 *  lenta, o quanto antes da finalização e até quanto depois do gol ela vai, e o ritmo dela */
const CURTO = {passe: 0.3, min: 0.8, max: 1.2, penalti: 1.1, depois: 0.6, lenta: 0.12, solta: 0.1, ritmo: 0.5} as const;
/** o replay curto de um gol: do último passe até a bola na rede, com a finalização em câmera lenta */
export function trechoDoGol(rot: Pick<Roteiro, "dur" | "tGol" | "toques">): Trecho {
  const S = rot.dur / 1000, gol = rot.tGol * S, l = rot.toques.filter(q => q < rot.tGol - 1e-3).sort((a, b) => a - b).map(q => q * S), chute = l[l.length - 1] ?? Math.max(0, gol - 0.6), passe = l[l.length - 2];
  const de = Math.max(0, passe == null ? chute - CURTO.penalti : chute - Math.min(CURTO.max, Math.max(CURTO.min, chute - passe + CURTO.passe))), ate = Math.min(S, gol + CURTO.depois), macio = (k: number) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), H = 0.01, l0: number[] = [0];
  // quanto do replay já passou a cada centésimo de segundo da cena
  const ritmo = (s: number) => 1 - (1 - CURTO.ritmo) * macio((s - chute + CURTO.lenta + 0.1) / 0.1) * (1 - macio((s - gol - CURTO.solta) / 0.15)); for (let s = de; s < ate; s += H) l0.push(l0[l0.length - 1] + H * 1000 / ritmo(s + H / 2));
  return {de: de / S, ate: ate / S, dur: Math.round(l0[l0.length - 1]), em(ms) { let a = 0, b = l0.length - 1; if (ms >= l0[b]) return ate / S; while (b - a > 1) { const m = (a + b) >> 1; if (l0[m] <= ms) a = m; else b = m; } return Math.min(ate, de + (a + Math.max(0, ms - l0[a]) / (l0[b] - l0[a] || 1)) * H) / S; }};
}
/** bola parada: escanteio, falta, lateral ou pênalti */
export type BolaParada = "esc" | "fal" | "lat" | "pen";
/** como uma cena começa, nas medidas do campinho: o time que tem a bola e quem está com ela (null: ninguém do elenco), onde ela
 *  está, onde está cada um e, na bola parada, qual é (aí a jogada anterior acaba com a bola saindo, ou com a falta) */
export interface Inicio {l: Lado; id: Id | null; bola: [x: number, y: number]; parada: BolaParada | null; /** num pênalti, onde foi a falta: um ponto da área */ falta?: [x: number, y: number]; gente: {id: Id; l: Lado; x: number; y: number}[]}
// onde foi a falta do pênalti: em qualquer canto da área, sempre o mesmo para o mesmo lance
function daFalta(rot: Roteiro, id: Id): [number, number] {
  const s = (o: string) => semente(rot.i, rot.l, id, Math.round(rot.tGol * 1e4), o) % 1000 / 1000, u = lerp(4.5, 13.5, s("fundo")), v = lerp(-1, 1, s("lado")), z = CAMPINHO.alt / 2 + Math.sign(v || 1) * lerp(1.5, CAMPINHO.area[1] / 2 - 4, Math.abs(v)); return [rot.l === "h" ? CAMPINHO.larg - u : u, z];
}
export function inicioDaCena(rot: Roteiro): Inicio {
  const [, bx, by] = rot.bola[0], o: Lado = rot.l === "h" ? "a" : "h", [nome, tipo] = rot.jogada.split(" ")[0].split(":"), parada = nome === "pen" ? "pen" : nome === "fal" || tipo === "fal" ? "fal" : tipo === "esc" || tipo === "bp" ? "esc" : tipo === "lat" ? "lat" : null;
  // (no pênalti, quem bate: ele pode vir de longe)
  const perto = parada === "pen" ? rot.atores.find(a => a.papel === "a") : rot.atores.filter(a => a.papel !== "g").map(a => ({a, d: Math.abs(dist(a.q[0][1], a.q[0][2], bx, by) - PE)})).sort((p, q) => p.d - q.d)[0]?.a;
  return {l: perto?.papel === "d" ? o : rot.l, id: perto?.id ?? null, bola: noCampinho(rot.l, bx, by), parada, ...(parada === "pen" ? {falta: daFalta(rot, perto?.id ?? 0)} : {}),
    gente: rot.atores.filter(a => a.id != null).map(a => { const [x, y] = noCampinho(rot.l, a.q[0][1], a.q[0][2]); return {id: a.id!, l: a.papel === "d" || a.papel === "g" ? o : rot.l, x, y}; })};
}
/** depois da cobrança: o tempo de ver no que deu (s) */
const CAUDA_COB = 1.1;
/** a cena de uma cobrança da disputa (sem o elenco): fim, como termina; v, o jeito da batida (as do pênalti de jogo;
 *  nos erros, "alto" é a bola isolada por cima e "desloca", a trave com o goleiro do outro lado) */
export function montarCobranca(fim: FimCobranca, v: string, sd: number): Omit<Roteiro, "i" | "l" | "cores"> {
  const C = new Cena(), r = sorteioDe(sd), c: Ctx = {C, r, q: "c1", t: 0, x: 50, y: 30, livres: [], gk: "", ar: 0, costas: false};
  penalti(c, v, true, fim);
  const t = C.tGol + 0.12, [ax, ay] = C.em("a", t);
  // quem converteu sai para comemorar; quem perdeu fica por ali
  if (fim === "gol") C.vai("a", t, t + 0.6, ax + (r("festa") < 0.5 ? -9 : 9), ay + 5, "out"); else C.vai("a", t + 0.1, t + 0.6, ax, ay + 2.2, "out");
  return {...fecha(C, `pen:${v}`, r("lado") < 0.5, CAUDA_COB), fim};
}
// o jeito da batida que combina com a frase do narrador
const jeitoCobranca = (fim: FimCobranca, frase: string, r: (marca: string) => number): string => {
  const f = frase.toLowerCase();
  if (fim === "fora") return /isola|por cima|nas nuvens|arquibancada/.test(f) ? "alto" : "firme";
  if (fim === "trave") return r("tr") < 0.5 ? "desloca" : "firme";
  if (fim === "def") return "firme";
  return /ângulo/.test(f) ? "ang" : /no alto/.test(f) ? "alto" : /no meio|cavad/.test(f) ? "meio" : /desloca|de um lado|espera/.test(f) ? "desloca" : /rasteir/.test(f) ? "firme" : (["desloca", "firme", "quase"] as const)[Math.floor(r("jeito") * 3)];
};
/** o roteiro da cobrança k (posição em P.pen.seq) da disputa de pênaltis: o cobrador, o goleiro e no que deu (null: não
 *  há essa cobrança). É sempre a mesma cena para a mesma cobrança, e combina com a frase do narrador */
export function roteiroCobranca(G: Jogo, P: Partida, k: number): Roteiro | null {
  const x = P.pen?.seq?.[k]; if (!x) return null;
  const [l, cobrador, ok, gk] = x, fim: FimCobranca = ok ? "gol" : tipoErro(G, P, k), sd = semente(P.h, P.a, "cobranca", k);
  const frase = narraCobranca(G, {...P, penK: k + 1} as Partida).txt, cena = montarCobranca(fim, jeitoCobranca(fim, frase, sorteioDe(sd)), sd);
  for (const at of cena.atores) at.id = at.papel === "a" ? cobrador : at.papel === "g" ? gk ?? null : null;
  return {...cena, i: -1, l, disp: k, cores: coresDaCena(P, l)};
}
// ---------- as grandes chances perdidas ----------
// Na mesma ordem das listas de NARRA.chance, já com as de NARRA_MAIS (txt: lance de jogo; zag: o defensor na bola
// parada). A jogada é a de um gol
// (as mesmas etapas da tabela JOGADAS), e o fim do lance diz o que acontece com a finalização. "alto": no travessão ou
// por cima do gol
export const JOGADAS_CHANCE: Record<TipoChance, {txt: readonly string[]; zag: readonly string[]; /** só no campinho (escrever.ts) */ vivo: readonly string[]}> = {
  trave: {txt: ["pas:curto:ea dom x:rast:cz", "solo:longe x:bomba:alto", "pas:rola:ea x:prim:c",
      "pas:curto:ea dom x:col:c", "solo:longe aj x:bomba:alto", "cruz:ponta:A:m x:cab:c", "pas:rola:area x:rast:c", "solo:ea x:bomba:alto"],
    vivo: ["solo:ea dri1 x:rast:c", "pas:curto:area gira x:rast:c", "pas:lanca:area peito x:vol:c", "pas:abre:ponta dentro x:col:cz", "pas:enfia:costas av x:saida:c:sai", "solo:meio corre x:rast:cz", "solo:bico x:curva:ang", "sobra:ponta:afasta:m x:prim:c", "cruz:ponta:R:m x:prim:c"],
    zag: ["cruz:esc:A:m x:cab:alto", "cruz:esc:A:1 x:cab:c", "sobra:esc:bate:perto x:prim:c"]},
  def: {txt: ["pas:enfia:costas av x:saida:c:sai", "pas:curto:ea dom x:col:ang", "pas:troca:pa x:prim:c",
      "cruz:ponta:A:1 x:cab:c", "pas:enfia:area dom x:rast:c:sai", "pas:curto:ea dom x:col:ang", "solo:longe x:bomba:c", "pas:enfia:costas av x:cob:m:sai"],
    vivo: ["solo:ea dri1 x:rast:c", "pas:abre:ponta dentro x:col:cz", "pas:lanca:ea chap x:vol:c", "pas:curto:area gira x:rast:c", "pas:rola:ea x:prim:c", "cruz:ponta:R:m x:prim:c", "solo:meio corre x:rast:cz", "solo:longe aj x:curva:ang", "sobra:ponta:afasta:m x:prim:c", "pas:vira:ponta diag x:rast:c"],
    zag: ["cruz:esc:A:m x:cab:c", "cruz:fal:A:1 x:cab:ang", "sobra:esc:bate:perto x:prim:m"]},
  fora: {txt: ["pas:enfia:costas av x:col:c", "cruz:fundo:R:pa x:emp:c", "cruz:ponta:A:m x:cab:c",
      "pas:rola:ea x:prim:c", "pas:curto:area dom x:bate:alto", "pas:curto:ea dom x:col:c", "sobra:nada:bate:pa x:prim:c", "pas:enfia:costas av x:rast:c"],
    vivo: ["solo:longe x:bomba:alto", "solo:ea dri1 x:rast:c", "pas:abre:ponta dentro x:col:cz", "pas:lanca:area peito x:vol:c", "pas:curto:area gira x:rast:c", "solo:meio corre x:rast:cz", "solo:bico x:curva:ang", "cruz:ponta:R:m x:prim:c", "pas:vira:ponta diag x:rast:c"],
    zag: ["cruz:esc:A:m x:cab:alto", "cruz:esc:A:1 x:cab:c", "sobra:esc:cai:pa x:prim:alto"]},
  linha: {txt: ["pas:curto:area dom x:col:c", "solo:ea dri1 x:rast:c",
      "pas:enfia:costas av x:cob:m:sai", "solo:int dri1 x:rast:c", "cruz:ponta:A:m x:cab:c:sai"],
    vivo: ["pas:rola:ea x:prim:c", "sobra:ponta:afasta:m x:prim:c", "pas:curto:area gira x:rast:c", "cruz:ponta:R:m x:prim:c", "pas:abre:ponta dentro x:col:cz", "pas:lanca:ea chap x:vol:c"],
    zag: ["cruz:esc:A:2 x:cab:c", "cruz:fal:A:1 x:cab:c"]}};
/** depois de uma grande chance: o tempo de ver no que deu (s) */
export const CAUDA_CHANCE = 1.2;
/** monta a cena de uma grande chance (sem o elenco): a jogada da tabela e como ela termina */
export function montarChance(jogada: string, fim: TipoChance, sd: number): Omit<Roteiro, "i" | "l" | "cores"> {
  const c = jogar(jogada, sd, false, fim);
  if (!/^(pen|fal)/.test(jogada)) acompanha(c); lamenta(c.C);
  return {...fecha(c.C, jogada, ladoDa(jogada) ?? c.r("lado") < 0.5, CAUDA_CHANCE), fim};
}
/** o roteiro da grande chance j (posição em P.ch): a jogada da frase do narrador, com quem finalizou, o goleiro e quem
 *  estava em campo; sempre a mesma cena para a mesma chance */
export function roteiroChance(G: Jogo, P: Partida, j: number, onde: Onde = null): Roteiro | null {
  const x = P.ch?.[j]; if (!x) return null;
  const [m, l, tipo, autor, gk, nev] = x, como = comoDaChance(G, P, x), jogada = JOGADAS_CHANCE[tipo]?.[como.lista][como.k]; if (!jogada) return null;
  const sd = semente(P.h, P.a, "chance", j, m), cena = montarChance(jogada, tipo, sd);
  escalar(G, P, cena, l, nev - 1, sorteioDe(sd), autor, null, gk, onde);
  return {...cena, i: -1, l, ch: j, cores: coresDaCena(P, l)};
}
/** o roteiro do pênalti perdido no lance i (null: o lance não é um pênalti perdido): a cobrança da frase do narrador, com
 *  quem estava em campo em volta da área */
export function roteiroPenaltiPerdido(G: Jogo, P: Partida, i: number): Roteiro | null {
  const e = P.ev[i]; if (!e || e[1] !== "pp") return null;
  const [m, , autor, l, gk, tipo] = e, fim = (tipo === "def" || tipo === "trave" ? tipo : "fora") as Exclude<FimCobranca, "gol">;
  const sd = semente(P.h, P.a, "pp", i, m), r = sorteioDe(sd), frase = narraEvento(G, P, i, true)?.txt || "";
  const C = new Cena(), c: Ctx = {C, r, q: "c1", t: 0, x: 50, y: 30, livres: [], gk: "", ar: 0, costas: false}, v = jeitoCobranca(fim, frase, r);
  penalti(c, v, false, fim); lamenta(C);
  const cena = {...fecha(C, `pen:${v}`, r("lado") < 0.5, CAUDA_CHANCE), fim};
  escalar(G, P, cena, l, i, r, autor, null, (gk as Id | null) ?? null);
  return {...cena, i, l, cores: coresDaCena(P, l)};
}

/** o lugar no instante t, entre os pontos do caminho q ([t, x, y, …], em ordem) */
export function lugarEm(q: readonly (readonly number[])[], t: number): number[] {
  let a = 0, b = q.length - 1; if (!(t >= q[0][0])) return q[0].slice(1);
  while (a < b) { const m = (a + b + 1) >> 1; if (t >= q[m][0]) a = m; else b = m - 1; }
  const u = q[a], p = q[a + 1]; if (!p) return u.slice(1);
  const s = (t - u[0]) / (p[0] - u[0] || 1), v: number[] = []; for (let k = 1; k < u.length; k++) v.push(lerp(u[k], p[k], s)); return v;
}
/** onde cada um está num instante da cena (t de 0 a 1): os atores, na ordem do roteiro, e a bola */
export function quadroEm(rot: Pick<Roteiro, "atores" | "bola">, t: number): {atores: [number, number][]; bola: [number, number, number]} {
  return {atores: rot.atores.map(a => lugarEm(a.q, t) as [number, number]), bola: lugarEm(rot.bola, t) as [number, number, number]};
}

// ---------- a cena no desenho: as mesmas contas na versão web e no app ----------
/** o desenho da cena: a largura do motor (0 a 100) e a profundidade um pouco achatada (esc), como na prancheta. larg e
 *  alt: o tamanho do desenho inteiro (a metade do campo e as sobras); atras: quanto aparece atrás do gol; sobra: depois
 *  do meio-campo; lado: a sobra de cada lado; bola: o raio da bola; dentro: o tamanho dela dentro do gol (menor) */
export const DESENHO = {esc: 0.86, larg: 106, alt: 74.5, atras: 6.2, sobra: 1.9, lado: 3, bola: 1.35, dentro: 0.85} as const;
/** a altura da bola no desenho visto de cima (é o tamanho dela e o quanto ela se afasta da sombra): num lançamento, que sobe muito,
 *  ela cresce só um pouco mais do que num cruzamento */
export const alturaNoDesenho = (h: number): number => h <= 1 ? h : 1 + (h - 1) * 0.15;
const FUNDO_D = CAMPO.fundo * DESENHO.esc, cent = (v: number) => Math.round(v * 100) / 100;
/** o desenho da bola, em volta de (0,0) e com raio DESENHO.bola (quem desenha recorta no círculo dela): gomos, os pretos
 *  (o pentágono do meio e os cinco da borda, com um vértice virado para o meio, que o círculo corta); costuras, as retas
 *  pretas que saem do pentágono do meio até os da borda; beiras, a beira de cada hexágono entre dois gomos da borda (a
 *  costura clara). As cores, a luz e a sombra ficam com quem desenha */
export const BOLA = (() => {
  const RG = 0.47, D = 1.42, m = (v: number) => Math.round(v * 1000) / 1000;
  const no = (cx: number, cy: number, r: number, graus: number) => [m(cx + r * Math.cos(graus * Math.PI / 180)), m(cy + r * Math.sin(graus * Math.PI / 180))];
  const centro = (k: number) => no(0, 0, D, -90 + k * 72), vertice = (k: number, j: number) => { const [x, y] = centro(k); return no(x, y, RG, 90 + k * 72 + j * 72); };
  const pent = (pts: number[][]) => `M${pts.map(p => p.join(" ")).join("L")}Z`;
  let gomos = pent([0, 1, 2, 3, 4].map(k => no(0, 0, RG, -90 + k * 72))), costuras = "", beiras = "";
  for (let k = 0; k < 5; k++) {
    gomos += pent([0, 1, 2, 3, 4].map(j => vertice(k, j)));
    costuras += `M${no(0, 0, RG, -90 + k * 72).join(" ")}L${vertice(k, 0).join(" ")}`;
    beiras += `M${vertice(k, 4).join(" ")}L${vertice(k + 1, 1).join(" ")}`;
  }
  return {gomos, costuras, beiras};
})();
/** a rede no desenho, nas medidas do campo (y negativo: atrás da linha): o chão do gol (fechado, para pintar a malha) e o
 *  contorno (as laterais e o fundo). b: quanto o fundo estufa no ponto x (a curva vai até 3,2 para cada lado dele) */
export function redeCena(x = 50, b = 0): {chao: string; contorno: string} {
  const [p0, p1] = CAMPO.gol, D = -CAMPO.rede, a = cent(Math.max(p0, x - 3.2)), c = cent(Math.min(p1, x + 3.2));
  const meio = `V${D}H${a}Q${cent(x)} ${cent(D - 2 * b)} ${c} ${D}H${p1}V0`;
  return {chao: `M${p0} 0${meio}Z`, contorno: `M${p0} 0${meio}`};
}
/** a rede que estufa quando a bola bate no fundo: onde (x) e os quadros [t, b] de quanto (b, como em redeCena); null
 *  quando a bola não entra (a chance perdida, a cobrança perdida). Estufa quando a bola chega ao fundo, volta e fica um
 *  pouco marcada onde ela parou */
export function estufaCena(rot: Pick<Roteiro, "bola" | "tGol" | "fim">): {x: number; q: [number, number][]} | null {
  if (rot.fim && rot.fim !== "gol") return null;
  const j = rot.bola.findIndex(p => p[0] >= rot.tGol - 1e-6), H = rot.bola[j + 1], R = rot.bola[j + 2] ?? H;
  if (j < 0 || !H || H[2] >= 0) return null;
  // a rede começa a estufar quando a borda da bola chega ao fundo
  const raio = DESENHO.bola * DESENHO.dentro / DESENHO.esc, g = rot.tGol, tE = g + (H[0] - g) * entre((CAMPO.rede - raio) / -H[2], 0, 1), tH = H[0], tR = R[0];
  const q: [number, number][] = [[0, 0], [tE, 0], [tH, 1.35], [tH + (tR - tH) * 0.3, 0.55], [tH + (tR - tH) * 0.65, 0.8], [tR, 0.3], [1, 0.3]];
  return {x: H[1], q: q.filter((p, k) => k === 0 || p[0] > q[k - 1][0] + 1e-6).map(([t, b]) => [Math.round(t * 1e4) / 1e4, b])};
}
/** um ponto do campo no desenho; inv: o ataque vai para baixo (o gol do adversário) */
export const pontoCena = (inv: boolean, x: number, y: number): [number, number] => inv ? [cent(100 - x), cent(FUNDO_D - y * DESENHO.esc)] : [cent(x), cent(y * DESENHO.esc)];
/** o canto de cima, à esquerda, do desenho inteiro */
export const origemCena = (inv: boolean): [number, number] => [-DESENHO.lado, inv ? -DESENHO.sobra : -DESENHO.atras];
/** a câmera da cena: acompanha a bola e quem marca e, conforme a jogada chega perto, o gol; depois do gol, a corrida de
 *  quem marcou. Devolve os quadros [t, x, y, largura] do pedaço do desenho que aparece (a altura sai da proporção) */
export function cameraCena(rot: Pick<Roteiro, "atores" | "bola" | "tGol">, inv = false): [number, number, number, number][] {
  const {larg: LARG, alt: ALT, lado} = DESENHO, prop = LARG / ALT, N = 16, x9 = 100 + lado, [, ymin] = origemCena(inv), ymax = FUNDO_D + (inv ? DESENHO.atras : DESENHO.sobra);
  const autor = rot.atores.find(a => a.papel === "a")!.q, entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const em = (q: readonly (readonly number[])[], t: number): [number, number] => {
    for (let j = q.length - 1; j >= 0; j--) if (t >= q[j][0]) { const n = q[j + 1]; if (!n) return [q[j][1], q[j][2]]; const k = (t - q[j][0]) / (n[0] - q[j][0] || 1); return [q[j][1] + (n[1] - q[j][1]) * k, q[j][2] + (n[2] - q[j][2]) * k]; }
    return [q[0][1], q[0][2]];
  };
  const V: [number, number, number, number][] = [];
  for (let j = 0; j <= N; j++) {
    const t = j / N, b = em(rot.bola, t), a = em(autor, t), k = entre((t / rot.tGol - 0.25) / 0.45, 0, 1), w = k * k * (3 - 2 * k);
    let x0 = 1e3, x1 = -1e3, y0 = 1e3, y1 = -1e3;
    for (const p of [b, a, [b[0] + (50 - b[0]) * w, b[1] + (-5 - b[1]) * w]]) { const [px, py] = pontoCena(inv, p[0], p[1]); x0 = Math.min(x0, px - 13); x1 = Math.max(x1, px + 13); y0 = Math.min(y0, py - 10); y1 = Math.max(y1, py + 12); }
    x0 = Math.max(-lado, x0); x1 = Math.min(x9, x1); y0 = Math.max(ymin, y0); y1 = Math.min(ymax, y1);
    const larg = Math.min(LARG, Math.max(60, x1 - x0, (y1 - y0) * prop)), alt = larg / prop;
    V.push([t, entre((x0 + x1 - larg) / 2, -lado, x9 - larg), entre((y0 + y1 - alt) / 2, ymin, ymax - alt), larg]);
  }
  // suaviza o caminho (a câmera não dá tranco quando a bola muda de direção)
  for (let n = 0; n < 2; n++) for (let j = 1, ant = V[0].slice(); j < N; j++) { const cur = V[j].slice(); for (const c of [1, 2, 3]) V[j][c] = (ant[c] + 2 * cur[c] + V[j + 1][c]) / 4; ant = cur; }
  return V.map(v => { const larg = v[3], alt = larg / prop; return [v[0], cent(entre(v[1], -lado, x9 - larg)), cent(entre(v[2], ymin, ymax - alt)), cent(larg)]; });
}
/** todas as frases de gol com a jogada de cada uma (para conferir a tabela) */
export const frasesComJogada = () => (Object.keys(JOGADAS) as GrupoGol[]).flatMap(g => { const [j, m] = g.split("."), lista: readonly string[] = m ? (NARRA.gol as any)[j][m] : (NARRA.gol as any)[j]; return lista.map((frase, k) => ({grupo: g, k, frase, jogada: JOGADAS[g][k]})); });
