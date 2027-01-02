// O jogo do campinho ao vivo, sem desenho: o que cada um faz entre um quadro do motor e outro. O motor diz a formação de cada
// time (com e sem a bola), quem tem a posse e quando houve um chute; daqui saem as jogadas: quem está com a bola conduz,
// passa, lança, cruza ou chuta; os companheiros se oferecem e os atacantes correm para as costas da defesa; quem defende
// aperta, cobre e marca, e a posse muda num corte ou num bote. Não decide nada da partida: só encena.
// O corpo e a bola se encontram: quem vai tocar nela marca a hora e o lugar (hora, contato), chega ali correndo o que uma
// pessoa corre, e a passada (passada.ts) se acerta para o pé certo estar na bola naquele instante. Entre um toque e outro, ela
// rola sozinha.
// O campo é o do motor (100 × 64, o mandante ataca para +x), e tudo está na escala dele: uma unidade é pouco mais de 1 m (M.corpo).
// Alturas nas mesmas unidades; tempos em segundos.
import type {Volta} from "@jogo/motor/aovivo";
import {CAMPINHO, COM_A_BOLA, PENALTI_MS, foraDaArea, type NoCampo, type QuadroVivo} from "@jogo/motor/campo";
import type {Vivo} from "@jogo/motor/escrever";
import type {JeitoDoCaso} from "@jogo/motor/narrador";
import {EFEITO, desvioDaCurva, peBom, type Inicio} from "@jogo/motor/replay";
import type {Id, Lado} from "@jogo/motor/tipos";
import {aparenciaDe} from "./aparencia.ts";
import type {Queda} from "./chao.ts";
import {encontroDaPedalada, peDoDrible, pedaladas, type NoDrible} from "./drible.ts";
import {DUELO, arrisca, finta, partes, saida} from "./duelo.ts";
import type {Barulho} from "./trilha.ts";
import {mix, type P3} from "./estadio.ts";
import {ESTILOS, ESTREITA, estiloDe, esticado, junta, juntaCom, naLinha, procura, type Estilo} from "./estilo.ts";
import {adiantado, fechaOAngulo, goleiroEm, planoDoGoleiro, type NoLance, type Plano} from "./goleiro.ts";
import {ESPERA, type Batida} from "./movimento.ts";
import {NA_ESPERA, SOLTO, andar, apoio, cadencia, criarPassada, pontoDo, virado, type Contato, type Encontro, type Memoria, type Passada, type Pe} from "./passada.ts";
import {naBeira, type Lance, type Sai} from "./lance.ts";
import {novaIdeia, type Ideia} from "./ideia.ts";
import {aceita, buscaJogada, type Livre, type Toque} from "./livre.ts";
import {escapada, ondePerde, type JeitoDaPerda, type Perda} from "./perda.ts";
import {BEIRADA, DESCANSO, LONGE, PRENDE, TEMPO, arremesso, cabeFalta, canto, naArea as lugaresNaArea, type TipoDeParada} from "./parada.ts";
import {ALCANCE, ALTA, CRUZADA, NATURAL, TENSA, arcoDe, direto, maximo, minimo, noArco, tempoDaBola, velDoArco, type Arco} from "./lancamento.ts";
import {HORA, arrumaPenalti, falta as faltaNoPenalti, naAreaOuMeiaLua, novoPenalti, todosOsLugares, type Penalti} from "./penalti.ts";
import {giro, lim, suave} from "./postura.ts";

const {larg: W, alt: H} = CAMPINHO, MEIO = H / 2;
export interface Medidas {/** quantas unidades vale 1 m do corpo */ corpo: number; /** o raio da bola */ bola: number; /** a largura e a altura do gol */ gol: number; trave: number}
/** o que o corpo está fazendo além de correr; t: o instante do toque na bola */
export type Acao = {tipo: "chute"; t: number; dir: number; forca: number; jeito: Batida; direita: boolean} | {tipo: "domina" | "cabeca" | "bote" | "peito" | "tranco"; t: number; dir: number; direita: boolean}
  | {tipo: "defesa"; t: number; plano: Plano; ini: number} | {tipo: "segura"; t: number; ate: number; /** no lateral: com a bola acima da cabeça */ alto?: boolean};
export interface Atleta {
  id: Id; l: Lado; s: NoCampo["s"]; marca: string;
  /** a posição dele no time, com a bola e sem ela */
  com: [number, number]; sem: [number, number];
  x: number; z: number; vx: number; vz: number; /** a aceleração dele (unidades/s²): muda aos poucos. O desvio que ele faz de quem está no caminho */ px: number; pz: number; lx: number; lz: number; dir: number; /** a que velocidade gira (rad/s) */ gira: number;
  /** quantas unidades vale 1 m deste corpo; os passos dele */
  e: number; passos: Passada;
  /** o encontro com a bola: o corpo estará ali naquele instante. O último toque na bola e o próximo */
  hora: {t: number; x: number; z: number} | null; toque: Contato | null; prox: Contato | null;
  /** para onde vai e a que velocidade, no máximo */
  ax: number; az: number; rapido: number;
  /** a corrida para as costas da defesa: até quando */
  arranca: number; acao: Acao | null;
  /** está no chão (chao.ts); bola: no carrinho, o encontro do pé com ela */
  queda: (Queda & {bola?: Contato}) | null;
  /** num drible: a parte dele, e desde quando o drible foi interrompido, se foi */
  drible: (NoDrible & {fim?: number}) | null;
  /** expulso, a caminho de fora do campo: por qual lateral (a de z = 64?), em que altura dela, e em que velocidade */
  embora?: {baixo: boolean; x: number; v: number};
}
type Tipo = "passe" | "lanca" | "cruza" | "chute" | "bote" | "rebote" | "tiro";
interface Voo {tipo: Tipo; de: Atleta | null; para: Atleta | null; x: number; y: number; z: number; px: number; py: number; pz: number; t: number; dur: number; alto: number; /** pelo alto, com o caminho de lancamento.ts (feito quando ela sai) */ voa?: boolean; arco?: Arco; /** até onde ela ia, se alguém a corta no caminho */ reta?: {px: number; pz: number}; /** o quanto a bola sai da reta no meio do caminho (o efeito) */ curva?: number; /** o jeito da batida, se não for o do tipo */ jeito?: Batida; fim?: "def" | "fora"; /** já se decidiu o que quem recebe faz com ela, e o passe de primeira, se for */ visto?: boolean; seg?: Voo; /** ela sai do campo: para que cobrança, e de quem */ sai?: {tipo: TipoDeParada; l: Lado}; /** ela é de outro: o companheiro para quem ia, que também vai nela, e como o time a perdeu (perda.ts) */ pra?: Atleta | null; perda?: JeitoDaPerda; /** o goleiro do outro time chega nela antes, neste instante e lugar: com as mãos ou, fora da área, com o pé (para: a quem ele a manda) */ sai1?: {g: Atleta; t: number; x: number; y: number; z: number; pe: {para: Atleta; px: number; pz: number} | null}; /** quando ele olhou se dava, pela última vez */ olhou?: number}
/** a bola rolando de um toque ao outro: de onde saiu, quando, até quando, e onde estará no toque seguinte */
interface Rolo {x: number; y: number; z: number; t: number; ate: number; px: number; pz: number}
type Fase = {tipo: "pe"; dono: Atleta; ate: number; r: Rolo} | {tipo: "arma"; dono: Atleta; v: Voo; r: Rolo} | {tipo: "bote"; dono: Atleta; quem: Atleta; r: Rolo; /** a bola espirra, e é de quem chegar */ solta?: boolean; /** o bote chega atrasado: é falta */ falta?: boolean; /** antes de um lance, a bola sobra para quem o começa */ sobra?: boolean} | {tipo: "voo"; v: Voo}
  /** g finta e sai com a bola pelo lado do marcador (quem). (dx, dz): por onde ela sai; foi: ele já saiu */
  | {tipo: "drible"; dono: Atleta; quem: Atleta; r: Rolo; s: number; ux: number; uz: number; dx: number; dz: number; foi: boolean; /** na pedalada, o encontro do pé com a bola que vem depois dela */ pisa: Encontro | null; /** o marcador não cai na finta, e toma a bola */ perde?: boolean} | {tipo: "maos"; dono: Atleta; ate: number} | {tipo: "saida"; dono: Atleta; ate: number; atras: boolean} | {tipo: "fora"; ate: number; l: Lado}
  | {tipo: "morta"; t: number; vx: number; vz: number}
  /** um lance do motor está acontecendo: a bola e quem está nele vão pelo roteiro (lance.ts) */
  | {tipo: "lance"};
/** como a bola sai do campo antes de um escanteio (ou de um lateral): o marcador trava o cruzamento ou o chute, a zaga tira de
 *  cabeça, o goleiro espalma, ou um zagueiro apertado perto do gol dele corta para fora */
export type Desvio = "cruzamento" | "chute" | "cabeca" | "defesa" | "corte";
/** a deixa: a jogada que leva a bola até o começo da cena de um lance. Onde (x, z) e com quem ela tem de estar, até quando, onde
 *  fica cada um que está na cena, e desde quando ela está pronta (na bola parada, desde quando o jogo parou). sai: no escanteio e no
 *  lateral, de que lado a bola sai do campo, o desvio que se quer e quem vai cobrar; desvio: o que houve */
interface Leva {/** quantos quadros faz que a deixa começou */ quadros?: number; /** a jogada não está pronta: nasce de onde todos estão (livre.ts). Aí (x, z) e quem andam com o jogo */ livre?: Livre; /** com o lance longe demais para um passe: quantas vezes alguém serviu de ponte, e por quanto tempo a bola foi conduzida (s) */ pontes?: number; lado?: boolean; sobe?: number; i: Inicio; x: number; z: number; quem: Atleta | null; marca: Atleta | null; ate: number; onde: Map<Id, [number, number]>; pronta: number | null; sai: {lado: number; jeito: Desvio; cobra: Id | null} | null; desvio: {id: Id; jeito: Desvio; x: number; z: number; t: number} | null; t: number; corre: number; /** com a bola no outro time: desde quando ele espera o bote, e quantas vezes ela já foi para alguém marcado */ espera?: number; toques?: number; /** por quanto tempo ele já levou a bola, sem ninguém no meio do caminho (s) */ levou?: number; /** por quanto tempo já se esperou quem começa o lance sair do impedimento (s) */ volta?: number; /** e quantas vezes ela já passou por mais alguém, para não ir num lançamento só */ extra?: number; /** na bola parada, antes de um lance: a bola a caminho do lugar dela, ou posta nele */ vem: {t: number; x: number; z: number; dur: number} | null}
/** a bola parada no meio do jogo: de quem é, onde e desde quando; bate: quem cobra; vem: a bola já está no lugar; maos: desde quando ela
 *  está nas mãos de quem cobra o lateral; cai: quem sofreu a falta; onde: os lugares na área, antes de um escanteio */
export interface Parada {tipo: TipoDeParada; l: Lado; x: number; z: number; t: number; bate: Atleta | null; vem: boolean; maos: number | null; cai: Atleta | null; onde: Map<Id, [number, number]> | null}
/** um cartão ou uma lesão para encenar: de quem, como foi (a frase do narrador) e como o jogo recomeça (null: a bola só volta a rolar) */
export interface CasoNoCampo {tipo: "am" | "vm" | "les"; id: Id; seg: boolean; jeito: JeitoDoCaso; volta: Volta | null}
/** o caso em curso. o: de quem ele é; faz e cai: quem faz a falta e quem cai; l: o time que recomeça o jogo; ate: quando o jogo para, no
 *  mais tardar; parou: quando parou (null: ainda não); cartao e fim: quanto depois disso o cartão aparece, e quanto depois do cartão a
 *  bola volta a rolar (s); x e z: onde foi; lado e longe: de que lado de quem ele é o árbitro para, e a que distância; bate: quem recomeça.
 *  Na cobrança: bola, onde ela é batida; vem, a bola a caminho de lá, num toque de alguém; barreira, quem está nela; cobra: desde quando
 *  já se pode bater (null: ainda não); apito: quando o árbitro autorizou. livre: numa expulsão, quando ele deixou o campo (null: ainda não) */
export interface Caso extends CasoNoCampo {o: Atleta; faz: Atleta | null; cai: Atleta | null; l: Lado; t0: number; ate: number; parou: number | null; cartao: number; fim: number; x: number; z: number; lado: number; longe: number; bate: Atleta | null; bola: [number, number] | null; vem: {t: number; x: number; z: number; dur: number} | null; barreira: Atleta[] | null; cobra: number | null; apito: number | null; livre: number | null}
/** quanto dura cada parte de um caso (s de bola rolando): até o jogo parar, no máximo; daí até o cartão; e daí até a bola voltar a rolar */
export interface TemposDoCaso {falta: number; cartao: number; fim: number}
/** o que aconteceu, para conferir (testes) */
export interface Contas {passes: number; certos: number; cortes: number; botes: number; dribles: number; chutes: number; defesas: number; cruzamentos: number; lancamentos: number; laterais: number; escanteios: number; faltas: number; /** bolas que o goleiro foi buscar antes do atacante */ saidas: number}

// velocidades (unidades por segundo): o trote, o pique e a de quem conduz a bola
/** com que pressa quem está numa cena vai para o lugar dele nela (por unidade, e por segundo) */
/** antes de um lance: a que velocidade quem vai tocar na bola chega ao lugar dele (unidades por segundo) */
const JUNTO = 7;
/** por quanto tempo o tiro de meta espera que os adversários saiam da área (s) */
const LIMPA = 2.4;
/** na ultrapassagem, por quanto tempo ele segura a bola à espera do companheiro (s) */
const PACIENCIA = 1;
/** quem defende recua com a bola: chega ao lugar dele na cena um pouco depois dela (s) */
const RECUA = -2.5;
const NA_HORA = 6.5, CHEGA = 6;
/** sem a bola, o mais que um meia que marca alguém fica à frente da última linha */
const FRENTE_DA_ZAGA = 10;
/** uma unidade do campo, em metros; e o braço do goleiro, no tempo que ele ganha com ele (s) */
const MT = 1.05, BRACO = 0.11;
const TROTE = 3.3, PIQUE = 6.5, /* quem está fora do lugar: anda, e corre mais quanto mais falta (por unidade) */ ANDANDO = 1.7, NO_RITMO = 0.62, CONDUZ = 4.6, /* na deixa, quem está na cena dá um tiro */ TIRO = 8;
// quanto o goleiro que se jogou leva para estar de pé de novo (s)
const LEVANTA = 2.12;
/** a velocidade média da bola: num passe rasteiro, num lançamento, num chute e, na deixa, com pressa, num passe */
const LONGO = 27, /* num jogo, uma bola mais longa do que isto precisa de um motivo */ MUITO = 28, /* de mais longe do que isto, ninguém cruza nem lança para a área */ DE_LONGE = 36, /* e isto, nem antes de um lance */ LONGE_DEMAIS = 42, PASSE = 24, LANCE = 23, CHUTE = 27, PRESSA = 29;
/** a distância a que dois corpos ficam um do outro */
const PERTO = 0.85;
/** e a que distância os outros ficam de onde o jogo parou para um cartão ou uma lesão */
const RODA = 4.6, /* na cobrança: os adversários, a 9,15 m da bola; quem bate, tantos metros atrás dela */ RAIO = CAMPINHO.raio + 0.35, ATRAS = 2.3, /* quem cai vira o corpo na queda, cada vez mais devagar */ VIRA = 4;
/** quanto dura a posse de um time, no mínimo, antes de ele poder perdê-la */
const POSSE = 4.2, /* a posse não vence antes de passar por tantos jogadores, a não ser que o time já tenha ficado com a bola tantos segundos a mais */ TOQUES = 6, CURTA = 7;
/** do começo do movimento até o toque na bola (mais, se for preciso virar o corpo) */
const ARMA = 0.36;
/** antes de um lance do outro time, o quanto a mais se espera por uma perda de bola disputada (s) */
const FOLGA = 0.3;
/** o que um corpo aguenta, em metros e radianos por segundo: arrancar, frear e virar */
const ARRANCA = 6.5, FREIA = 9.5, GIRO = 6.6, /* quanto a aceleração muda, no mais (m/s³) */ TRANCO = 60;
// quem vai cruzar com alguém começa a desviar a VE unidades dele, com até DESVIA m/s²; a ENCOSTA unidades de encostar, os dois freiam
const VE = 7, DESVIA = 8, ENCOSTA = 0.7;
/** onde a bola fica em relação ao corpo (m): à frente de quem conduz, de quem bate e de quem domina, e para o lado do pé */
const CONDUZIDA = 0.6, BATIDA = 0.42, DOMINADA = 0.46, LADO = 0.11, /* e, no carrinho, longe: a perna vai esticada */ ESTICADA = 0.95;
/** a gravidade (m/s²) da bola que sobe e cai num chute */
const GRAV = 9.81;
/** o quanto a grama segura a bola: num toque curto e num passe */
const SEGURA = 1.5, ROLA = 0.9;
const outro = (l: Lado): Lado => l === "h" ? "a" : "h", dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
/** a frente do time e a distância da linha de fundo dele (0 na sua, 100 na do adversário) */
const frente = (l: Lado) => l === "h" ? 1 : -1, avanco = (l: Lado, x: number) => l === "h" ? x : W - x;
const {sobe: SOBE, abre: ABRE, fecha: FECHA} = COM_A_BOLA;

/** (x, z) está na área do gol que o time l defende */
const naAreaDe = (l: Lado, x: number, z: number, folga = 0) => avanco(l, x) < CAMPINHO.area[0] + folga && Math.abs(z - MEIO) < CAMPINHO.area[1] / 2 + folga;

/** longe: o quanto um ponto do campo está fora do que a câmera mostra (0: na tela, ou perto dela; 1: bem longe dela; exato: 0 só se quem está nele aparece, e 1 se não; "dentro": 0 só longe das beiras); poupa: quem está bem longe não
 *  tem os passos contados, um a um; memoria: a última postura desenhada de cada um (null: não aparece), para quem entra num lance */
export function criarJogo(M: Medidas, longe: (x: number, z: number, exato?: boolean | "dentro") => number = () => 0, altura: (id: Id) => number = id => aparenciaDe(id).altura, poupa = false, memoria: (id: Id) => Memoria | null = () => null) {
  const E = M.corpo, RB = M.bola, gente = new Map<Id, Atleta>(), bola = {x: W / 2, y: RB, z: MEIO};
  const contas: Contas = {passes: 0, certos: 0, cortes: 0, botes: 0, dribles: 0, chutes: 0, defesas: 0, cruzamentos: 0, lancamentos: 0, laterais: 0, escanteios: 0, faltas: 0, saidas: 0};
  /** depois do intervalo, os bancos e a câmera estão do outro lado do campo (as posições e o lado do ataque não mudam) */
  let trocou = false;
  let t = 0, posse: Lado = "h", desde = 0, /* quantos do time já a receberam, na posse que começou em toquesDe */ toques = 0, toquesDe = 0, /* quanto tempo o mandante ficou com a bola além do que o motor diz */ sobra = 0, quer: Lado = "h", sugerido: Id | null = null, fase: Fase | null = null, ultimo: Atleta | null = null, lance = "", leva: Leva | null = null, caso: Caso | null = null, /* a bola ainda não saiu do meio-campo; quem deu a saída; e, por via das dúvidas, até quando */ meio = false, deu: Atleta | null = null, meioAte = 0, bvx = 0, bvz = 0, /* o lance a caminho (ou na tela), se ele já acabou, se está preparado e se quem o começa espera por alguém */ peca: Lance | null = null, feito = false, arrumou = false, espera = false, /* da falta na área até o pênalti acabar */ pen: Penalti | null = null, vistos: Record<Lado, [number, number]> | null = null;
  // o chute que o motor contou e ainda não foi mostrado: no gol (true) ou para fora; e desde quando o time está atrás dele
  const chute: Record<Lado, boolean | null> = {h: null, a: null}; let ataque = 0, marcador: Atleta | null = null;
  // o jeito de jogar de cada time, o nível de cada um e quando a posse mudou num corte ou num desarme (para o contra-ataque)
  const estilo: Record<Lado, Estilo> = {h: ESTILOS.equilibrado, a: ESTILOS.equilibrado}; let nivel: Record<Id, number> = {}, roubou = -99, /* depois de uma chance do outro time, às vezes ele sai rápido, até quando */ rapido = {l: "h" as Lado, ate: -1}, /* a jogada que o time com a bola está tentando (ideia.ts) */ ideia: Ideia<Atleta> | null = null, /* desde quando quem está com a bola já devia tê-la perdido, e como foi a última perda */ devendo = 0, perda: JeitoDaPerda | "direto" | null = null, driblou = -9, dividiu = -9, parada: Parada | null = null, /* quando a última acabou */ parou = 0, /* na saída de bola: ninguém se mexe até o toque */ apito = false, /* no tiro de meta: de quem ele é, até a batida */ meta: Lado | null = null;
  let semente = 7; const sorte = () => (semente = semente * 16807 % 2147483647) / 2147483647, entre = (a: number, b: number) => a + (b - a) * sorte();
  const time = (l: Lado) => [...gente.values()].filter(g => g.l === l && g.marca !== "vm"), goleiro = (l: Lado) => time(l).find(g => g.s === "G") ?? null;
  /** onde está o árbitro (quem o move é campo.ts) */
  const juiz = {x: W / 2, z: MEIO};
  /** g está no chão: escorrega até parar, e não vira */
  const noSolo = (g: Atleta) => !!g.queda && t >= g.queda.s && t < g.queda.ate - 0.45;
  /** a bola parada no pé de quem está com ela */
  const noPe = (g: Atleta): [number, number] => [g.x + Math.sin(g.dir) * DOMINADA * g.e, g.z + Math.cos(g.dir) * DOMINADA * g.e];
  /** onde g estará daqui a s segundos, indo para onde vai */
  const depois = (g: Atleta, s: number, ax = g.ax, az = g.az): [number, number] => {
    const dx = ax - g.x, dz = az - g.z, d = Math.hypot(dx, dz) || 1, vm = Math.min(g.rapido, d / Math.max(s, 0.3)), ex = dx / d * vm - g.vx, ez = dz / d * vm - g.vz, e = Math.hypot(ex, ez) || 1, A = ARRANCA * E, ta = Math.min(s, e / A), k = A * (ta * ta / 2 + ta * (s - ta)) / e;
    return [g.x + g.vx * s + ex * k, g.z + g.vz * s + ez * k];
  };
  // na deixa, quem está na cena e a câmera não mostra chega antes ao lugar dele
  const daDeixa = (g: Atleta) => !!leva && (leva.quem === g || leva.marca === g || leva.onde.has(g.id)), apressa = (f: number) => 1 + 1.4 * f;
  /** quanto g demora para chegar a (x, z), no pique (na deixa, a câmera vai com a bola: no fim da corrida, ele já aparece) */
  const demora = (g: Atleta, x: number, z: number) => {
    const da = daDeixa(g), q = da ? apressa(0.45 * Math.min(longe(g.x, g.z), longe(x, z))) : 1, vm = da ? TIRO * q : PIQUE, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), A = ARRANCA * E * q, chao = g.queda && t > g.queda.s ? Math.max(0, g.queda.ate - t) : 0; if (d < 0.15) return chao;
    const v0 = (g.vx * dx + g.vz * dz) / d, lado = Math.abs(g.vx * dz - g.vz * dx) / d, volta = v0 < 0 ? -v0 / A : 0, D = d + (v0 < 0 ? v0 * v0 / (2 * A) : 0), v = Math.max(0, v0), sobe = (vm * vm - v * v) / (2 * A);
    return chao + volta + lado / A * 0.6 + (D < sobe ? (Math.sqrt(v * v + 2 * A * D) - v) / A : (vm - v) / A + (D - sobe) / vm);
  };
  /** g estará com o pé na bola em (x, z), no instante quando; (ux, uz): para onde a chuteira aponta; frente e lado: onde a bola fica
   *  em relação ao corpo (m). planta: o pé de apoio pisa ao lado da bola */
  const marcaToque = (g: Atleta, quando: number, pe: Pe, x: number, y: number, z: number, ux: number, uz: number, frente: number, planta: boolean) => {
    const l = pe ? -1 : 1, k = LADO * g.e, B = apoio(Math.hypot(g.vx, g.vz) / g.e);
    g.hora = {t: quando, x: x - ux * frente * g.e - l * uz * k, z: z - uz * frente * g.e + l * ux * k};
    g.prox = {t: quando, pe, x, y, z, ux, uz, r: RB};
    g.passos.marcado = planta ? {t: quando, pe: pe ? 0 : 1, fase: B * 0.34, x: x - l * uz * 0.25 * g.e - ux * 0.13 * g.e, z: z + l * ux * 0.25 * g.e - uz * 0.13 * g.e} : {t: quando, pe, fase: B + (1 - B) * 0.78};
  };
  // na deixa, sem tempo a perder, o movimento é mais curto
  const arma = () => leva ? 0.29 : ARMA;
  const solta = (g: Atleta) => { g.hora = null; g.prox = null; g.passos.marcado = null; };
  // o pé bom de cada um (um em cada cinco é canhoto); com a bola bem do outro lado do corpo, o outro
  const peDe = (g: Atleta, x: number, z: number, ux: number, uz: number): Pe => { const l = (x - g.x) * uz - (z - g.z) * ux; return Math.abs(l) > 0.24 * g.e ? (l > 0 ? 0 : 1) : peBom(g.id); };
  /** a bola num rolo: perde força na grama, e cai se veio pelo alto */
  const rolando = (r: Rolo, k = SEGURA): [number, number, number] => {
    const T = Math.max(1e-3, r.ate - r.t), u = lim(t - r.t, 0, T), f = (1 - Math.exp(-k * u)) / (1 - Math.exp(-k * T)); let y = RB;
    if (r.y > RB + 0.02) { const G = Math.max(9 * E, 2 * (r.y - RB) / (0.72 * T) ** 2), c = Math.sqrt(2 * (r.y - RB) / G); y = u < c ? r.y - G * u * u / 2 : RB + Math.max(0, 0.3 * G * c * (u - c) - G * (u - c) ** 2 / 2); }
    return [mix(r.x, r.px, f), Math.max(RB, y), mix(r.z, r.pz, f)];
  };
  const pertoDe = (l: Lado, x: number, z: number, goleiros = false) => time(l).filter(g => goleiros || g.s !== "G").reduce<[Atleta | null, number]>((m, g) => { const d = dist(g.x, g.z, x, z); return d < m[1] ? [g, d] : m; }, [null, 1e9]);
  /** a linha do impedimento: até onde o ataque do time l pode ir (o avanço do penúltimo adversário, ou o da bola) */
  const linha = (l: Lado) => { const a = time(outro(l)).map(g => avanco(l, g.x)).sort((x, y) => y - x); return Math.max(a[1] ?? 90, avanco(l, bola.x), 50); };

  // ---------- a bola com alguém ----------
  /** um toque de quem conduz: a bola rola um pouco à frente, até a passada em que o pé a alcança de novo */
  const conduz = (g: Atleta, ate: number) => {
    const v = Math.hypot(g.vx, g.vz) / g.e, vai = Math.min(g.rapido / g.e, Math.max(v, 1.6)), f = cadencia(vai), B = apoio(vai), alvo = B + (1 - B) * 0.78; let pe: Pe = peBom(g.id), T = 0.46, nota = 9;
    for (const p of [0, 1] as const) for (const n of [0, 1]) { const s = ((alvo - pontoDo(g.passos, p) + 1) % 1 + n) / f, e = Math.abs(s - 0.46) + (p === peBom(g.id) ? 0 : 0.08); if (s > 0.3 && s < 0.75 && e < nota) { nota = e; pe = p; T = s; } }
    fase = {tipo: "pe", dono: g, ate, r: {x: bola.x, y: bola.y, z: bola.z, t, ate: t + T, px: bola.x, pz: bola.z}}; if (daBola === g) tocou = t;
    g.hora = null; g.prox = {t: t + T, pe, x: bola.x, y: RB, z: bola.z, ux: Math.sin(g.dir), uz: Math.cos(g.dir), r: RB}; g.passos.marcado = {t: t + T, pe, fase: alvo}; segueRolo(g, fase.r);
  };
  // onde a bola estará no toque seguinte: à frente do corpo, do lado do pé
  // (dt: o passo do relógio; se o corpo muda de ideia de repente, a bola não salta com ele)
  const segueRolo = (g: Atleta, r: Rolo, dt = 0) => {
    const k = g.prox; if (!k) return; const {px, pz} = r, s = Math.max(0, r.ate - t), [x, z] = depois(g, s), dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), h = d > 0.25 * E ? Math.atan2(dx, dz) : g.dir, a = g.dir + lim(giro(h - g.dir), -GIRO * s * 0.8 - 0.25, GIRO * s * 0.8 + 0.25), S = Math.sin(a), C = Math.cos(a), l = (k.pe ? -1 : 1) * LADO * g.e;
    r.px = lim(x + S * CONDUZIDA * g.e + C * l, RB, W - RB); r.pz = lim(z + C * CONDUZIDA * g.e - S * l, RB, H - RB);
    const foi = dist(r.px, r.pz, px, pz), pode = 20 * E * dt; if (dt && foi > pode) { r.px = mix(px, r.px, pode / foi); r.pz = mix(pz, r.pz, pode / foi); } k.x = r.px; k.z = r.pz; k.ux = S; k.uz = C;
  };
  /** o time l acabou de roubar a bola e sai em velocidade */
  const noContra = (l: Lado) => l === posse && (t - roubou < estilo[l].contra || (rapido.l === l && t < rapido.ate)) && avanco(l, bola.x) < 74;
  /** quem está com a bola, e desde quando; a última vez que ela esteve no pé dele */
  let daBola: Atleta | null = null, tem = -99, tocou = -99;
  const domina = (g: Atleta) => {
    if (daBola !== g || t - tocou > 1) tem = t; daBola = g;     if (g.l !== posse) { posse = g.l; desde = roubou = t; ataque = 0; } devendo = 0; if (toquesDe !== desde) { toquesDe = desde; toques = 0; } toques++;
    if (escorrega(g)) return; pensa(g); if (leva) return bola.y > RB * 2 ? conduz(g, t) : encaminha(g);
    const aperto = pertoDe(outro(g.l), g.x, g.z)[1], vai = chute[g.l] !== null, no = bola.y > RB * 2;
    // apertado, o domínio já prepara o passe; livre, sai com a bola
    if (!no && sorte() < (aperto < 2.2 ? 0.6 : vai ? (dist(g.x, g.z, g.l === "h" ? W : 0, MEIO) < 33 ? 0.8 : 0.4) : 0.08)) { fase = {tipo: "pe", dono: g, ate: t, r: {x: bola.x, y: bola.y, z: bola.z, t, ate: t, px: bola.x, pz: bola.z}}; return decide(g); }
    conduz(g, t + (aperto < 2.2 ? entre(0.1, 0.5) : g.s === "G" ? 0.3 : entre(...estilo[g.l].calma)) * (vai || noContra(g.l) ? 0.55 : 1));
  };
  /** g está com a bola (ou vai recebê-la): ele segue a jogada que o time já tenta ou, sem nenhuma, procura outra */
  const pensa = (g: Atleta) => {
    const l = g.l; if (ideia && (ideia.com !== g || t > ideia.ate)) ideia = null; if (ideia || leva || caso || meio || perdeu(l) || noContra(l) || (chute[l] !== null && avanco(l, g.x) > estilo[l].pressa)) return;
    ideia = novaIdeia<Atleta>({g, meus: time(l).filter(r => !noSolo(r)), deles: time(outro(l)).filter(o => o.s !== "G"), estilo: estilo[l], t, f: frente(l), avanco: x => avanco(l, x), linha: linha(l), meio: MEIO, larg: H, sorte});
  };
  /** a bola saiu de g para r: a jogada vai para o passo seguinte ou, se não era para ele, acabou */
  const segueIdeia = (g: Atleta, r: Atleta | null) => { if (!ideia) return; ideia = ideia.com === g && ideia.para === r && ideia.depois ? {...ideia, com: r, para: ideia.depois, depois: null, ate: t + 2.8} : null; };
  /** o quanto uma bola com efeito sai da reta (unidades), no ar por T segundos; o lado é o do pé que bate nela (manda) */
  const gira = (g: number, T: number) => desvioDaCurva(g, T) * E;
  /** g bate na bola daqui a pouco: ela sai no voo v. O corpo e a bola se encontram um pouco à frente de onde ele vai */
  const manda = (de: Atleta, v: Omit<Voo, "de" | "x" | "y" | "z" | "t">) => {
    if (bola.y > 1.4 * E) {
      const dir = Math.atan2(v.px - bola.x, v.pz - bola.z); if (de.acao?.tipo !== "cabeca") de.acao = {tipo: "cabeca", t: t + 0.02, dir, direita: true};
      fase = {tipo: "arma", dono: de, v: {...v, curva: 0, de, x: bola.x, y: bola.y, z: bola.z, t: t + 0.02}, r: {x: bola.x, y: bola.y, z: bola.z, t, ate: t, px: bola.x, pz: bola.z}}; return;
    }
    const anda = Math.hypot(de.vx, de.vz) / de.e, rumo = Math.atan2(v.px - bola.x, v.pz - bola.z), vira = Math.abs(giro(rumo - de.dir)), T = arma() + 0.3 * suave((vira - 0.9) / 1.4) + (bola.y > 2 * RB ? 0.14 : 0);
    // parado, a bola fica onde está e o corpo se ajeita; andando, ela rola até onde o corpo vai estar. Correndo e tendo de virar, ele
    // freia com ela
    const freia = suave((vira - 1) / 0.6) * suave((anda - 2) / 1.5); if (freia > 0.5) { de.ax = de.x + de.vx * 0.3; de.az = de.z + de.vz * 0.3; }
    let [x, z] = depois(de, T); let ux = Math.sin(rumo), uz = Math.cos(rumo); const pe = peDe(de, bola.x, bola.z, ux, uz), l = (pe ? -1 : 1) * LADO * de.e, fica = /* na cobrança, ela está parada */ !fase || fase.tipo === "saida" || fase.tipo === "morta" ? 1 : Math.max(suave((vira - 0.8) / 0.9) * (1 - freia), 1 - suave((anda - 0.5) / 1)) * (bola.y > 2 * RB ? 0 : 1);
    x = mix(x + ux * BATIDA * de.e + uz * l, bola.x, fica); z = mix(z + uz * BATIDA * de.e - ux * l, bola.z, fica); x = lim(x, RB, W - RB); z = lim(z, RB, H - RB);
    const d = Math.hypot(v.px - x, v.pz - z) || 1; ux = (v.px - x) / d; uz = (v.pz - z) / d; const falta = demora(de, x - ux * BATIDA * de.e - uz * l, z - uz * BATIDA * de.e + ux * l), quando = t + Math.max(T, Math.min(falta, 1.2));
    if (v.curva) v = {...v, curva: pe ? -Math.abs(v.curva) : Math.abs(v.curva)};
    bate(de, quando, pe, x, z, ux, uz, v, d);
    fase = {tipo: "arma", dono: de, v: {...v, de, x, y: RB, z, t: quando}, r: {x: bola.x, y: bola.y, z: bola.z, t, ate: quando, px: x, pz: z}}; partiu(fase.v); segueIdeia(de, v.para);
  };
  // o movimento: no passe, o pé aberto e um balanço curto; por baixo da bola, no lançamento; no chute, de chapa (de perto) ou forte
  const bate = (g: Atleta, quando: number, pe: Pe, x: number, z: number, ux: number, uz: number, v: Pick<Voo, "tipo" | "alto" | "jeito">, d: number) => {
    const chuta = v.tipo === "chute" || v.tipo === "tiro", jeito: Batida = v.jeito ?? (chuta ? d < 12 ? "chapa" : "forte" : v.tipo === "cruza" || v.alto > 1 ? "alto" : "passe");
    marcaToque(g, quando, pe, x, RB, z, ux, uz, BATIDA, true); g.acao = {tipo: "chute", t: quando, dir: Math.atan2(ux, uz), forca: jeito === "passe" ? lim(d / 13, 0.85, 1.6) : 1.6, jeito, direita: pe === 1};
  };
  /** g recebe a bola que vem de (x, z) e chega a (px, pz) no instante quando: na corrida, com ela à frente; senão, de frente para ela */
  const recebe = (g: Atleta, x: number, z: number, px: number, pz: number, quando: number, y = RB) => {
    const d = dist(x, z, px, pz) || 1, ux = (px - x) / d, uz = (pz - z) / d, v = Math.hypot(g.vx, g.vz), junto = (g.vx * ux + g.vz * uz) / E;
    if (junto > 2 && y < 2 * RB) { const a = g.vx / v, b = g.vz / v; marcaToque(g, quando, peDe(g, px, pz, a, b), px, y, pz, a, b, CONDUZIDA, false); }
    else marcaToque(g, quando, peBom(g.id), px, y, pz, -ux, -uz, y > 0.6 * E ? 0.24 : DOMINADA, false);
    if (y > 0.6 * E) g.prox = null;
  };

  // ---------- o que fazer com ela ----------
  /** o goleiro do outro time chega a (px, pz) antes de T segundos */
  const doGoleiro = (l: Lado, px: number, pz: number, T: number) => { const gl = goleiro(outro(l)); return !!gl && !gl.acao && avanco(l, px) > 74 && dist(gl.x, gl.z, px, pz) < 19 && demora(gl, px, pz) - BRACO < T - 0.05; };
  /** a quem passar: perto, livre, com o caminho aberto e, de preferência, à frente */
  const escolhe = (g: Atleta, atras = false, bx = bola.x, bz = bola.z, espera = ARMA): {r: Atleta; alto: boolean; costas: boolean; px: number; pz: number; T: number} | null => {
    const l = g.l, S = estilo[l], contra = time(outro(l)), ug = avanco(l, g.x), vai = chute[l] !== null && ug > S.pressa, sai = noContra(l), corre = vai || sai, imp = linha(l), /* no meio do ataque, a jogada acaba ali: nada de voltar para a ponta ou para longe */ fecha = avanco(l, bx) > 71 && Math.abs(bz - MEIO) < 17.5, quer = ideia?.com === g ? ideia.para : null, marcado = pertoDe(outro(l), bx, bz)[1] < 3, anda = lim((t - desde - 1.5) / 4); let melhor: ReturnType<typeof escolhe> = null, nota = -1e9;
    for (const r of time(l)) {
      if (r === g || noSolo(r) || (r.s === "G" && (ug > 34 || vai || atras)) || (atras && avanco(l, r.x) > ug)) continue;
      const d0 = dist(r.x, r.z, bx, bz); if (d0 < 5 || d0 > 40) continue;
      // nas costas da defesa: para quem está arrancando, a bola vai à frente dele
      const costas = r.arranca > t && ug > 38 && avanco(l, r.x) > ug, T0 = espera + lim(0.17 + d0 / PASSE, 0.32, 1.9), [fx, fz] = depois(r, T0 * (costas ? 1.05 : 0.95));
      const px = lim(fx + (costas ? frente(l) * 2 : 0), 2.5, W - 2.5), pz = lim(fz, 2, H - 2), d = dist(px, pz, bx, bz), vira = Math.abs(giro(Math.atan2(px - bx, pz - bz) - g.dir));
      if (impedido(r, imp) || (fecha && (Math.abs(pz - MEIO) > 16 || avanco(l, px) < avanco(l, bx) - 13.5))) continue;
      const livre = Math.min(...contra.map(o => dist(o.x, o.z, px, pz))), ux = (px - bx) / d, uz = (pz - bz) / d;
      // o adversário mais perto do caminho da bola
      const barra = Math.min(...contra.filter(o => o.s !== "G").map(o => { const k = (o.x - bx) * ux + (o.z - bz) * uz; return k < 1.5 || k > d - 1 ? 9 : Math.abs((o.x - bx) * -uz + (o.z - bz) * ux); }));
      const alto = d > 27 || (barra < 1.3 && d > 15), sobe = avanco(l, px) - ug;
      // longe demais para um passe: só nas costas da defesa, num contra-ataque ou para virar o jogo
      if (d > MUITO && (d > DE_LONGE || !(costas || (sai && sobe > 12) || Math.abs(pz - bz) > 20))) continue;
      const n = -Math.abs(d - (corre ? 18 : S.passe)) * Math.max(d > 18 ? 0.075 : 0, corre ? 0.05 : S.reto) + lim(livre, 0, 7) * 0.2 + (alto ? corre ? -0.2 : S.alto : barra < 1.3 ? -2.6 : barra < 2.2 ? -0.8 : 0) + lim(sobe, -18, corre ? 30 : 22) * (vai ? 0.16 : sai ? 0.1 : S.frente * (1 + anda)) + (costas ? 1.1 : 0) + (r === ultimo ? -0.9 : 0) + (r.id === sugerido ? 0.7 : 0)
        + (marcado && sobe < 3 && !corre ? S.volta * (1 - 0.6 * anda) : 0) + (vai ? 0 : procura(r.s, ug + 16 * anda) * (sai ? 0.4 : 1)) + (nivel[r.id] ?? 0) * 0.35 + (Math.abs(pz - bz) > 24 ? 0.4 : 0) - 0.9 * suave((vira - 1.2) / 1.4) + sorte() * 0.9
        // a jogada que o time tenta; para trás, só com alguém em cima; e para dentro da área, só se uma finalização vem aí
        + (r === quer ? alto || barra >= 1.2 ? 3.6 : 0.6 : 0) - (avanco(l, px) > 74 && doGoleiro(l, px, pz, espera + T0) ? 5 : 0) - (sobe < -3 && !marcado && r !== quer ? 0.55 + S.frente * lim(-sobe, 0, 16) : 0) - (chute[l] === null && ug < 80 && avanco(l, px) > 83 && Math.abs(pz - MEIO) < 20 ? 1.6 : 0);
      if (n > nota) { nota = n; melhor = {r, alto, costas, px, pz, T: alto ? minimo(d, NATURAL) : lim(0.17 + d / PASSE, 0.3, 2.2)}; }
    }
    return melhor;
  };
  /** a bola que vai pelo alto a n unidades daqui, em T segundos: a altura sai do tempo no ar; se ela cair antes, chega pelo chão */
  const voa = (n: number, T: number, py = RB) => ({py: direto(n, T, py > 1.5 * E) ? py : RB, dur: T, alto: Math.max(1.4, GRAV * E * Math.min(T, NATURAL * Math.sqrt(ALCANCE)) ** 2 / 8), voa: true});
  /** o lugar da bola alta para r: se ele não chega a (px, pz) nem com ela quicando, mais perto dele. espera: até o toque */
  const aoAlcance = (r: Atleta, px: number, pz: number, bx: number, bz: number, espera: number, mais = maximo): [x: number, z: number] => {
    for (let k = 0; k < 5 && demora(r, px, pz) - espera > mais(dist(px, pz, bx, bz)); k++) { px = mix(px, r.x + r.vx * 0.3, 0.3); pz = mix(pz, r.z + r.vz * 0.3, 0.3); } return [lim(px, 2, W - 2), lim(pz, 2, H - 2)];
  };
  /** o passe de g com a bola em (bx, bz): para quem, por onde e em quanto tempo; espera: até o toque. null: ninguém */
  const planoDoPasse = (g: Atleta, atras: boolean, bx: number, bz: number, espera: number): Omit<Voo, "de" | "x" | "y" | "z" | "t"> | null => {
    const p = escolhe(g, atras, bx, bz, espera) ?? (atras ? escolhe(g, false, bx, bz, espera) : null); if (!p) return null;
    let {r, px, pz, T} = p; const l = g.l;
    contas.passes++; if (p.alto) contas.lancamentos++;
    // quem recebe parado ou devagar vai um ou dois passos ao encontro da bola, em vez de esperar por ela
    const D = dist(px, pz, bx, bz); if (!p.alto && !p.costas && D > 9 && Math.hypot(r.vx, r.vz) < 2.4 * E) { const k = Math.min(entre(0.6, 1.8), D * 0.2) / D; px = mix(px, bx, k); pz = mix(pz, bz, k); T *= 1 - k * 0.7; }
    if (p.alto) { [px, pz] = aoAlcance(r, px, pz, bx, bz, espera); T = tempoDaBola(dist(px, pz, bx, bz), demora(r, px, pz) - espera, NATURAL); }
    else T = Math.max(T, Math.min(T + 0.6, demora(r, px, pz) - espera)); r.ax = px; r.az = pz; r.arranca = 0;
    return {tipo: p.alto ? "lanca" : "passe", para: r, px, pz, ...(p.alto ? voa(dist(px, pz, bx, bz), T, r.l === l && sorte() < 0.45 ? 1.28 * E : RB) : {py: RB, dur: T, alto: 0})};
  };
  /** a saída de bola: um toque para trás. Quem a dá não toca nela de novo antes de outro */
  const daSaida = (g: Atleta) => {
    const v = planoDoPasse(g, true, bola.x, bola.z, ARMA); if (v) return manda(g, v);
    const r = time(g.l).filter(r => r !== g && r.s !== "G" && avanco(g.l, r.x) < W / 2).sort((a, b) => dist(a.x, a.z, bola.x, bola.z) - dist(b.x, b.z, bola.x, bola.z))[0]; if (!r) return conduz(g, t + 0.25);
    const d = dist(r.x, r.z, bola.x, bola.z); contas.passes++; r.ax = r.x; r.az = r.z; manda(g, {tipo: "passe", para: r, px: r.x, py: RB, pz: r.z, dur: lim(0.17 + d / PASSE, 0.3, 2.2), alto: 0});
  };
  const passa = (g: Atleta, atras = false) => { const v = planoDoPasse(g, atras, bola.x, bola.z, ARMA); if (!v) { conduz(g, t + 0.25); return; } manda(g, v); };
  // ---------- perder a bola (perda.ts): sempre com um adversário na jogada, e nunca de presente ----------
  /** o jeito mais natural de g perdê-la agora. pressa: o quanto a hora já passou (0 a 1); custo: o que mais pesa, antes de um lance */
  const comoPerde = (g: Atleta, pressa: number, custo: (o: Atleta, x: number, z: number, T: number) => number = () => 0): Perda<Atleta> | null => {
    const l = g.l, imp = linha(l) + 0.4, deles = time(outro(l)).filter(o => o.s !== "G" && !noSolo(o)); return ondePerde<Atleta>({x: bola.x, z: bola.z, espera: arma(), meus: time(l).filter(r => r !== g && !noSolo(r) && avanco(l, r.x) <= imp), deles, demora, depois: (o, s) => depois(o, s), avanco: x => avanco(l, x), rasteira: n => lim(0.17 + n / PASSE, 0.3, 2.2), longa: n => minimo(n, NATURAL), grama: ROLA, aperto: pertoDe(outro(l), g.x, g.z)[1], goleiro: g.s === "G", pressa, custo, sorte, dentro: (x, z) => x > 2 && x < W - 2 && z > 1.5 && z < H - 1.5});
  };
  /** g passa (ou lança), e a bola é de um adversário, que se antecipa; o companheiro para quem ela ia também vai nela */
  const entrega = (g: Atleta, {jeito, quem, alvo, px, pz, dur}: Perda<Atleta>) => {
    const n = dist(px, pz, bola.x, bola.z), alto = jeito === "aerea" || jeito === "chutao"; contas.passes++; if (alto) contas.lancamentos++; perda = jeito; quem.ax = px; quem.az = pz; if (alvo) alvo.arranca = 0;
    manda(g, {para: quem, pra: alvo, perda: jeito, px, pz, ...(alto ? {tipo: "lanca", ...voa(n, tempoDaBola(n, demora(quem, px, pz) - arma(), NATURAL), jeito === "aerea" ? 1.9 * E : RB)} : {tipo: "passe", py: RB, dur, alto: 0})});
  };
  /** o domínio ruim: com alguém em cima, a bola escapa no primeiro toque, e quem aperta chega nela antes. false: ele a domina */
  const escorrega = (g: Atleta) => {
    if (g.s === "G" || bola.y > 2 * RB || caso || (leva ? g.l === leva.i.l || !!leva.sai || leva.pronta != null : !perdeu(g.l))) return false; const [o, d] = pertoDe(outro(g.l), g.x, g.z); if (!o || d > 3.6 || d < 0.9 || noSolo(o) || sorte() > 0.6) return false;
    const [x, z] = escapada(bola.x, bola.z, g.vx, g.vz, o.x, o.z, entre(1.3, 2.3)), T = Math.max(0.28, demora(o, x, z)); if (T > 0.8 || x < 1.5 || x > W - 1.5 || z < 1.5 || z > H - 1.5) return false;
    perda = "dominio"; ultimo = null; solta(g); fase = {tipo: "voo", v: {tipo: "rebote", de: g, para: o, pra: g, perda, x: bola.x, y: bola.y, z: bola.z, px: x, py: RB, pz: z, t, dur: T, alto: 0}}; o.ax = x; o.az = z; partiu(fase.v); return true;
  };
  /** a bola longa disputada pelo alto: o ganha, e a manda de cabeça para um companheiro. false: não há nenhum à mão */
  const ganhaNoAlto = (o: Atleta) => {
    const f = frente(o.l); let m: {r: Atleta; x: number; z: number; T: number; nota: number} | null = null;
    for (const r of time(o.l)) if (r !== o && r.s !== "G" && !noSolo(r)) { const n0 = dist(r.x, r.z, o.x, o.z); if (n0 < 4 || n0 > 20) continue; const [x, z] = depois(r, 0.8, mix(r.x, o.x, 0.2), mix(r.z, o.z, 0.2)), n = dist(x, z, bola.x, bola.z), T = Math.max(0.42 + n / 24, demora(r, x, z)), livre = Math.min(6, pertoDe(outro(o.l), x, z)[1]), nota = T - livre * 0.12 - lim((x - o.x) * f, -6, 8) * 0.04 + (leva ? dist(x, z, leva.x, leva.z) / PRESSA : 0); if (T < 1.5 && (!m || nota < m.nota)) m = {r, x, z, T, nota}; }
    if (!m) return false; const {r, x, z, T} = m; if (posse !== o.l) { posse = o.l; desde = roubou = t; ataque = 0; } devendo = 0; fase = {tipo: "voo", v: {tipo: "rebote", de: o, para: r, x: bola.x, y: bola.y, z: bola.z, px: x, py: RB, pz: z, t, dur: T, alto: 0.5}}; r.ax = x; r.az = z; partiu(fase.v); return true;
  };
  /** o goleiro gl num chute que já tem o caminho e a hora: ele defende (noGol) ou vê a bola sair */
  const noChute = (gl: Atleta, v: Voo, noGol: boolean) => {
    // (a que vai para fora, com ele à frente do gol: ele se joga nela quando ela passa por ele)
    const {t: ini, dur} = v, ub = avanco(v.de!.l, v.x), sai = W - avanco(v.de!.l, gl.x), corta = !noGol && sai > 2.2 && ub < W - sai - 2 ? (W - sai - ub) / (W - ub) : 1, T = dur * corta, [X, py, pz] = corta < 1 ? noVoo(v, T) : [v.px, v.py, v.pz];
    if (!noGol && sai > 2.2 && corta === 1) return;  // (quem chuta já passou por ele: ele só olha)
    const tg = ini + T, [px, , bz] = praOGol(gl.l, [X, 0, pz]), V = Math.hypot(gl.vx, gl.vz), F = FREIA * E, Vc = F / 9, freia = Math.max(0, V - Vc) / F, agora = t;
    // de onde ele salta: de onde estiver nessa hora, freando a partir de agora
    const aqui = (quando = Infinity): [number, number] => { const s = Math.max(0, quando - agora), a = Math.min(s, freia), para = V * a - F * a * a / 2 + Math.min(V, Vc) / 9 * (1 - Math.exp(-9 * Math.max(0, s - freia))), [x, , z] = praOGol(gl.l, [gl.x + gl.vx / (V || 1) * para, 0, gl.z + gl.vz / (V || 1) * para]); return [x, z]; };
    // o goleiro age no referencial do gol: x ao longo da linha, z para dentro do campo
    // a que sai rente à trave: ele se joga nela, e não alcança
    const vai = !noGol; if (vai && (py > M.trave + 1.1 || (corta < 1 ? Math.abs(px - praOGol(gl.l, [gl.x, 0, gl.z])[0]) > 5 * E : Math.abs(px) > M.gol / 2 + 2))) return;  // (a que vai longe: ele a acompanha com uns passos)
    // ele ainda anda um pouco entre o chute e o salto: o plano conta com isso
    const planeja = (sai: number) => planoDoGoleiro({tGol: tg, fim: noGol ? "def" : "fora", ...(vai ? {salto: {t: ini + 0.12, x: aqui()[0] + lim((px - aqui()[0]) * 0.7, -2.4 * E, 2.4 * E), y: corta < 1 ? bz : 2}} : {})}, {chute: ini, bola: () => [px, bz, py]}, q => aqui(q <= ini ? sai : q), 1, E, Math.max(0, ini - t));
    let plano = planeja(ini); for (let k = 0; k < 2 && "ini" in plano; k++) plano = planeja(tg + plano.ini);
    gl.acao = {tipo: "defesa", t: tg, plano, ini}; gl.ax = gl.x; gl.az = gl.z;
  };
  /** a bola vai para o gol: o goleiro defende, ou ela passa por fora */
  const finaliza = (g: Atleta, falta = false) => {
    if (!falta && !chute[g.l] && sorte() < 0.65 && travado(g, true)) return;
    // (o goleiro que acabou de entrar, e ainda vem do banco, não está no gol)
    const l = g.l, ele = goleiro(outro(l)), gl = ele && dist(ele.x, ele.z, l === "h" ? W : 0, MEIO) < 22 ? ele : null, noGol = chute[l]! && !!gl && avanco(l, gl.x) > avanco(l, bola.x) + 0.5, lado = sorte() < 0.5 ? 1 : -1, alto = bola.y;
    // com o goleiro fora do gol, ele defende ali, no caminho da bola; de muito perto, ela bate no peito dele
    const ub = avanco(l, bola.x), fora = gl ? W - avanco(l, gl.x) : 0, perto = gl ? avanco(l, gl.x) - ub : 99, saiu = noGol && fora > 3 && perto < 4 ? gl : null, plano = !saiu && noGol && gl && fora > 1.6 ? Math.min(fora, W - ub - 1.5) : 0, X = saiu ? saiu.x : l === "h" ? W - plano : plano, d = dist(bola.x, bola.z, X, saiu ? saiu.z : MEIO);
    chute[l] = null; ataque = 0; contas.chutes++;
    // um em cada três vai rasteiro; os outros sobem e caem na gravidade, e o colocado faz curva
    const chao = !falta && !saiu && alto < E && sorte() < 0.34, pz = saiu ? saiu.z : noGol ? plano ? gl!.z + lim(mix(MEIO + lado * entre(0.4, M.gol / 2 - 0.4), bola.z, plano / (W - ub)) - gl!.z, -2.1, 2.1) : MEIO + lado * entre(0.4, M.gol / 2 - 0.4) : MEIO + lado * entre(M.gol / 2 + 0.5, M.gol / 2 + 3.2), py = saiu ? 1.05 * E : chao ? RB + 0.02 : noGol ? entre(RB + 0.3, M.trave - 0.4) : sorte() < 0.4 ? M.trave + entre(0.5, 2) : entre(RB + 0.2, M.trave), T = falta ? lim(d / 20, 0.9, 1.4) : lim(d / CHUTE, 0.32, 1.15);
    manda(g, {tipo: "chute", para: null, px: X, py, pz, dur: T, alto: alto > E || chao ? 0 : GRAV * E * T * T / 8, curva: saiu || chao || alto > E ? 0 : gira(falta ? EFEITO.fal : d > 12 && sorte() < 0.5 ? EFEITO.col : EFEITO.bate, T), fim: noGol ? "def" : "fora"});
    if (gl) noChute(gl, (fase as {v: Voo}).v, noGol);
  };
  /** a bola levantada na área que cai perto do goleiro: ele sai, salta e fica com ela, se o motor já a dá ao time dele; senão, soca, e ela
   *  cai para quem chegar. false: ele não chega */
  const saiNela = (g: Atleta) => {
    const l = g.l, f = frente(l), gl = goleiro(outro(l)), fica = perdeu(l) && !leva && !caso; if (!gl || gl.acao || gl.hora || noSolo(gl) || (!fica && sorte() > 0.6)) return false;
    const px = (l === "h" ? W : 0) - f * entre(3.4, 6.4), pz = MEIO + lim((bola.z - MEIO) * 0.1 + entre(-2.6, 2.6), -4.5, 4.5), n = dist(px, pz, bola.x, bola.z), T = lim(demora(gl, px, pz) - ARMA + 0.1, Math.max(0.85, minimo(n, CRUZADA)), Math.max(0.95, minimo(n, NATURAL))), py = 2.32 * E; if (n < 11 || n > DE_LONGE || demora(gl, px, pz) > T + ARMA || !direto(n, T, true)) return false;
    let seg: Voo | undefined; if (!fica) {
      const cx = px - f * entre(13, 18), cz = lim(pz + entre(7, 13) * (sorte() < 0.5 ? 1 : -1), 4, H - 4), r = [...time("h"), ...time("a")].filter(q => q.s !== "G" && q !== g && !noSolo(q)).sort((a, b) => demora(a, cx, cz) - demora(b, cx, cz) + (b.l === l ? 0.4 : 0) - (a.l === l ? 0.4 : 0))[0]; if (!r || demora(r, cx, cz) > T + ARMA + 1.5) return false;
      seg = {tipo: "lanca", de: gl, para: r, x: px, y: py, z: pz, px: cx, py: RB, pz: cz, t: 0, dur: Math.max(0.95, demora(r, cx, cz) - T - ARMA), alto: 1.2};
    }
    contas.passes++; contas.cruzamentos++; manda(g, {tipo: "cruza", para: gl, px, pz, ...voa(n, T, py), curva: gira(EFEITO.cruza, T), ...(seg ? {seg} : {})}); const v = (fase as {v: Voo}).v; if (v.seg) v.seg.t = v.t + v.dur; return true;
  };
  /** a bola enfiada passa um pouco da conta: o atacante corre nela, e o goleiro sai e fica com ela. false: não há quem corra, ou ele não chega */
  let saiuGl = -9;
  const comprida = (g: Atleta, /** o mais que o companheiro pode chegar atrasado nela (s) */ atras = 2) => {
    const l = g.l, f = frente(l), gl = goleiro(outro(l)), ug = avanco(l, g.x), imp = linha(l); if (!gl || gl.acao || gl.hora || noSolo(gl) || bola.y > 2 * RB) return false; let m: {r: Atleta; px: number; pz: number; T: number; alto: boolean; nota: number} | null = null;
    for (const r of time(l)) {
      const u = avanco(l, r.x); if (r === g || r.s === "G" || noSolo(r) || impedido(r, imp) || u < ug + 2 || u < imp - 12) continue;
      for (const q of [74, 77, 80, 83, 86, 89, 92, 94.5]) for (const k of [0.35, 0.65]) {
        const px = W / 2 + f * (q - W / 2), pz = lim(mix(r.z, MEIO, k), MEIO - 15, MEIO + 15), n = dist(px, pz, bola.x, bola.z); if (n < 12 || n > 46 || q < u + 7) continue; const alto = n > 27 || time(outro(l)).some(o => o.s !== "G" && noMeio(o, px, pz) < 1.4), T = alto ? minimo(n, NATURAL) : lim(0.17 + n / PASSE, 0.4, 2.1), quando = arma() + T, a = demora(r, px, pz) - quando, b = demora(gl, px, pz) - BRACO - quando;
        if (b > -0.25 || a < 0.25 || a > atras) continue; const nota = Math.abs(a - 0.35) + n * 0.01 + sorte() * 0.2; if (!m || nota < m.nota) m = {r, px, pz, T, alto, nota};
      }
    }
    if (!m) return false; const {r, px, pz, T, alto} = m, n = dist(px, pz, bola.x, bola.z); contas.passes++; if (alto) contas.lancamentos++; r.arranca = 0; r.ax = px; r.az = pz; perda = "goleiro"; manda(g, {tipo: alto ? "lanca" : "passe", para: r, perda: "goleiro", px, pz, ...(alto ? voa(n, T) : {py: RB, dur: T, alto: 0})}); return true;
  };
  /** o quanto o está longe da reta da bola até (px, pz) */
  const noMeio = (o: Atleta, px: number, pz: number) => { const n = dist(px, pz, bola.x, bola.z) || 1, ux = (px - bola.x) / n, uz = (pz - bola.z) / n, k = (o.x - bola.x) * ux + (o.z - bola.z) * uz; return k < 1 || k > n - 1 ? 9 : Math.abs((o.x - bola.x) * -uz + (o.z - bola.z) * ux); };
  const cruza = (g: Atleta) => {
    if (sorte() < 0.45 && travado(g, false)) return true; if (!leva && chute[g.l] === null && saiNela(g)) return true;
    const l = g.l, X = l === "h" ? W : 0, alvo = time(l).filter(r => r !== g && r.s !== "G" && avanco(l, r.x) > 72 && !impedido(r)).sort((a, b) => dist(a.x, a.z, X, MEIO) - dist(b.x, b.z, X, MEIO))[0]; if (!alvo) return false;
    let fundo = entre(7, 11); while (fundo < 14 && doGoleiro(l, X - frente(l) * fundo, lim(alvo.z + alvo.vz * 0.4, MEIO - 7, MEIO + 7), ARMA + 1.4)) fundo += 1.5;  // (longe do goleiro)
    const [px, pz] = aoAlcance(alvo, X - frente(l) * fundo, lim(alvo.z + alvo.vz * 0.4, MEIO - 7, MEIO + 7), bola.x, bola.z, ARMA, n => minimo(n, CRUZADA)), d = dist(px, pz, bola.x, bola.z), T = lim(demora(alvo, px, pz) - ARMA, minimo(d, NATURAL), minimo(d, CRUZADA)); if (d > DE_LONGE) return false;
    contas.passes++; contas.cruzamentos++; manda(g, {tipo: "cruza", para: alvo, px, pz, ...voa(d, T, 1.95 * E), curva: gira(EFEITO.cruza, T)}); alvo.ax = px; alvo.az = pz; alvo.arranca = 0; return true;
  };
  /** está na hora de perder a bola: o motor a deu ao outro time. Quem está para chutar segura mais um pouco */
  // a posse da cena acompanha a do motor pelo total: quem já ficou com a bola mais do que a parte dele a perde, e quem ficou
  // menos a segura
  const perdeu = (l: Lado) => { const passou = (l === "h" ? sobra : -sobra) - (avanco(l, bola.x) > 52 ? 1.7 : 0); return t - desde > POSSE && !(toques < TOQUES && passou < CURTA) && (passou > 3 || ((quer !== l ? passou > 0.4 : passou > 2) && !(chute[l] !== null && ataque && t - ataque < 6))); };
  /** o bote de o em g, que está com a bola: ele chega nela daqui a T segundos ou, se ela vai se afastando, um pouco depois. false: não dá.
   *  jeito: na falta, de carrinho, na perna de quem está com ela (chegada), ou com o corpo nele (tranco) */
  const bote = (o: Atleta, g: Atleta, T: number, ate: number, jeito: "bote" | "carrinho" | "tranco" | "chegada" = "bote") => {
    let bx = 0, bz = 0, ux = 0, uz = 0; let R = jeito === "carrinho" ? ESTICADA : jeito === "tranco" ? 0.72 : 0.62; const pra = jeito === "tranco" ? 0 : jeito === "chegada" ? 0.12 : jeito === "carrinho" ? 0.4 : 0.5, solto = jeito === "tranco" || jeito === "chegada";
    for (let n = 0; ; n++) {
      const [x, z] = depois(g, T); bx = lim(x + Math.sin(g.dir) * pra * E, 2, W - 2); bz = lim(z + Math.cos(g.dir) * pra * E, 2, H - 2); const d = dist(o.x, o.z, bx, bz) || 1; ux = (bx - o.x) / d; uz = (bz - o.z) / d;
      if (jeito !== "bote") R = Math.min(R, Math.max(0.4, d / o.e));  // já em cima dele: daí mesmo
      const falta = demora(o, bx - ux * R * o.e, bz - uz * R * o.e); if (falta <= T + 0.02) break; T = falta; if (T > ate || n > 3) return false;
    }
    const pe = peDe(o, bx, bz, ux, uz);
    if (jeito === "bote") contas.botes++; marcaToque(o, t + T, pe, bx, RB, bz, ux, uz, R, false); ultimo = null;
    if (jeito === "carrinho") { o.queda = {tipo: "carrinho", s: t + T, ate: t + T + 1.7, l: pe ? -1 : 1, bola: o.prox!}; o.acao = null; } else o.acao = {tipo: jeito === "tranco" ? "tranco" : "bote", t: t + T, dir: Math.atan2(ux, uz), direita: pe === 1}; if (jeito === "tranco") o.prox = o.passos.marcado = null;
    const [px, pz] = !solto ? [bx, bz] : [lim(bx + Math.sin(g.dir) * 0.7 * E, RB, W - RB), lim(bz + Math.cos(g.dir) * 0.7 * E, RB, H - RB)]; solta(g);
    fase = {tipo: "bote", dono: g, quem: o, r: {x: bola.x, y: bola.y, z: bola.z, t, ate: t + T, px, pz}}; return true;
  };
  const decide = (g: Atleta) => {
    if (leva) return encaminha(g);
    const l = g.l, u = avanco(l, g.x), X = l === "h" ? W : 0, aoGol = dist(g.x, g.z, X, MEIO), [ap, da] = pertoDe(outro(l), g.x, g.z), largo = Math.abs(g.z - MEIO);
    if (chute[l] !== null) {
      if (u > estilo[l].pressa) ataque ||= t;
      if ((largo < 16 && aoGol < 38) || (largo < 21 && aoGol < 34 && sorte() < 0.45)) return finaliza(g);
      if (u > 67 && largo >= 15 && cruza(g)) return;
      // aberto e com campo livre, leva até a linha de fundo antes de cruzar
      if (u > 56 && largo >= 13 && da > 1.8) { conduz(g, t + 0.3); return; }
      // demorou demais: chuta de longe, ou a jogada fica para a próxima
      if (ataque && t - ataque > 1.4 && aoGol < 38) return finaliza(g);
    }
    // está na hora de perdê-la: com alguém em cima, o bote, o drible que não passa ou, na beira do campo, a bola pela lateral; senão, um passe
    // que se corta. Se nada disso é natural daqui, o time segue jogando, e arrisca mais a cada toque
    if (ap && !meio && perdeu(l)) {
      devendo ||= t; const pr = lim((t - devendo) / 4);
      if (g.s !== "G") {
        if (u > 60 && largo > 8 && sorte() < 0.7 && saiNela(g)) return;
        if (u > 38 && !leva && comprida(g, 3.2)) return;
        if (largo > BEIRADA && da < 3.5 && podeParar() && sorte() < 0.75) { perda = "fora"; return praFora(g); }
        if (da < 2.8 && sorte() < 0.6 && bote(ap, g, 0.34, 0.95)) { perda = "desarme"; return; }
        if (u > 40 && sorte() < 0.5 && dribla(g, 2, true)) { perda = "drible"; return; }
      }
      const p = comoPerde(g, pr); if (p && p.nota < 0.6 + 1.5 * pr) return entrega(g, p);
    }
    // a bola nas costas da defesa que corre demais: o goleiro sai e fica com ela
    if (!meio && !leva && !caso && chute[l] === null && u > 42 && u < 76 && toques > 5 && !perdeu(l) && t - saiuGl > 12 && sorte() < 0.85 && comprida(g)) { saiuGl = t; return; }
    // na ponta, sem uma finalização para mostrar: às vezes ele cruza assim mesmo, e um zagueiro tira
    if (!meio && chute[l] === null && u > 70 && largo > 13 && !perdeu(l) && toques > 2 && sorte() < estilo[l].cruza * 0.5 && levanta(g, l, null, () => true)) return;
    // no meio do ataque, a jogada acaba ali: o chute travado, o drible, o toque curto para quem chega
    if (!meio && chute[l] === null && u > 74 && largo < 17 && !perdeu(l)) { const r = sorte(); if (r < 0.2 && toques > 2 && travado(g, true)) return; if (r < 0.65 && dribla(g, 3)) return; }
    if (duelo(g, 1)) return;
    // na ultrapassagem, ele segura a bola até o companheiro passar
    if (ideia?.com === g && ideia.tipo === "ultrapassagem" && t < Math.min(ideia.ate, tem + PACIENCIA) && da > 1.6 && avanco(l, ideia.para.x) < u + 2.5) return conduz(g, t + 0.15);
    passa(g);
  };
  /** com a posse garantida, quem está com a bola é travado (a bola espirra), sofre uma falta ou dribla. k: o quanto isso é provável agora. false:
   *  nada disso */
  const duelo = (g: Atleta, k: number) => {
    const l = g.l, [o, d] = pertoDe(outro(l), g.x, g.z); if (leva || caso || meio || g.s === "G" || bola.y > 2 * RB || perdeu(l) || t - tem > 2.4) return false;
    const r = sorte() / k; if (o && !noSolo(o) && !o.acao && d < 3.5) {
      if (r < DUELO.falta && cabeFalta(avanco(l, g.x)) && podeParar() && bote(o, g, 0.32, 0.8, sorte() < 0.6 ? "chegada" : "tranco")) { (fase as {falta?: boolean}).falta = true; return true; }
      if (r < DUELO.falta + DUELO.divide && t - dividiu > 1.6 && bote(o, g, 0.32, 0.7)) { (fase as {solta?: boolean}).solta = true; dividiu = t; return true; }
    }
    return dribla(g, k);
  };
  /** g encara quem está na frente dele: finta para um lado e sai pelo outro. false: não é hora para isso */
  const dribla = (g: Atleta, k = 1, perde = false) => {
    const l = g.l, u = avanco(l, g.x), n = nivel[g.id] ?? 0; if (t - driblou < 1.6 || sorte() > k * arrisca(estilo[l].dribla, n, u)) return false;
    let o: Atleta | null = null, d: number = DUELO.longe; for (const a of time(outro(l))) { const e = dist(g.x, g.z, a.x, a.z); if (e < d && e > DUELO.perto && a.s !== "G" && !noSolo(a) && !a.acao && !a.drible && (avanco(l, a.x) - u) / e > 0.12) { d = e; o = a; } } if (!o) return false;
    const {tipo, dura} = finta(sorte, n), s = t + dura, l2 = time(outro(l)).filter(a => a !== o), s1 = saida(g.x, g.z, o.x, o.z, (x, z) => x < 3 || x > W - 3 || z < 2.5 || z > H - 2.5 ? -1 : Math.min(...l2.map(a => dist(a.x, a.z, x, z)))), {dele, marca} = partes(tipo, t, s, s1, o.dir), {ux, uz} = s1;
    // na finta, ele anda devagar, com ela perto do pé, até um passo do marcador
    const anda = Math.min(d - 1.75, 2.6 * dura, Math.hypot(g.vx, g.vz) * dura * 0.75 + 0.35), x = lim(g.x + ux * anda + ux * CONDUZIDA * g.e, 1, W - 1), z = lim(g.z + uz * anda + uz * CONDUZIDA * g.e, 1, H - 1), T = Math.max(dura, demora(g, x - ux * CONDUZIDA * g.e, z - uz * CONDUZIDA * g.e)); if (T > dura + 0.5 || dist(x, z, bola.x, bola.z) > 4) return false;
    dele.s = marca.s = t + T; g.drible = dele; if (!perde) o.drible = marca; solta(o); marcaToque(g, t + T, peDoDrible(dele) ?? 1, x, RB, z, ux, uz, CONDUZIDA, false); contas.dribles++; driblou = t;
    const [p] = pedaladas(dele), pisa = p ? g.passos.marcado : null; if (p) g.passos.marcado = encontroDaPedalada(p, apoio(1.6));
    fase = {tipo: "drible", dono: g, quem: o, r: {x: bola.x, y: bola.y, z: bola.z, t, ate: t + T, px: x, pz: z}, s: t + T, ux, uz, dx: s1.dx, dz: s1.dz, foi: false, pisa, perde}; return true;
  };
  /** a finta acabou: ele empurra a bola para o lado do marcador e vai atrás dela; e, quando a alcança, segue o jogo */
  const saiuDoDrible = (f: Extract<Fase, {tipo: "drible"}>) => {
    const g = f.dono; if (f.foi) return conduz(g, t + entre(0.15, 0.7)); if (f.perde) { largaDrible(); if (!noSolo(f.quem) && bote(f.quem, g, 0.26, 0.8)) return; }
    const x = lim(bola.x + f.dx, 1.5, W - 1.5), z = lim(bola.z + f.dz, 1.5, H - 1.5), d = dist(x, z, bola.x, bola.z) || 1, vx = (x - bola.x) / d, vz = (z - bola.z) / d, qx = vx * 0.6 + f.ux * 0.4, qz = vz * 0.6 + f.uz * 0.4, q = Math.hypot(qx, qz) || 1, ux = qx / q, uz = qz / q, T = Math.max(0.42, demora(g, x - ux * CONDUZIDA * g.e, z - uz * CONDUZIDA * g.e));
    marcaToque(g, t + T, peDe(g, x, z, ux, uz), x, RB, z, ux, uz, CONDUZIDA, false); fase = {...f, r: {x: bola.x, y: RB, z: bola.z, t, ate: t + T, px: x, pz: z}, foi: true};
  };
  /** a dividida: a bola sai do pé de quem a tinha, e fica com quem chegar antes */
  const espirra = (o: Atleta, g: Atleta) => {
    // na beira do campo, ela sai: o lateral é de quem a tinha
    const L = Math.sign(bola.z - MEIO); if (Math.abs(bola.z - MEIO) > BEIRADA && podeParar() && sorte() < 0.9) { const z = L > 0 ? H + 0.3 : -0.3, d = Math.abs(z - bola.z); ultimo = null; fase = {tipo: "voo", v: {tipo: "rebote", de: o, para: null, x: bola.x, y: bola.y, z: bola.z, px: lim(bola.x + entre(-3, 3), 3, W - 3), py: RB, pz: z, t, dur: lim(0.15 + d / 11, 0.25, 1.3), alto: 0.3, sai: {tipo: "lat", l: g.l}}}; return; }
    const r = Math.atan2(o.vx + g.vx * 0.5, o.vz + g.vz * 0.5) + entre(-1.1, 1.1), v = entre(4, 7.5); ultimo = null; sobrou(Math.sin(r) * v, Math.cos(r) * v);
  };
  /** o drible foi interrompido: o corpo volta ao normal aos poucos */
  const largaDrible = () => { for (const g of gente.values()) if (g.drible && t < g.drible.s) g.drible.fim ??= t; };
  /** do mundo para o referencial do gol que o time l defende (x ao longo da linha, z para dentro do campo), e de volta */
  const praOGol = (l: Lado, [x, y, z]: P3): P3 => l === "h" ? [MEIO - z, y, x] : [z - MEIO, y, W - x], doGol = (l: Lado, [x, y, z]: P3): P3 => l === "h" ? [z, y, MEIO - x] : [W - z, y, MEIO + x];

  /** a bola saiu para quem vai recebê-la: ele marca a hora de chegar nela */
  const partiu = (v: Voo) => { const g = v.para; if (!g) return; if (v.tipo === "cruza") { g.hora = {t: v.t + v.dur, x: v.px - Math.sign(v.px - W / 2) * 0.16 * E, z: v.pz}; g.prox = null; } else recebe(g, v.x, v.z, v.px, v.pz, v.t + v.dur, v.py); goleiroSai(v); };
  /** se o goleiro do outro time chega antes nela, ele vai. Antes de um lance, só quem não ataca é que perde a bola assim */
  const goleiroSai = (v: Voo) => {
    const g = v.para!; if (v.seg || g.s === "G" || (v.de && v.de.l !== g.l) || caso || meio || pen || (leva && g.l === leva.i.l)) return; const s = pegaAntes(outro(g.l), v); if (!s) return;
    v.sai1 = s; const gl = s.g, dx = s.x - gl.x, dz = s.z - gl.z, n = Math.hypot(dx, dz) || 1;
    if (s.pe) { const ux = s.pe.px - s.x, uz = s.pe.pz - s.z, d = Math.hypot(ux, uz) || 1, pe = peDe(gl, s.x, s.z, ux / d, uz / d); bate(gl, s.t, pe, s.x, s.z, ux / d, uz / d, {tipo: "lanca", alto: 2}, d); }
    else gl.hora = {t: s.t, x: s.x - dx / n * 0.35 * E, z: s.z - dz / n * 0.35 * E};
  };
  /** a bola no chão está ao alcance do pé de g */
  const alcanca = (g: Atleta, x: number, z: number) => dist(g.x, g.z, x, z) < 0.95 * g.e;
  /** a velocidade da bola no fim de v: a que vai pelo chão perde força */
  const velNoFim = (v: Voo) => { if (v.arco) return velDoArco(v.arco); const D = dist(v.x, v.z, v.px, v.pz) || 1, p = v.tipo === "rebote" ? 1.4 : v.alto <= 1 ? ROLA : 0; return p ? D * p * Math.exp(-p * v.dur) / (1 - Math.exp(-p * v.dur)) : D / v.dur; };
  /** ela chegou e g ainda não: segue rolando, perdendo força, até onde ele a alcança */
  const escapa = (g: Atleta, v: Voo) => {
    const D = dist(v.x, v.z, v.px, v.pz) || 1, vel = velNoFim(v); let T = 0.2;
    const em = (T: number): [number, number] => { const d = vel * (1 - Math.exp(-1.4 * T)) / 1.4; return [lim(bola.x + (v.px - v.x) / D * d, RB, W - RB), lim(bola.z + (v.pz - v.z) / D * d, RB, H - RB)]; };
    while (T < 1.2 && demora(g, ...em(T)) > T) T += 0.05;
    const [px, pz] = em(T);
    if (leva) leva.desvio = null; g.ax = px; g.az = pz; g.acao = null; fase = {tipo: "voo", v: {...v, tipo: "rebote", x: bola.x, y: RB, z: bola.z, px, py: RB, pz, t: v.t + v.dur, dur: T, alto: 0, voa: false, arco: undefined, seg: undefined}}; partiu(fase.v); rola(0);
  };
  // a bola chegou
  const chega = (v: Voo) => {
    ultimo = v.tipo === "passe" || v.tipo === "lanca" ? v.de : null;
    if (v.tipo === "chute") {
      const l = v.px > W / 2 ? "a" as const : "h" as const, gl = goleiro(l);
      // na deixa de um escanteio, ele espalma para trás do gol
      if (v.seg && leva) { contas.defesas++; posse = l; desde = t; fase = {tipo: "voo", v: v.seg}; rola(0); return; }
      if (v.fim === "def" && gl && gl.acao?.tipo === "defesa") {
        contas.defesas++;
        if (gl.acao.plano.tipo !== "ponte") { firma(gl); fase = {tipo: "maos", dono: gl, ate: t + 0.85}; gl.acao = {tipo: "segura", t, ate: t + 0.85}; if (posse !== l) { posse = l; desde = t; } return; }
        // espalma para o lado, e um companheiro fica com o rebote
        const lado = v.pz >= MEIO ? 1 : -1; if (podeParar() && sorte() < 0.9) { fase = {tipo: "voo", v: {tipo: "rebote", de: gl, para: null, x: bola.x, y: bola.y, z: bola.z, px: (l === "h" ? 0 : W) - frente(l) * 2.2, py: RB, pz: MEIO + lado * (M.gol / 2 + entre(2.4, 6)), t, dur: entre(0.45, 0.6) + Math.abs(v.px - (l === "h" ? 0 : W)) * 0.06, alto: 0.8, sai: {tipo: "esc", l: outro(l)}}}; return; }
        const px = v.px + frente(l) * entre(6, 11), pz = MEIO + lado * entre(9, 15), [r] = pertoDe(l, px, pz);
        if (r) { fase = {tipo: "voo", v: {tipo: "rebote", de: gl, para: r, x: bola.x, y: bola.y, z: bola.z, px, py: RB, pz, t, dur: Math.max(0.75, demora(r, px, pz)), alto: 1.2}}; r.ax = px; r.az = pz; partiu(fase.v); return; }
      }
      // para fora: ela segue até as placas, e o goleiro repõe com outra
      meta = l; fase = {tipo: "fora", ate: t + 0.75, l}; return;
    }
    // ela saiu do campo no meio do jogo
    if (v.sai) { const D = dist(v.x, v.z, v.px, v.pz) || 1, vel = velNoFim(v), vx = (v.px - v.x) / D * vel, vz = (v.pz - v.z) / D * vel, {tipo, l} = v.sai; if (tipo === "esc") paraBola("esc", l, ...canto(l, v.pz), vx, vz); else paraBola("lat", l, v.px, v.pz, vx, vz); return; }
    // na deixa, a bola que saiu do campo: o jogo para
    if (leva && !v.para) return morre((v.px - v.x) / v.dur, (v.pz - v.z) / v.dur);
    const g = v.para; if (!g || !gente.has(g.id)) return Math.hypot(bvx, bvz) > 1 ? sobrou(bvx, bvz) : busca();
    if (v.py < 2 * RB && !alcanca(g, bola.x, bola.z)) return escapa(g, v);
    if (v.tipo === "cruza" && g.s === "G" && !v.seg) { contas.cortes++; bola.y = v.py; posse = g.l; desde = t; ataque = 0; ultimo = null; fase = {tipo: "maos", dono: g, ate: t + 1.5}; return; }
    if (v.tipo === "cruza" && g.l === posse && chute[g.l] !== null && !leva) { bola.y = v.py; finaliza(g); return; }
    if (v.de && v.tipo !== "bote" && v.tipo !== "rebote") { if (g.l === v.de.l) contas.certos++; else contas.cortes++; }
    // de primeira: o toque já é o passe seguinte
    if (v.seg && (v.seg.para ? gente.has(v.seg.para.id) : leva || v.seg.sai)) { if (g.l !== posse) { posse = g.l; desde = t; ataque = 0; } fase = {tipo: "voo", v: v.seg}; ultimo = g; partiu(v.seg); rola(0); return; }
    if (v.perda === "aerea" && v.py > 1.5 * E && ganhaNoAlto(g)) return;
    domina(g);
  };

  /** o goleiro que está num lance, no mundo: onde está, para onde olha e o que faz; null: na espera */
  const defesa = (g: Atleta): (NoLance & {volta: number; dir: number}) | null => {
    const a = g.acao; if (a?.tipo !== "defesa") return null;
    const s = t - a.t, l = goleiroEm(a.plano, s, ESPERA, praOGol(g.l, [bola.x, bola.y, bola.z]), E); if (!l) return null;
    const aqui = praOGol(g.l, [g.x, 0, g.z]), [x, , z] = doGol(g.l, [l.x === l.x ? l.x : aqui[0], 0, l.z === l.z ? l.z : aqui[2]]), reto = Math.atan2(frente(g.l), 0), m = l.maos;
    return {...l, x, z, volta: suave((s - 1.15) / 0.75), dir: g.dir + giro(reto - g.dir) * l.frente, maos: m && {E: [doGol(g.l, m.E[0]), m.E[1]], D: [doGol(g.l, m.D[0]), m.D[1]], bola: m.bola}};
  };
  /** o goleiro que saltou passa a estar onde o corpo dele caiu */
  const firma = (g: Atleta) => { const d = defesa(g); if (d) { g.x = d.x; g.z = d.z; g.dir = d.dir; g.vx = g.vz = g.px = g.pz = g.gira = 0; g.passos.nova = true; } };
  // ---------- para onde cada um vai ----------
  /** r está adiante da linha: a bola não vai para ele agora */
  const impedido = (r: Atleta, imp = linha(r.l)) => avanco(r.l, r.x + Math.max(0, r.vx * frente(r.l)) * frente(r.l) * 0.25) > imp + 0.1;  // (na hora em que a bola sai, e não quando ele a pede)
  // ---------- antes de um lance, a jogada nasce do jogo (livre.ts) ----------
  /** quem começa, e por onde: quem dá o passe do gol ou, se ele saiu sem passe, quem já leva a bola no ataque. Quem marca se oferece na frente */
  const mira = (d: Leva, g: Atleta | null) => {
    const {escritor: w} = d.livre!, l = w.l, X = (u: number) => l === "h" ? u : W - u, imp = linha(l), ub = avanco(l, bola.x), a = gente.get(w.autor), b = w.passe != null ? gente.get(w.passe) : null;
    const serve = lim(ub + 12, 58, 76), lado = (z: number) => MEIO + (z < MEIO ? -25 : 25), vai = (o: Atleta) => o !== a || w.comeca(o.id), q = w.sozinho && a && !noSolo(a) ? a : b ?? (g && g.l === l && g.s !== "G" && avanco(l, g.x) > 54 && vai(g) ? g : time(l).filter(o => o.s !== "G" && o !== g && !noSolo(o) && vai(o)).sort((p, r) => Math.abs(avanco(l, p.x) - serve) + 0.5 * dist(p.x, p.z, bola.x, bola.z) - Math.abs(avanco(l, r.x) - serve) - 0.5 * dist(r.x, r.z, bola.x, bola.z))[0]) ?? null;
    d.quem = q; d.onde.clear(); if (q) { 
      // (com a bola já na área, ele não a leva até a linha de fundo: volta com ela. Sem ela, fica ao alcance de um passe)
      const leva = q === g, frente = !leva ? 3 : ub < 74 ? 5 : ub < 82 ? 2 : -6, z = w.aberta ? mix(q.z, lado(q.z), 0.6) : mix(q.z, MEIO, leva && ub > 82 ? 0.35 : 0.08);
      d.x = X(Math.min(Math.max(avanco(l, q.x) + frente, 58), leva ? 88 : Math.max(ub + 19, 48), imp - 0.6, 88)); d.z = lim(leva ? z : lim(z, bola.z - 23, bola.z + 23), 4, H - 4); }
    if (a && a !== q) {
      // na frente da bola, sem passar da linha; com ela na ponta, na área
      const aberta = Math.abs(bola.z - MEIO) > 15 && ub > 66, u = avanco(l, a.x), quer = Math.min(aberta ? lim(ub + 4, 84, 89) : ub > 80 ? 83 : lim(ub + 11, 74, 82), imp - 0.5), z = aberta ? MEIO + lim(a.z - MEIO, -6, 6) : MEIO + lim(a.z - MEIO, -11, 11);
      if (u < quer - 2 || u > Math.min(imp - 0.3, quer + 5) || Math.abs(z - a.z) > 2) d.onde.set(a.id, [X(quer), z]);
    }
  };
  /** o próximo toque de alguém que pode começar o lance: no pé dele, ou num passe que já vai para ele */
  const proximo = (L: Livre): (Toque & {x: number; z: number}) | null => {
    const f = fase, {escritor: w} = L; if (!f || caso || apito) return null;
    if (f.tipo === "pe") return f.dono.l === w.l && f.dono.s !== "G" && w.comeca(f.dono.id) ? {id: f.dono.id, em: f.r.ate > t ? f.r.ate : t, x: f.r.px, z: f.r.pz} : null;
    if (f.tipo !== "voo" && f.tipo !== "arma") return null; const {v} = f, g = v.para; return g && g.l === w.l && g.s !== "G" && w.comeca(g.id) && !v.seg && v.tipo !== "chute" && v.py < 2 * RB ? {id: g.id, em: v.t + v.dur, x: v.px, z: v.pz} : null;
  };
  /** todos onde estarão no toque k, e com que velocidade */
  const vivoEm = (k: Toque & {x: number; z: number}): Vivo => {
    const s = Math.max(0, k.em - t); return {bola: [k.x, k.z], dono: k.id, toques, roubou: k.em - roubou < 1.8 ? daBola?.id ?? null : null, gente: [...gente.values()].filter(g => g.marca !== "vm" && !noSolo(g)).map(g => { const [x, z] = s > 0.01 ? depois(g, s) : [g.x, g.z], [X, Z] = depois(g, s + 0.1); return {id: g.id, l: g.l, s: g.s, x, z, vx: s > 0.01 ? (X - x) * 10 : g.vx, vz: s > 0.01 ? (Z - z) * 10 : g.vz}; })};
  };
  /** a jogada que se achou para este toque já pode começar? */
  const cabe = (d: Leva, agora: Atleta | null = null): Lance | null => {
    const L = d.livre!, f = fase, g = f?.tipo === "pe" && f.r.t === t ? f.dono : agora; if (!g || !L.achou?.pronta || !L.toque || L.toque.id !== g.id || Math.abs(L.toque.em - t) > 0.07 || bola.y > 2 * RB) return null;
    // (quanto mais perto do gol, menos ele escolhe: é hora de acabar a jogada)
    const {e, p} = L.achou, u = t - d.t + Math.max(0, avanco(g.l, bola.x) - 76) * 0.5, [c, m] = p.custo(posto, [bola.x, bola.y, bola.z], aparece); return e.nota <= aceita(u) && c <= 1.2 + Math.max(0, u - 5) * 0.3 && m <= 3 + Math.max(0, u - 5) * 0.4 ? p : null;
  };
  /** g, que pode começar o lance, está com a bola: leva-a para a frente enquanto a jogada não aparece. Apertado, ou se ela demora, toca, e o time
   *  recomeça por outro lado */
  const levaLivre = (d: Leva, g: Atleta) => {
    const L = d.livre!; if (L.com !== g.id) { L.com = g.id; L.toques = 0; } L.toques++; if (cabe(d, g)) return conduz(g, t); const aperto = pertoDe(outro(g.l), bola.x, bola.z)[1];
    // (com o lance já demorando, a bola não volta mais: ou vai para a frente, ou ele segue com ela)
    if (L.toques > (aperto < 2 ? 1 : aperto < 3.5 ? 2 : 4)) { const u = t - d.t, v = maisUm(d, g, 9, 3, u < 4 || avanco(g.l, bola.x) > 84 ? 99 : u < 7 ? 6 : 2); if (v) { contas.passes++; if (L.escritor.passe == null) d.quem = v.para; return manda(g, v); } } return conduz(g, t);
  };
  /** por onde o time l se posiciona: onde a bola vai cair, e não onde ela está. Antes de um lance, quem ataca já sobe com a jogada; quem
   *  defende recua um pouco antes, e de vez quando ela sai do pé */
  const aonde = (l: Lado): [x: number, z: number] => {
    let x = bola.x, z = bola.z; if (fase?.tipo === "voo" || fase?.tipo === "arma") { let v = fase.v; while (v.seg?.para) v = v.seg; const k = fase.tipo === "voo" ? 1 : 0.6; if (v.para) { x = mix(x, v.px, k); z = mix(z, v.pz, k); } }
    if (leva && !pen && !caso && fase?.tipo !== "lance") { const k = (l === leva.i.l && l === posse ? 0.85 : 0.5) * (!peca ? 1 : lim(1.2 - Math.max(leva.ate - t, dist(bola.x, bola.z, leva.x, leva.z) / 15) / (l === leva.i.l ? 4 : 2.6), l === leva.i.l ? 0.3 : 0, 1)); x = mix(x, leva.x, k); z = mix(z, leva.z, k); } return [x, z];
  };
  /** ninguém da defesa entre quem leva a bola e o gol */
  const sozinho = (g: Atleta) => { const l = outro(g.l), u = avanco(l, g.x); return !time(l).some(o => o.s !== "G" && !noSolo(o) && avanco(l, o.x) < u + 0.5 && Math.abs(o.z - mix(g.z, MEIO, 0.5)) < 3.5); };
  const alvos = () => {
    // a saída de bola: cada um no seu campo, parado, até ela ser tocada
    if (apito && fase?.tipo !== "saida" && fase?.tipo !== "arma") apito = false; if (apito) { for (const g of gente.values()) if (g.marca === "vm") deixaOCampo(g); else { g.ax = g.x; g.az = g.z; g.rapido = 1; } return; }
    if (meta && fase?.tipo !== "fora" && fase?.tipo !== "saida" && fase?.tipo !== "arma") meta = null;
    const dono = fase && "dono" in fase ? fase.dono : fase?.tipo === "voo" ? fase.v.para : null, bx = bola.x, bz = bola.z;
    for (const l of ["h", "a"] as const) {
      const S = estilo[l], sai = noContra(l), meu = l === posse, tm = time(l), [rx, rz] = aonde(l), ub = avanco(l, rx), f = frente(l), imp = linha(l), X = (u: number) => l === "h" ? u : W - u, vai = meu && chute[l] !== null && ub > 40;
      // (altura: onde fica a última linha)
      const defesa = tm.filter(g => g.s === "D"), linhaD = defesa.length ? defesa.reduce((s, g) => s + avanco(l, (meu ? g.com : g.sem)[0]), 0) / defesa.length : 20, altura = meu ? Math.max(linhaD + (ub - 50) * SOBE.D, Math.min(ub - S.sobe, 60)) : naLinha(S, ub, linhaD + (ub - 50) * SOBE.D);
      // esticado demais (depois de um lançamento, por exemplo), quem ficou para trás sobe correndo, e quem ficou lá na frente volta
      let fundo = 99, ponta = 0; for (const g of tm) if (g.s !== "G" && g.marca !== "vm") { const u = avanco(l, g.x); fundo = Math.min(fundo, u); ponta = Math.max(ponta, u); } const pressa = Math.max(esticado(ponta - fundo), leva ? 0.7 : 0);
      for (const g of tm) {
        if (g.s === "G") {
          // o goleiro fica entre a bola e o meio do gol: quanto mais longe ela está, mais à frente. Cara a cara com quem a leva, sai para fechar o ângulo
          // (com ela no ar, já vai para onde ela cai)
          const gx = mix(bx, rx, 0.5), gz = mix(bz, rz, 0.5), m = Math.max(1, dist(gx, gz, X(0), MEIO)), c = Math.max(0, avanco(l, gx)) / m, cara = dono && dono.l !== l && dono.s !== "G" && m < 31 && sozinho(dono), du = (cara ? Math.min(fechaOAngulo(m * MT), m * MT - 2.6) : adiantado(m * MT) * (0.4 + 0.6 * c)) / MT;
          g.ax = X(Math.max(1.1, c * du)); g.az = MEIO + (gz - MEIO) / m * du * (cara ? 1 : 0.8); g.rapido = lim(dist(g.x, g.z, g.ax, g.az) * 1.8, cara ? 6 : 3, cara ? 7.2 : 5.5);
          // (a bola cai na área, e ele chega nela antes de quem a espera: vai nela, em vez de recuar)
          if (!meu && !leva && !caso && fase?.tipo === "voo" && fase.v.para && fase.v.para.l !== l && fase.v.tipo !== "chute") { const {px, pz, para: r} = fase.v; if (naAreaDe(l, px, pz, 2) && demora(g, px, pz) < demora(r, px, pz) - 0.15) { g.ax = px; g.az = pz; g.rapido = PIQUE; } } continue;
        }
        // sem a bola, o time fecha a largura e desliza inteiro para o lado dela
        const [px, pz] = meu ? g.com : g.sem; let u = avanco(l, px) + (ub - 50) * SOBE[g.s], z = meu ? pz + (rz - MEIO) * ABRE[g.s] : MEIO + (pz - MEIO) * ESTREITA + (rz - MEIO) * FECHA[g.s] * 1.35;
        if (g.s === "D") { u = mix(u, altura, meu ? 0.35 : 0.8); if (!meu) u = Math.min(u, Math.max(ub - 3, 9)); else u = Math.max(u, Math.min(ub - S.sobe, 60)); }
        else if (!meu) { u = junta(g.s, u + altura - linhaD - (ub - 50) * SOBE.D, altura); if (g.s === "M") u = Math.min(u, ub + 3); }
        else u = juntaCom(g.s, u, altura);
        // ninguém fica plantado: cada um se mexe um pouco em volta do seu lugar
        u += Math.sin(t * 0.8 + g.id * 1.7) * 1.6; z += Math.cos(t * 0.65 + g.id * 2.3) * 1.8;
        // quem está longe do seu lugar corre mais para voltar a ele
        g.rapido = Math.min(leva && !meu && !caso ? TIRO : PIQUE + 0.8 * pressa, ANDANDO + NO_RITMO * dist(g.x, g.z, X(u), z));
        if (meu) {
          u = Math.min(u, imp - 0.5); if (vai && g.s === "M" && ub > 66) u = Math.max(u, 74);
          if (vai && g.s === "A" && ub > 50) { const at = tm.filter(o => o.s === "A"), i = at.indexOf(g); u = juntaCom("A", lim(ub + 8, 80, 91), altura + 3); z = MEIO + (at.length > 1 ? (i - (at.length - 1) / 2) * 7 : 0) + (bz > MEIO ? -2 : 2); u = Math.min(u, imp + 0.4); g.rapido = PIQUE; }
        }
        g.ax = X(lim(u, 7, 94)); g.az = lim(z, 2.5, H - 2.5);
        if (g.arranca > t && meu) { g.ax = X(lim(Math.max(avanco(l, g.x) + 7, imp + 3), 8, 94)); g.rapido = PIQUE; }
      }
      const linhaDeCampo = tm.filter(g => g.s !== "G" && g !== dono);
      if (fase?.tipo === "lance") continue;
      if (meu && dono) {
        // os dois mais perto se oferecem, um de cada lado, a uma distância de passe; o terceiro, atrás da bola
        const ordem = linhaDeCampo.filter(g => g.arranca < t).sort((a, b) => dist(a.x, a.z, bx, bz) - dist(b.x, b.z, bx, bz)), perto = ordem.slice(0, 2).sort((a, b) => a.z - b.z), volta = ordem[2];
        if (volta && !sai && dist(volta.x, volta.z, bx, bz) < 24) { volta.ax = mix(volta.ax, lim(bx - f * 8, 5, W - 5), 0.55); volta.az = mix(volta.az, lim(bz + (volta.z > bz ? 4 : -4), 3, H - 3), 0.45); volta.rapido = Math.max(volta.rapido, 4.2); }
        perto.forEach((g, i) => { const s = perto.length === 1 ? (bz > MEIO ? -1 : 1) : i ? 1 : -1, x = lim(bx + f * (g.s === "D" ? -5 : 7) * S.apoio, 4, W - 4), z = lim(bz + s * 10 * S.apoio, 3, H - 3); g.ax = mix(g.ax, x, 0.6); g.az = mix(g.az, z, 0.6); g.rapido = Math.max(g.rapido, 4.6); });
        // e, de vez em quando, um atacante (ou um meia) arranca para as costas da defesa
        if (ub > 36 && !linhaDeCampo.some(g => g.arranca > t) && sorte() < (vai ? 0.05 : sai ? 0.045 : S.arranca)) { const c = linhaDeCampo.filter(g => (g.s === "A" || (vai && g.s === "M")) && avanco(l, g.x) > ub - 4 && !g.acao); if (c.length) c[Math.floor(sorte() * c.length)].arranca = t + entre(0.9, 1.5); }
        // a jogada que o time tenta: quem corre, e quem vem ao encontro da bola
        if (ideia && !leva && ideia.com.l === l) {
          const {corre, vem} = ideia, q = corre?.quem; if (corre && q && q !== dono && gente.has(q.id) && !q.acao) { q.ax = ideia.tipo === "costas" ? corre.x : X(Math.min(avanco(l, corre.x), imp - 0.4)); q.az = lim(corre.z, 2.5, H - 2.5); q.rapido = PIQUE; if (ideia.tipo === "costas" && ideia.com === dono && q.arranca < t) q.arranca = ideia.ate; }
          if (vem && vem !== dono && vem !== q && gente.has(vem.id) && dist(vem.x, vem.z, bx, bz) > 9) { vem.ax = mix(vem.x, bx, 0.4); vem.az = mix(vem.z, bz, 0.4); vem.rapido = 4.6; }
        }
      }
      // ninguém à frente de quem tem a bola, ou de quem vai recebê-la? O mais perto de lá corre para dar a opção, sem passar da linha do impedimento
      const com = !meu ? null : dono ?? (fase?.tipo === "voo" && fase.v.para?.l === l ? fase.v.para : null);
      if (com && com.s !== "G" && ub < 86 && (!leva || ub > 50)) {
        const livre = (g: Atleta) => g !== com && !daDeixa(g), serve = (g: Atleta) => g !== com && avanco(l, g.x) > ub + 3 && dist(g.x, g.z, rx, rz) < 22;
        if (!linhaDeCampo.some(serve)) {
          const u = Math.min(ub + 10, imp - 0.4), da = (g: Atleta) => dist(g.x, g.z, X(u), rz + lim(g.z - rz, -10, 10)) + (g.s === "D" ? 14 : 0), q = linhaDeCampo.filter(g => livre(g) && !g.acao && !noSolo(g)).sort((a, b) => da(a) - da(b))[0];
          if (q && u > ub + 2) { const s = q.z > rz ? 1 : -1; q.ax = X(u); q.az = lim(rz + s * lim(Math.abs(q.z - rz), 5, 10), 3, H - 3); q.rapido = PIQUE; }
        }
      }
      if (!meu) {
        // o mais perto aperta (sem trocar a toda hora), o segundo cobre e os outros marcam quem está na sua zona
        const alvoX = dono ? dono.x : bx, alvoZ = dono ? dono.z : bz, ordem = [...linhaDeCampo].sort((a, b) => dist(a.x, a.z, bx, bz) - (a === marcador ? 3 : 0) - dist(b.x, b.z, bx, bz) + (b === marcador ? 3 : 0)), gx = X(0), n = dist(alvoX, alvoZ, gx, MEIO) || 1, ux = (gx - alvoX) / n, uz = (MEIO - alvoZ) / n;
        // longe do próprio gol, quem não pressiona só acompanha de longe, até a hora de tomá-la
        const cerca = ub > S.aperta && !perdeu(posse), [p1, p2, ...mais] = ordem; if (p1) { const k = cerca ? 5.2 : 1.4; marcador = p1; p1.ax = alvoX + ux * k; p1.az = alvoZ + uz * k; p1.rapido = cerca ? 4.4 : perdeu(posse) ? PIQUE : 6; }
        if (p2) { const k = cerca ? 7 : 3.6; p2.ax = mix(p2.ax, alvoX + ux * k, 0.7); p2.az = mix(p2.az, alvoZ + uz * k, 0.8); p2.rapido = 6.2; }
        // o terceiro fecha por dentro; na pressão, o quarto fecha a volta
        const fecham = cerca ? [] : mais.slice(0, S.fecham - 2).filter(g => dist(g.x, g.z, alvoX, alvoZ) < 17), dentro = Math.sign(MEIO - alvoZ) || 1;
        fecham.forEach((g, i) => { const x = i ? alvoX - ux * 4.5 : alvoX + ux * 2.6, z = alvoZ + dentro * (i ? 4 : 5); g.ax = mix(g.ax, x, 0.7); g.az = mix(g.az, z, 0.8); g.rapido = 6.3; });
        const livres = time(posse).filter(a => a !== dono && a.s !== "G");
        for (const g of mais) if (g.s !== "A" && !fecham.includes(g)) {
          let a: Atleta | null = null, da = 11; for (const o of livres) { const d = dist(o.x, o.z, g.ax, g.az); if (d < da) { da = d; a = o; } }
          if (a) { livres.splice(livres.indexOf(a), 1); const m = dist(a.x, a.z, gx, MEIO) || 1; g.ax = mix(g.ax, a.x + (gx - a.x) / m * 2, 0.6); g.az = mix(g.az, a.z + (MEIO - a.z) / m * 2, 0.65); if (a.arranca > t) g.rapido = 6.2; }
          // (quem marca não deixa um buraco na frente da defesa)
          if (g.s === "M") g.ax = X(Math.min(avanco(l, g.ax), altura + FRENTE_DA_ZAGA));
        }
      }
    }
    if (leva) lugares(leva, dono);
    if (!fase) return;
    if (caso?.parou != null) emVolta(caso);
    else if (fase.tipo === "lance") emVoltaDoLance(peca!);
    else if (fase.tipo === "morta" && parada) ajeita(parada);
    else if (fase.tipo === "morta" && leva && peca && pen) noPenalti(pen, leva, peca);
    else if (fase.tipo === "morta" && leva && peca) arruma(leva, peca);
    else if (fase.tipo === "morta") { for (const g of gente.values()) { g.ax = g.x + g.vx * 0.25; g.az = g.z + g.vz * 0.25; g.rapido = 2.2; } const c = leva?.sai?.cobra != null ? gente.get(leva.sai.cobra) : null; if (c) { c.ax = leva!.i.bola[0]; c.az = leva!.i.bola[1]; c.rapido = TROTE; } }
    else if (fase.tipo === "pe") {
      // conduz para a frente, para longe de quem aperta; perto do gol, na direção dele
      const g = fase.dono, l = g.l, f = frente(l), [o, d] = pertoDe(outro(l), g.x, g.z), u = avanco(l, g.x), vemTomar = !!leva && !caso && l !== leva.i.l && leva.pronta == null, foge = o && d < 5 && !vemTomar ? Math.sign(g.z - o.z || 1) * (5 - d) : 0, dz = u > 74 ? (MEIO - g.z) * 0.25 : 0, linha = chute[l] !== null && u > 56 && Math.abs(g.z - MEIO) >= 13;
      g.ax = lim(g.x + f * (u > 90 ? 1 : 6), 4, W - 4); g.az = lim(g.z + foge + dz, 3, H - 3); g.rapido = g.s === "G" ? 2 : linha ? 6 : (chute[l] !== null || noContra(l)) && d > 2.5 ? 5.8 : CONDUZ;
      if (leva?.livre && leva.i.l === l) { if (leva.quem === g) { g.rapido = d > 2.5 ? 5.8 : CONDUZ; if (leva.livre.escritor.aberta && u < 88) g.az = lim(g.z + foge + lim((leva.z - g.z) * 0.5, -3, 3), 3, H - 3);
        // (quase na linha de fundo, e nada ainda: ele volta com ela para dentro, em vez de ficar preso ali)
        if (u > 84 && avanco(l, leva.x) < u) { const n = dist(leva.x, leva.z, g.x, g.z) || 1, k = Math.min(1, 5 / n); g.ax = g.x + (leva.x - g.x) * k; g.az = lim(g.z + (leva.z - g.z) * k + foge * 0.5, 3, H - 3); } } }
      else if (leva && leva.quem === g && leva.pronta == null) { g.ax = leva.x + f * 1.5; g.az = leva.z; g.rapido = caso ? 5 : 7.2; }
      // antes de um lance, ele já vai para onde a jogada vai; ou segura a bola ali, se alguém ainda não chegou
      else if (leva && peca && leva.quem === g) { const [rx, rz] = peca.rumo, v = Math.hypot(rx, rz) || 1, k = espera ? 1.6 : 6, [x, z] = espera ? [leva.x, leva.z] : [g.x, g.z]; g.ax = lim(x + rx / v * k, 3, W - 3); g.az = lim(z + rz / v * k, 3, H - 3); g.rapido = espera ? 2.2 : lim(v, 2.4, 6.4); }
    } else if (fase.tipo === "drible") {
      // o marcador espera agachado, vai para o lado errado e só então vira
      // (o que não cai na finta fica na frente da bola)
      const {quem: o, dono: g, s, ux, uz, dx, dz} = fase; g.rapido = PIQUE; if (fase.perde) { o.ax = fase.r.px + ux * 1.2; o.az = fase.r.pz + uz * 1.2; o.rapido = 3.4; } else if (o.drible) { const e = Math.sign(dx * uz - dz * ux); if (t < s - 0.12) { o.ax = fase.r.px + ux * 1.35; o.az = fase.r.pz + uz * 1.35; o.rapido = 2.6; } else { o.ax = o.x - uz * e * 1.1 - ux * 0.3; o.az = o.z + ux * e * 1.1 - uz * 0.3; o.rapido = 1.7; } }
    } else if (fase.tipo === "arma" || fase.tipo === "bote") {
      const g = fase.dono; g.ax = g.x + g.vx * 0.4; g.az = g.z + g.vz * 0.4; g.rapido = CONDUZ;
      // quem vai receber segura a corrida na linha da defesa até a bola sair do pé
      const r = fase.tipo === "arma" ? fase.v.para : null; if (r && r.l === g.l && r !== g) { const l = r.l, imp = linha(l) - 0.3; if (avanco(l, r.x) > imp - 2.5 && avanco(l, r.ax) > imp) r.ax = l === "h" ? imp : W - imp; }
    }
    else if (fase.tipo === "voo" && fase.v.para) { fase.v.para.ax = fase.v.px; fase.v.para.az = fase.v.pz; fase.v.para.rapido = PIQUE; }
    // a bola era para ele, e um adversário se antecipou: ele também vai nela
    if (fase.tipo === "voo" || fase.tipo === "arma") { const {pra, px, pz} = fase.v; if (pra && gente.has(pra.id) && !pra.hora) { const n = dist(pra.x, pra.z, px, pz) || 1, k = Math.min(1, n) * 0.9; pra.ax = px + (pra.x - px) / n * k; pra.az = pz + (pra.z - pz) / n * k; pra.arranca = 0; pra.rapido = PIQUE; } }
    else if (fase.tipo === "saida") { const g = fase.dono, f = frente(g.l); if (g.s === "G" || !fase.atras) { g.ax = bola.x - f * 1.1 * E; g.az = bola.z; g.rapido = TROTE; } else { g.ax = g.x; g.az = g.z; } }
    // o tiro de meta: os adversários saem da área, e só voltam depois da batida
    if (meta) for (const g of time(outro(meta))) { const dentro = naAreaDe(meta, g.x, g.z, 0.9); [g.ax, g.az] = dentro ? foraDaArea(meta, g.x, g.z, 2) : foraDaArea(meta, g.ax, g.az, 1.2); if (dentro) g.rapido = PIQUE; }
    for (const g of gente.values()) if (g.marca === "vm") deixaOCampo(g); else if (g.acao?.tipo === "defesa" || (g.acao?.tipo === "segura" && !daMarca(g))) { g.ax = g.x; g.az = g.z; }
  };
  /** quem foi expulso vai embora pela lateral mais perto (de preferência, a dos bancos), num trote que não demora; lá fora, segue por
   *  ela. Com o cartão ainda no alto, ele espera */
  const deixaOCampo = (g: Atleta) => {
    const c = caso?.o === g && caso.parou != null ? caso : null; if (c && (g.queda || t - c.parou! < c.cartao + 0.7)) { g.ax = g.x + g.vx * 0.2; g.az = g.z + g.vz * 0.2; g.rapido = 1.6; return; }
    const baixo = g.z > MEIO + (trocou ? -3 : 3), e = g.embora ??= {baixo, x: g.x + lim((W / 2 - g.x) * 0.25, -5, 5), v: lim((baixo ? H - g.z : g.z) / 3.7, 3.6, 6.2)}, fora = e.baixo ? g.z - H : -g.z;
    if (fora < 1) { g.ax = e.x; g.az = e.baixo ? H + 5 : -5; g.rapido = e.v; } else { g.ax = W / 2 + 3; g.az = e.baixo ? H + 2.2 : -2.2; g.rapido = 3; }
    if (c && c.livre == null && fora > 0.5) c.livre = t;
  };
  /** ninguém ocupa o lugar de outro: quem vai de encontro a alguém sai do caminho antes de chegar, ou freia, e os dois se afastam. Quem tem hora marcada com a bola mal sai do
   *  caminho: é o outro que desvia */
  const afasta = (l: Atleta[], dt: number) => {
    const p = fase?.tipo === "lance" ? peca : null, firme = (g: Atleta) => (p && p.ator(g.id) >= 0) || g.acao?.tipo === "defesa" || noSolo(g) ? 0 : g.hora || g.prox ? 0.12 : 1;
    for (const g of l) g.lx = g.lz = 0;
    for (let i = 1; i < l.length; i++) for (let j = 0; j < i; j++) {
      const a = l[i], b = l[j], qx = a.x - b.x, qz = a.z - b.z; if (Math.abs(qx) > VE || Math.abs(qz) > VE) continue;
      const q = Math.hypot(qx, qz), P = noSolo(a) || noSolo(b) ? 1.5 : PERTO, ka = firme(a), kb = firme(b), k = ka + kb; if (q < 0.001 || !k) continue;
      // daqui a pouco eles vão se encontrar? Cada um abre para o seu lado
      const wx = a.vx - b.vx, wz = a.vz - b.vz, w2 = wx * wx + wz * wz, em = w2 > 1 ? -(qx * wx + qz * wz) / w2 : -1;
      if (em > 0.05 && em < 0.9) { let mx = qx + wx * em, mz = qz + wz * em, m = Math.hypot(mx, mz); if (m < P + 0.3) { const falta = P + 0.3 - m; if (m < 0.05) { const w = Math.sqrt(w2); mx = -wz / w; mz = wx / w; m = 1; } const f = Math.min(DESVIA * E, 2 * falta / (em * em)) * (1 - em / 0.9) / k / m; a.lx += mx * f * ka; a.lz += mz * f * ka; b.lx -= mx * f * kb; b.lz -= mz * f * kb; } }
      if (q >= P + ENCOSTA) continue;
      const ux = qx / q, uz = qz / q, vem = -(wx * ux + wz * uz); if (vem > 0) { const f = vem * (1 - Math.exp(-dt * 14 * lim((P + ENCOSTA - q) / ENCOSTA * 1.15) ** 2)) / k; a.vx += ux * f * ka; a.vz += uz * f * ka; b.vx -= ux * f * kb; b.vz -= uz * f * kb; }
      if (q < P) { const f = Math.min((P - q) * (1 - Math.exp(-dt * 9)), 2.6 * E * dt) / k; a.x += ux * f * ka; a.z += uz * f * ka; b.x -= ux * f * kb; b.z -= uz * f * kb; }
    }
  };
  /** com a bola do pênalti nas mãos, o batedor fica de frente para o gol */
  const daMarca = (g: Atleta) => !!leva && pen?.bate === g && pen.maos != null && (pen.pos == null || t < pen.pos + 0.3);
  const corre = (dt: number) => {
    const l = [...gente.values()], p = fase?.tipo === "lance" ? peca : null; p?.anda(dt); afasta(l, dt);
    // quem a câmera não mostra pode correr mais do que uma pessoa, menos perto de onde a bola vai cair: ela chega lá antes dele parar
    const [cx, cz] = fase?.tipo === "voo" ? [fase.v.px, fase.v.pz] : [bola.x, bola.z], escondido = (g: Atleta) => longe(g.x, g.z) * lim((dist(g.x, g.z, cx, cz) - 12) / 14);
    for (const g of l) {
      const i = p ? p.ator(g.id) : -1; if (i >= 0) { const q = p!.lugar(i); g.gira = giro(q.dir - g.dir) / dt; const ax = (q.vx - g.vx) / dt, az = (q.vz - g.vz) / dt, k = Math.min(1, ARRANCA * E / (Math.hypot(ax, az) || 1)); g.px = ax * k; g.pz = az * k; Object.assign(g, q); g.ax = q.x; g.az = q.z; continue; }
      if (g.queda && t >= g.queda.ate) g.queda = null; if (g.drible && t > (g.drible.fim != null ? g.drible.fim + 0.3 : g.drible.s + DUELO.some)) g.drible = null;
      if (noSolo(g)) {
        const v = Math.hypot(g.vx, g.vz), k = Math.max(0, 1 - (g.queda!.tipo === "carrinho" ? 5 : 6.5) * E * dt / (v || 1)); g.vx *= k; g.vz *= k; g.px = g.pz = 0; g.x = lim(g.x + g.vx * dt, 0.4, W - 0.4); g.z = lim(g.z + g.vz * dt, 0.5, H - 0.5);
        g.gira *= Math.exp(-dt * (g.queda!.tipo === "carrinho" ? 14 : VIRA)); g.dir += g.gira * dt; if (g.acao && t - g.acao.t > 0.5) g.acao = null; g.hora = g.prox = null; andar(g.passos, g, g.e, dt, t, SOLTO); continue;
      }
      // a velocidade que ele quer: até o lugar dele, freando a tempo; ou a que o leva ao encontro marcado na hora certa
      let tx = 0, tz = 0, perto = 1; const voa = g.acao?.tipo === "defesa", q = daDeixa(g) ? apressa(escondido(g)) : leva && g.s !== "G" ? 1 + 0.35 * escondido(g) : 1; if (q > 1 || Math.hypot(g.vx, g.vz) > TIRO * 1.02) perto = Math.max(q * 1.5, 4);
      if (g.hora && t >= g.hora.t) g.hora = null;
      if (g.hora) { const r = Math.max(0.05, g.hora.t - t), hx = g.hora.x - g.x, hz = g.hora.z - g.z, d = Math.hypot(hx, hz), vm = Math.min(leva ? TIRO * q : PIQUE * 1.05, Math.max(d / r, q > 1 ? d * 2 : Math.min(TROTE * 0.6, d * 1.4))); if (d > 0.02) { tx = hx / d * vm; tz = hz / d * vm; } if (r < 0.25) perto = Math.max(perto, 1.7); }
      else { const dx = g.ax - g.x, dz = g.az - g.z, d = Math.hypot(dx, dz), vm = Math.min(g.rapido * q, d * 2.2 * q, Math.sqrt(1.3 * FREIA * E * d)); if (d > 0.05) { tx = dx / d * vm; tz = dz / d * vm; } }
      const ex = tx - g.vx, ez = tz - g.vz, e = Math.hypot(ex, ez), A = (ex * g.vx + ez * g.vz < 0 ? FREIA : ARRANCA) * E * perto, solto = voa || (perto > 3 && (escondido(g) > 0.2 || Math.hypot(g.vx, g.vz) > TIRO * 1.02)), J = TRANCO * E * Math.min(perto, 1.7) * (daDeixa(g) ? 2 : 1), ac = Math.min(1 / dt, A / (e || 1), g.hora ? 24 : 9, solto ? 1e9 : Math.sqrt(1.5 * J / (e || 1)));
      // a força que ele faz no chão cresce e some aos poucos (e alivia antes de ele chegar à velocidade que quer): ninguém arranca, freia ou vira
      // de um quadro para o outro
      const fx = ex * ac + g.lx - g.px, fz = ez * ac + g.lz - g.pz, f = Math.hypot(fx, fz), k = solto ? 1 : Math.min(1, J * dt / (f || 1)); g.px += fx * k; g.pz += fz * k;
      g.vx += g.px * dt; g.vz += g.pz * dt; g.x += g.vx * dt; g.z += g.vz * dt;
      // (quem cobra o lateral vai buscá-la do lado de fora, e volta)
      if (g.marca !== "vm") { const f = parada?.tipo === "lat" && parada.bate === g ? 1.8 : 0, z = g.z - g.vz * dt, x = g.x - g.vx * dt; g.x = lim(g.x, Math.min(0.4, x), Math.max(W - 0.4, x)); g.z = lim(g.z, Math.min(0.5, f ? -f : z), Math.max(H - 0.5, f ? H + f : z)); }
      const v = Math.hypot(g.vx, g.vz), olha = caso?.parou != null && (g === caso.o || g === caso.faz) ? Math.atan2(juiz.x - g.x, juiz.z - g.z) : daMarca(g) ? Math.atan2((g.l === "h" ? W : 0) - g.x, MEIO - g.z) : Math.atan2(bola.x - g.x, bola.z - g.z), tem = fase?.tipo === "pe" && fase.dono === g; let alvo = tem ? Math.atan2(g.ax - g.x, g.az - g.z) : olha;
      // de frente para onde corre; devagar, para a bola. O goleiro nunca dá as costas para ela
      if (g.s !== "G" || tem || g.embora) alvo += giro(Math.atan2(g.vx, g.vz) - alvo) * (leva && pen && pen.pos != null && pen.bate === g ? pen.costas ? 0 : suave((v / E - 0.5) / 0.6) : suave((v / E - 1.1) / 1.6));
      if (g.prox && t >= g.prox.t) { if (alcanca(g, g.prox.x, g.prox.z)) g.toque = g.prox; g.prox = null; }
      // ele sai para a bola alta correndo, e só nos últimos passos salta; com ela no peito, volta a andar
      if (g.s === "G" && !g.acao && fase?.tipo === "voo" && fase.v.tipo === "cruza" && fase.v.para === g && fase.v.t + fase.v.dur - t < 0.42 && !fase.v.sai1) { const at = fase.v.t + fase.v.dur; g.acao = {tipo: "defesa", t: at, plano: fase.v.seg ? {tipo: "soca", ini: -0.42} : {tipo: "segura", ini: -0.42, pulo: 0.3}, ini: at - 0.42}; }
      if (g.s === "G" && !g.acao && fase?.tipo === "voo" && fase.v.sai1?.g === g && fase.v.sai1.y > 1.2 * E && fase.v.sai1.t - t < 0.42) { const at = fase.v.sai1.t; g.acao = {tipo: "defesa", t: at, plano: {tipo: "segura", ini: -0.42, pulo: 0.3}, ini: at - 0.42}; }
      if (g.acao?.tipo === "defesa" && g.acao.plano.tipo === "segura" && t > g.acao.t + 0.55) g.acao = fase?.tipo === "maos" && fase.dono === g ? {tipo: "segura", t, ate: fase.ate} : null; else if (g.acao?.tipo === "defesa" && g.acao.plano.tipo === "soca" && t > g.acao.t + 0.6) g.acao = null;
      const a = g.acao; let rumo: number | null = null, s = 0;
      if (a) { s = t - a.t; if (a.tipo === "segura" ? t > a.ate : s > (a.tipo === "defesa" ? 2.1 : 0.55)) { firma(g); g.acao = null; } else if ("dir" in a) rumo = a.dir; }
      if (rumo == null && g.prox) { rumo = Math.atan2(g.prox.ux, g.prox.uz); s = t - g.prox.t; }
      if (rumo != null) rumo = virado(rumo, g.vx / g.e, g.vz / g.e); if (rumo != null) alvo += giro(rumo - alvo) * suave((s + 0.62) / 0.3) * (1 - suave((s - 0.1) / 0.25));
      // vira no ritmo de uma pessoa, sem tranco
      const falta = giro(alvo - g.dir); g.gira += lim(lim(falta * 8, -GIRO, GIRO) - g.gira, -60 * dt, 60 * dt); g.dir += g.gira * dt;
      // bem longe da tela, ele não dá os passos: quando volta, os pés já estão embaixo dele
      if (poupa && !voa && !g.hora && !g.prox && !a && longe(g.x, g.z) >= 1) g.passos.nova = true;
      else if (!voa) andar(g.passos, g, g.e, dt, t, g.s === "G" && !tem && !g.hora && !g.prox && a?.tipo !== "segura" && a?.tipo !== "chute" && caso?.parou == null ? NA_ESPERA : SOLTO);
    }
  };
  // ---------- a bola ----------
  const poe = ([x, y, z]: [number, number, number]) => { bola.x = x; bola.y = y; bola.z = z; };
  /** onde está a bola de v, u segundos depois de sair do pé */
  const noVoo = (v: Voo, u: number): [x: number, y: number, z: number] => {
    if (v.voa) { const a = v.arco ??= arcoDe(dist(v.x, v.z, v.px, v.pz) || 1, v.dur, v.y, v.py, RB, GRAV * E), [s, y] = noArco(a, u), [x, z] = noCaminhoDela(v, s); return [x, y, z]; }
    const k = lim(u / v.dur), perde = v.tipo === "rebote" ? 1.4 : v.alto <= 1 && v.tipo !== "chute" ? ROLA : 0, s = perde ? (1 - Math.exp(-perde * u)) / (1 - Math.exp(-perde * v.dur)) : k; let x = mix(v.x, v.px, Math.min(1, s)), z = mix(v.z, v.pz, Math.min(1, s));
    if (v.curva) { const D = dist(v.x, v.z, v.px, v.pz) || 1, o = v.curva * 4 * k * (1 - k); x += (v.pz - v.z) / D * o; z -= (v.px - v.x) / D * o; }
    // o lançamento quica uma vez antes de chegar a quem vai dominar no chão
    const kq = v.tipo === "lanca" && v.py < 2 * RB ? 1 - Math.min(0.3, 0.3 / v.dur) : 1;
    return [x, Math.max(RB, k < kq ? mix(v.y, v.py, k / kq) + v.alto * 4 * (k / kq) * (1 - k / kq) : v.py + 0.36 * E * 4 * ((k - kq) / (1 - kq || 1)) * (1 - (k - kq) / (1 - kq || 1)) * (kq < 1 ? 1 : 0)), z];
  };
  // ---------- o goleiro sai na bola ----------
  /** onde o goleiro de l chega na bola de v antes de quem a espera. null: ele não chega, e fica no gol. Na área dele, com as mãos; fora dela, com o pé */
  const pegaAntes = (l: Lado, v: Voo): Voo["sai1"] | null => {
    const gl = goleiro(l), r = v.para; if (!gl || gl.acao || gl.hora || noSolo(gl) || v.tipo === "chute" || /* (o passe de um companheiro ele não pega com a mão: é recuo) */ (v.de?.l === l && v.tipo !== "rebote") || avanco(l, v.px) > 30 || Math.abs(v.pz - MEIO) > 27) return null; const sai = v.t - t;
    for (let u = Math.max(0.25, t - v.t + 0.1); u <= v.dur + 1e-6; u += 0.06) {
      // (na pequena área, pelo alto, a bola é dele, mesmo com alguém nela)
      const [x, y, z] = noVoo(v, Math.min(u, v.dur)), maos = naAreaDe(l, x, z, -0.8); if (y > (maos ? 2.3 : 0.4) * E || avanco(l, x) > 24 || avanco(l, x) < 0.8) continue;
      const n = dist(gl.x, gl.z, x, z); if (n > 19 || demora(gl, x, z) - BRACO > sai + u - 0.12) continue;
      // (quem a espera já estaria nela: os dois chegam juntos, e ele não arrisca)
      if (r && r.l !== l && !(v.tipo === "cruza" && maos && avanco(l, x) < 7.5 && Math.abs(z - MEIO) < 9.5 && demora(gl, x, z) < sai + u - 0.3) && demora(r, x, z) < sai + u + (u < v.dur - 0.1 ? -0.1 : 0.12)) continue;
      if (maos) return {g: gl, t: v.t + u, x, y, z, pe: null};
      // fora da área: ele a manda para longe, do lado de onde ela não veio
      const para = time(l).filter(o => o.s !== "G" && !noSolo(o) && avanco(l, o.x) > avanco(l, x) + 14 && dist(o.x, o.z, x, z) < 46).sort((a, b) => pertoDe(outro(l), b.x, b.z)[1] - pertoDe(outro(l), a.x, a.z)[1])[0]; if (!para) continue; return {g: gl, t: v.t + u, x, y, z, pe: {para, px: lim(para.x, 4, W - 4), pz: lim(para.z, 4, H - 4)}};
    }
    return null;
  };
  /** ele chegou: a bola é dele. false: não deu, e ela segue */
  const saiu1 = (v: Voo, s: NonNullable<Voo["sai1"]>): boolean => {
    const gl = s.g, r = v.para; v.sai1 = undefined; if (!gente.has(gl.id) || noSolo(gl) || dist(gl.x, gl.z, bola.x, bola.z) > 1.5 * E) { solta(gl); gl.acao = null; return false; }
    if (r) { solta(r); r.acao = null; } if (v.pra) solta(v.pra); contas.cortes++; contas.saidas++; if (posse !== gl.l) { posse = gl.l; desde = roubou = t; ataque = 0; } devendo = 0; ultimo = null; daBola = gl; tem = t;
    if (!s.pe) { solta(gl); if (gl.acao?.tipo !== "defesa") gl.acao = {tipo: "segura", t, ate: t + 1.1}; fase = {tipo: "maos", dono: gl, ate: t + 1.1}; return true; }
    const {para} = s.pe, px = lim(para.x, 4, W - 4), pz = lim(para.z, 4, H - 4), n = dist(px, pz, bola.x, bola.z); contas.passes++; contas.lancamentos++;
    fase = {tipo: "voo", v: {tipo: "lanca", de: gl, para, x: bola.x, y: bola.y, z: bola.z, px, pz, t, ...voa(n, tempoDaBola(n, demora(para, px, pz), NATURAL))}}; partiu(fase.v); return true;
  };
  /** onde, pelo campo, está a bola alta que já fez a parte s do caminho dela (o caminho todo, mesmo se alguém a corta antes), com o efeito */
  const noCaminhoDela = (v: Voo, s: number): [x: number, z: number] => { const q = v.reta ?? v, D = dist(v.x, v.z, q.px, q.pz) || 1, o = (v.curva ?? 0) * 4 * s * (1 - s); return [mix(v.x, q.px, s) + (q.pz - v.z) / D * o, mix(v.z, q.pz, s) - (q.px - v.x) / D * o]; };
  const rola = (dt: number) => {
    if (!fase) return;
    const puxa = (x: number, z: number, y: number, k: number) => { const q = 1 - Math.exp(-dt * k); bola.x += (x - bola.x) * q; bola.z += (z - bola.z) * q; bola.y += (y - bola.y) * q; };
    if (fase.tipo === "pe") { const {dono, r, ate} = fase; segueRolo(dono, r, dt); poe(rolando(r)); if (t >= r.ate) { if (t >= ate) decide(dono); else if (!duelo(dono, 0.45)) conduz(dono, ate); } }
    else if (fase.tipo === "drible") { const {pisa, dono: {passos}} = fase; if (pisa && !passos.marcado) { passos.marcado = pisa; fase.pisa = null; } poe(rolando(fase.r)); if (t >= fase.r.ate) saiuDoDrible(fase); }
    else if (fase.tipo === "saida") { if (t >= fase.ate && !(meta && t < fase.ate + LIMPA && time(outro(meta)).some(o => naAreaDe(meta!, o.x, o.z)))) { if (fase.atras) daSaida(fase.dono); else if (leva) encaminha(fase.dono); else passa(fase.dono); } }
    else if (fase.tipo === "arma") { const {v, r} = fase; if (t < v.t) { if (v.t - t > 1e-6 && r.ate > r.t) poe(rolando(r)); } else { bola.x = v.x; bola.y = v.y; bola.z = v.z; fase = {tipo: "voo", v}; rola(0); } }
    else if (fase.tipo === "bote") { const {r, quem} = fase; poe(rolando(r)); if (t >= r.ate) { if (caso && caso.parou == null && caso.faz === quem) para(caso, fase.dono); else if (leva?.i.falta && leva.marca === quem && peca) faltaNaArea(quem, fase.dono); else if (leva?.i.parada && !leva.sai && leva.marca === quem) morre(quem.vx * 0.4, quem.vz * 0.4); else if (fase.falta && !leva && !caso) faltou(quem, fase.dono); else if (fase.solta && !leva) espirra(quem, fase.dono); else if (fase.sobra && leva?.quem) { const v = sobraPra(quem, bola.x, bola.y, bola.z, t); ultimo = null; fase = {tipo: "voo", v}; partiu(v); } else if (gente.has(quem.id)) domina(quem); else busca(); } }
    else if (fase.tipo === "voo") {
      const v = fase.v, u = t - v.t, k = lim(u / v.dur), g = v.para, chega0 = v.t + v.dur - t; if (u < 0) return;
      poe(noVoo(v, u)); if (v.sai1 && t >= v.sai1.t && saiu1(v, v.sai1)) return; if (g && !v.sai1 && t > (v.olhou ?? v.t) + 0.15) { v.olhou = t; goleiroSai(v); }
      if (g && !g.acao && chega0 < 0.32 && gente.has(g.id)) {
        if (v.perda === "aerea") for (const a of [g, v.pra]) { if (a && !a.acao && dist(a.x, a.z, v.px, v.pz) < 2.4 * E) a.acao = {tipo: "cabeca", t: v.t + v.dur, dir: Math.atan2(v.x - v.px, v.z - v.pz), direita: true}; }
        else if (v.tipo === "cruza") g.acao = {tipo: "cabeca", t: v.t + v.dur, dir: v.seg ? Math.atan2(v.seg.px - v.px, v.seg.pz - v.pz) : Math.atan2((g.l === "h" ? W : 0) - v.px, MEIO - v.pz), direita: true};
        else if (v.py > 0.6 * E) g.acao = {tipo: "peito", t: v.t + v.dur, dir: Math.atan2(v.x - v.px, v.z - v.pz), direita: true};
        else if (g.prox && Math.hypot(g.vx, g.vz) < 3.4 * E) g.acao = {tipo: "domina", t: v.t + v.dur, dir: Math.atan2(g.prox.ux, g.prox.uz), direita: g.prox.pe === 1};
      }
      // de primeira: quem está de frente para o passe seguinte já bate nela quando ela chega
      if (g && !v.visto && v.tipo === "passe" && chega0 < 0.44 && !g.acao && gente.has(g.id)) {
        v.visto = true; const aperto = pertoDe(outro(g.l), v.px, v.pz)[1], combinado = ideia?.com === g && (ideia.tipo === "tabela" || ideia.tipo === "pivo");
        if (leva) { if (g.l === leva.i.l && g !== leva.quem) dePrimeira(g, v, chega0); }
        else if (v.de && v.de.l === g.l && chute[g.l] === null && chega0 > 0.3 && !perdeu(g.l) && sorte() < (combinado ? 0.85 : estilo[g.l].prima[aperto < 4 ? 1 : 0])) {
          const era = {passes: contas.passes, lancamentos: contas.lancamentos}, w = planoDoPasse(g, false, v.px, v.pz, chega0), d = w ? dist(w.px, w.pz, v.px, v.pz) || 1 : 1, volta = Math.atan2(v.x - v.px, v.z - v.pz);
          if (w && Math.abs(giro(Math.atan2(w.px - v.px, w.pz - v.pz) - volta)) < 1.7) { const ux = (w.px - v.px) / d, uz = (w.pz - v.pz) / d; bate(g, v.t + v.dur, peDe(g, v.px, v.pz, ux, uz), v.px, v.pz, ux, uz, w, d); v.seg = {...w, de: g, x: v.px, y: RB, z: v.pz, t: v.t + v.dur}; segueIdeia(g, w.para); }
          else Object.assign(contas, era);
        }
      }
      // (saiu do campo no meio do quadro: ela não para na linha por um instante)
      if (k >= 1) { chega(v); const f = fase as Fase; if (f.tipo === "morta" && !caso) { bola.x -= f.vx * chega0; bola.z -= f.vz * chega0; } }
    } else if (fase.tipo === "lance") {
      const p = peca!, [x, y, z] = p.bola(); bola.x = x; bola.y = Math.max(RB, y); bola.z = z; if (!golDe(p)) { if (p.s >= p.tGol + DEPOIS) retoma(p); } else if (p.s >= p.dura - 0.02) feito = true;
    } else if (fase.tipo === "maos") {
      const g = fase.dono, x = g.x + Math.sin(g.dir) * 0.36 * E, z = g.z + Math.cos(g.dir) * 0.36 * E; puxa(x, z, 1.12 * E, 12); if (t >= fase.ate) { g.acao = null; if (leva) encaminha(g); else tiro(g); }
    } else if (fase.tipo === "morta") {
      // a bola vai perdendo força, sem ninguém nela
      const maos = leva && pen && pen.maos != null && t >= pen.maos ? pen : null;
      if (maos) {
        // nas mãos do batedor, e daí à marca: ele se abaixa, e ela fica lá
        const g = maos.bate!, [mx, mz] = maos.marca, s = maos.pos == null ? 0 : suave((t - maos.pos + 0.34) / 0.34); if (s >= 1) { bola.x = mx; bola.z = mz; bola.y = RB; return; }
        const x = g.x + Math.sin(g.dir) * 0.34 * E, z = g.z + Math.cos(g.dir) * 0.34 * E, k = s ? 1 : suave((t - maos.maos!) / 0.4); if (k < 1) puxa(x, z, 1.02 * E, 14 * k); else { bola.x = mix(x, mx, s); bola.z = mix(z, mz, s); bola.y = mix(1.02 * E, RB, s); } return;
      }
      const vem = caso?.vem ?? leva?.vem; if (vem && t >= vem.t) { const s = lim((t - vem.t) / vem.dur), [px, pz] = caso ? caso.bola! : leva!.i.bola, q = 1 - (1 - s) ** 2; bola.x = mix(vem.x, px, q); bola.z = mix(vem.z, pz, q); bola.y = RB; return; }
      if (parada?.maos != null) { const g = parada.bate!; puxa(g.x + Math.sin(g.dir) * 0.12 * E, g.z + Math.cos(g.dir) * 0.12 * E, 2.02 * E, 11 * suave((t - parada.maos + 0.05) / 0.3)); return; } if (parada?.vem) return;
      const k = Math.exp(-dt * (parada ? PRENDE[parada.tipo] : 1.6)); bola.x += fase.vx * dt; bola.z += fase.vz * dt; fase.vx *= k; fase.vz *= k; bola.y = Math.max(RB, bola.y - 7 * dt);
      // num cartão, ela não sai do campo
      if (caso || (leva && pen)) { if (fase.vx * (bola.x - W / 2) > 0 && Math.abs(bola.x - W / 2) > W / 2 - 1) fase.vx = 0; if (fase.vz * (bola.z - MEIO) > 0 && Math.abs(bola.z - MEIO) > MEIO - 1) fase.vz = 0; }
    } else if (fase.tipo === "fora") {
      // a bola que saiu bate nas placas e para; a outra aparece na pequena área, e o goleiro vem batê-la
      const f = fase.l === "h" ? -1 : 1, X = fase.l === "h" ? 0 : W; if (Math.abs(bola.x - X) < 6) bola.x += f * 20 * dt; bola.y = Math.max(RB, bola.y - 5 * dt);
      if (t >= fase.ate) {
        // o goleiro que se jogou nela se levanta antes; na deixa, sem tempo para isso, quem bate é o zagueiro mais perto
        const l = fase.l, gl = goleiro(l), cai = gl?.acao?.tipo === "defesa" && gl.acao.plano.tipo === "ponte" ? Math.max(0, gl.acao.t + LEVANTA - t) : 0, g = (cai && leva ? null : gl) ?? pertoDe(l, X - f * 4.8, MEIO)[0]; if (!g) return;
        bola.z = MEIO + (g.z >= MEIO ? 3.2 : -3.2); bola.x = X - f * 4.8; bola.y = RB; if (!cai) { firma(g); g.acao = null; } posse = l; desde = t; ultimo = null;
        meta = l; fase = {tipo: "saida", dono: g, ate: t + (g === gl ? cai : 0) + Math.max(0.45, demora(g, bola.x + f * 1.1 * E, bola.z)), atras: false};
      }
    }
  };
  /** a bola fica parada no pé de g até o instante ate */
  const segura = (g: Atleta, ate: number) => { solta(g); fase = {tipo: "pe", dono: g, ate, r: {x: bola.x, y: RB, z: bola.z, t, ate, px: bola.x, pz: bola.z}}; };
  // o goleiro sai jogando: perto, com um zagueiro, ou lá na frente
  const tiro = (g: Atleta) => {
    if (sorte() < estilo[g.l].saida) return passa(g);
    const r = time(g.l).filter(o => (o.s === "M" || o.s === "A") && dist(o.x, o.z, bola.x, bola.z) < 48).sort((a, b) => a.id % 7 - b.id % 7)[Math.floor(sorte() * 3)]; if (!r) return passa(g);
    const px = lim(r.x, 6, W - 6), pz = lim(r.z, 5, H - 5), d = dist(px, pz, bola.x, bola.z); contas.passes++; contas.lancamentos++; manda(g, {tipo: "lanca", para: r, px, pz, ...voa(d, tempoDaBola(d, demora(r, px, pz) - ARMA, ALTA))});
  };

  /** quem estava com a bola (ou ia recebê-la) saiu do jogo: ela fica onde está, e o companheiro mais perto vai buscar */
  const busca = () => {
    const [g] = pertoDe(posse, bola.x, bola.z, true);
    fase = g && {tipo: "voo", v: {tipo: "rebote", de: null, para: g, x: bola.x, y: bola.y, z: bola.z, px: bola.x, py: RB, pz: bola.z, t, dur: Math.max(0.36, demora(g, bola.x, bola.z)), alto: 0}}; if (fase?.tipo === "voo") partiu(fase.v);
  };
  // ---------- a bola parada no meio do jogo: lateral, escanteio e falta comum, cobrados depressa ----------
  const podeParar = () => !leva && !caso && !meio && !(peca && !feito) && !parada && t - parou > DESCANSO;
  /** o passe de g sai pela lateral: a bola é do outro time */
  const praFora = (g: Atleta) => { const L = Math.sign(g.z - MEIO) || 1, z = L > 0 ? H + 0.3 : -0.3, x = lim(bola.x + frente(g.l) * entre(3, 9), 3, W - 3), d = dist(x, z, bola.x, bola.z); contas.passes++; manda(g, {tipo: "passe", para: null, px: x, py: RB, pz: z, dur: lim(0.2 + d / 15, 0.35, 1.3), alto: 0, sai: {tipo: "lat", l: outro(g.l)}}); };
  /** o bote chegou atrasado: g cai, e o árbitro marca a falta */
  const faltou = (o: Atleta, g: Atleta) => {
    const r = Math.atan2(g.x - o.x, g.z - o.z), v = 3.2 * E, vira = lim(giro((Math.cos(g.dir) >= 0 ? 0 : Math.PI) - g.dir), -1.2, 1.2), S = Math.sin(g.dir + vira), C = Math.cos(g.dir + vira);
    g.queda = {tipo: "caido", s: t, ate: t + 1.75, l: (g.x - o.x) * C - (g.z - o.z) * S >= 0 ? 1 : -1}; g.gira = vira * VIRA; g.drible = null; barulho("falta"); paraBola("fal", g.l, bola.x, bola.z, Math.sin(r + 0.6) * v, Math.cos(r + 0.6) * v, g);
  };
  /** a bola saiu, ou houve uma falta: ela é do time l, em (x, z), e ainda rola a (vx, vz) */
  const paraBola = (tipo: TipoDeParada, l: Lado, x: number, z: number, vx: number, vz: number, cai: Atleta | null = null) => {
    contas[tipo === "lat" ? "laterais" : tipo === "esc" ? "escanteios" : "faltas"]++; if (posse !== l) posse = l; desde = t; ultimo = null; ataque = devendo = 0; morre(vx, vz); for (const g of gente.values()) g.arranca = 0;
    parada = {tipo, l, x, z, t, bate: null, vem: false, maos: null, cai, onde: null};
  };
  /** quem cobra: o mais perto (na falta, quem não caiu). No escanteio, de preferência um meia ou um atacante que a câmera não mostra: ele já pode estar
   *  perto do canto */
  const quemCobra = (p: Parada): Atleta | null => { const pega = (g: Atleta) => p.tipo === "esc" ? Math.min(aparece(g.x, g.z) ? 9 : 1.2, demora(g, p.x, p.z)) + (g.s === "D" ? 1.2 : 0) : demora(g, p.x, p.z); return time(p.l).filter(g => g.s !== "G" && g !== p.cai && !noSolo(g)).sort((a, b) => pega(a) - pega(b))[0] ?? null; };
  /** no escanteio, outra bola no canto; e g, se a câmera não o mostra, já está chegando a ela */
  const noCanto = (p: Parada, g: Atleta) => {
    p.vem = true; bola.x = p.x; bola.z = p.z; bola.y = RB; if (fase?.tipo === "morta") fase.vx = fase.vz = 0;
    const f = frente(p.l), lado = Math.sign(p.z - MEIO), x = p.x - f * 1.4, z = p.z + lado * 0.2; if (aparece(g.x, g.z)) return;
    // (se o canto ainda não aparece, ele já está ao lado dela)
    const [a, b] = !aparece(x, z) && !aparece(x - f * 2, z - lado * 2) ? [x - f * 2, z - lado * 2] : naBeira(g, x, z - lado * 3, aparece) ?? [x - f * 1.5, z - lado * 4]; if (dist(a, b, g.x, g.z) > 2 && dist(a, b, x, z) < dist(g.x, g.z, x, z)) { g.x = a; g.z = b; g.vx = g.vz = g.px = g.pz = 0; g.passos.nova = true; }
  };
  /** cada um para o seu lugar, até a cobrança */
  const ajeita = (p: Parada) => {
    const u = t - p.t, f = frente(p.l), {tipo} = p, X = p.l === "h" ? W : 0; if (tipo !== "esc") { p.x = bola.x; p.z = tipo === "lat" ? lim(bola.z, -1.7, H + 1.7) : bola.z; }
    if (!p.bate && u > 0.12) p.bate = quemCobra(p); const g = p.bate;
    if (tipo === "esc") {
      const lado = Math.sign(p.z - MEIO); p.onde ??= lugaresNaArea(p.l, lado, time(p.l).filter(o => o.s !== "G" && o !== g), time(outro(p.l)).filter(o => o.s !== "G"));
      // a que saiu fica lá, e outra é posta no canto. Quem a câmera não mostra já está chegando lá
      if (!p.vem && u > 0.5 && g) noCanto(p, g);
    }
    for (const o of gente.values()) {
      if (o.marca === "vm" || o === g) continue; const lugar = p.onde?.get(o.id); if (lugar) { o.ax = lugar[0]; o.az = lugar[1]; o.rapido = 5.6; continue; }
      if (o === p.cai) { o.ax = o.x; o.az = o.z; o.rapido = 1.5; continue; }
      // os adversários saem de perto dela; os companheiros não ficam em cima
      const L = o.l === p.l ? 4 : LONGE[tipo], d = dist(o.ax, o.az, p.x, p.z) || 1, q = dist(o.x, o.z, p.x, p.z) || 1; if (o.l !== p.l && q < L + 0.3) { o.ax = lim(p.x + (o.x - p.x) / q * (L + 1), 1, W - 1); o.az = lim(p.z + (o.z - p.z) / q * (L + 1), 1, H - 1); o.rapido = tipo === "fal" ? PIQUE : 5; } else if (d < L) { o.ax = p.x + (o.ax - p.x) / d * L; o.az = p.z + (o.az - p.z) / d * L; }
    }
    if (tipo !== "esc") { // três se oferecem para receber
      const L = Math.sign(p.z - MEIO) || 1, perto = time(p.l).filter(o => o !== g && o.s !== "G" && o !== p.cai).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z)).slice(0, 3).sort((a, b) => (a.x - b.x) * f); perto.forEach((o, i) => { o.ax = lim(p.x + f * [-6, 1.5, 8][i], 3, W - 3); o.az = lim(p.z - L * (tipo === "lat" ? [5, 9, 5][i] : [6, 10, 3][i]), 2.5, H - 2.5); o.rapido = 5; });
    }
    if (g) {
      // no lateral, ele a pega do lado de fora e se vira para o campo; nos outros, para um passo atrás dela
      const gx = X - p.x, gz = MEIO - p.z, n = Math.hypot(gx, gz) || 1, lado = Math.sign(p.z - MEIO) || 1; if (tipo === "lat") { g.ax = p.x; g.az = p.maos != null ? g.az : p.z + (Math.abs(p.z - MEIO) > MEIO ? lado * 0.12 : 0); } else if (tipo === "esc") { g.ax = p.x - f * 0.5; g.az = lim(p.z + lado * 0.45, 0.5, H - 0.5); } else { g.ax = p.x - gx / n * 1.5; g.az = p.z - gz / n * 1.5; } g.rapido = PIQUE;
    }
  };
  /** a cobrança sai assim que ele e a bola estão no lugar; sem esperar demais */
  const vigiaParada = () => {
    const p = parada; if (!p) return; if (fase?.tipo !== "morta") { fimDaParada(); return; } const g = p.bate, u = t - p.t, [min, max] = TEMPO[p.tipo]; if (!g) { if (u > max) encerra(); return; } if (!gente.has(g.id) || g.marca === "vm") { p.bate = null; p.maos = null; return; }
    const la = dist(g.x, g.z, p.x, p.z) < (p.tipo === "lat" ? 0.75 : 1.9), parou = Math.hypot(fase.vx, fase.vz) < 1.2;
    if (p.tipo === "lat") { if (p.maos == null && la && parou && u > min - 0.4) { p.maos = t; g.acao = {tipo: "segura", t, ate: t + 9, alto: true}; } if (p.maos != null) { if (t - p.maos > 0.45 && (u > min || u > max)) arremessa(p, g); return; } }
    else if (la && parou && u > min && (p.tipo === "fal" ? u > max || time(outro(p.l)).every(o => dist(o.x, o.z, p.x, p.z) > LONGE.fal) : p.vem && !longe(p.x, p.z, true))) return cobraParada(p, g);
    if (u > max + (p.tipo === "esc" ? 1 : 0.5)) encerra();
  };
  const fimDaParada = () => { const g = parada?.bate; if (g?.acao?.tipo === "segura") g.acao = null; parada = null; parou = t; };
  /** o lateral, com as mãos: para o mais livre dos que estão perto */
  const arremessa = (p: Parada, g: Atleta): void => {
    const contra = time(outro(p.l)), vale = (r: Atleta) => { const d = dist(r.x, r.z, bola.x, bola.z); return Math.min(6, ...contra.map(o => dist(o.x, o.z, r.x, r.z))) - Math.abs(d - 9) * 0.35 - (r.s === "G" ? 9 : 0); }, r = time(p.l).filter(o => o !== g && !noSolo(o)).sort((a, b) => vale(b) - vale(a))[0]; if (!r) return encerra();
    const d0 = dist(r.x, r.z, bola.x, bola.z), {dur} = arremesso(d0), [x, z] = depois(r, dur), px = lim(x, 2, W - 2), pz = lim(z, 1.5, H - 1.5), T = Math.max(arremesso(dist(px, pz, bola.x, bola.z)).dur, Math.min(dur + 0.4, demora(r, px, pz))); contas.passes++; fimDaParada();
    fase = {tipo: "voo", v: {tipo: "lanca", de: g, para: r, x: bola.x, y: bola.y, z: bola.z, px, py: RB, pz, t, dur: T, alto: arremesso(d0).alto}}; r.ax = px; r.az = pz; partiu(fase.v);
  };
  /** a falta sai num toque; o escanteio, na área: para a cabeça de um companheiro, se há uma finalização para mostrar, ou para a de quem defende */
  const cobraParada = (p: Parada, g: Atleta) => {
    const l = p.l; fimDaParada(); posse = l; desde = t; bola.y = RB; if (p.tipo === "fal") return passa(g); if (chute[l] !== null && cruza(g)) return;
    if (!levanta(g, l, null, () => true)) passa(g, true);
  };
  /** um lance (ou um cartão) vem aí, e a bola ia sair do campo: ela morre antes da linha, e é de quem estiver mais perto */
  const naoSai = () => {
    if (fase?.tipo !== "voo" && fase?.tipo !== "arma") return; const v = fase.v;
    const fica = (v: Voo) => {
      v.px = lim(v.px, 5, W - 5); v.pz = lim(v.pz, 4, H - 4); delete v.sai; const g = [...gente.values()].filter(g => g !== v.de && g.s !== "G" && g.marca !== "vm" && !noSolo(g)).sort((a, b) => demora(a, v.px, v.pz) - demora(b, v.px, v.pz))[0];
      if (g) { v.para = g; v.dur = lim(demora(g, v.px, v.pz) - Math.max(0, v.t - t), v.dur, Math.max(v.dur, 1.6)); }
    };
    if (v.seg?.sai) { v.seg = {...v.seg}; fica(v.seg); }
    if (v.sai) { if (fase.tipo === "voo" && t > v.t) { v.dur = Math.max(0.35, v.t + v.dur - t); v.t = t; v.x = bola.x; v.y = bola.y; v.z = bola.z; v.alto = Math.min(v.alto, 0.3); v.voa = false; v.arco = undefined; } fica(v); partiu(v); }
  };
  /** um lance (ou um cartão) vem aí: a bola volta ao jogo já */
  const encerra = (): void => {
    const p = parada; if (!p) return naoSai(); if (fase?.tipo !== "morta") return fimDaParada(); if (p.maos != null && p.bate) return arremessa(p, p.bate);
    const quem = p.tipo === "esc" ? p.bate ?? quemCobra(p) : null; if (quem && !p.vem) noCanto(p, quem); fimDaParada();
    // (a que está do lado de fora volta rolando)
    const x = lim(bola.x, 0.4, W - 0.4), z = lim(bola.z, 0.5, H - 0.5), f = frente(p.l), vai = (g: Atleta) => demora(g, x - f * 1.1 * E, z), g = quem ?? time(p.l).filter(g => g.s !== "G" && !noSolo(g)).sort((a, b) => vai(a) - vai(b))[0]; if (!g) return busca(); const d = dist(x, z, bola.x, bola.z);
    if (d > 0.3) { fase = {tipo: "voo", v: {tipo: "rebote", de: null, para: g, x: bola.x, y: bola.y, z: bola.z, px: x, py: RB, pz: z, t, dur: Math.max(d / 7, demora(g, x, z)), alto: 0}}; partiu(fase.v); return; }
    bola.y = RB; fase = {tipo: "saida", dono: g, ate: t + Math.max(0.12, vai(g) - 0.1), atras: false};
  };
  // ---------- a deixa: a bola vai até o começo da cena de um lance ----------
  const morre = (vx: number, vz: number) => { fase = {tipo: "morta", t, vx, vz}; if (leva) leva.pronta ??= t; for (const g of gente.values()) solta(g); };
  // o marcador, antes de um escanteio: entre quem ataca e o gol ou, se quem ataca vai chutar no canto, já batido, ao lado dele
  const naFrente = (d: Leva): [number, number] => { if (d.sai!.jeito === "defesa") return [d.x - frente(d.i.l) * 1.5, d.z - d.sai!.lado * 3]; const [x, z] = d.quem && fase && "dono" in fase && fase.dono === d.quem ? [bola.x, bola.z] : [d.x, d.z], X = (d.i.l === "h" ? W : 0) - frente(d.i.l) * 7, n = dist(x, z, X, MEIO) || 1; return [x + (X - x) / n * 2.4, z + (MEIO - z) / n * 2.4]; };
  // quem está na cena corre para o lugar dele; quem a começa, para onde a bola vai chegar
  const lugares = (d: Leva, dono: Atleta | null) => {
    // com a bola no outro time, o mais perto dela vai tomá-la
    // (vem: quanto a bola ainda leva até lá, no mínimo; passada a hora, eles se adiantam, porque ela pode chegar num passe só)
    const falta = Math.max(0.25, d.ate - t), vem = dist(bola.x, bola.z, d.x, d.z) / (15 + lim(t - d.ate, 0, 6) * 3), toma = dono && dono.l !== d.i.l && d.pronta == null ? time(d.i.l).filter(g => g.s !== "G" && g !== d.quem).sort((a, b) => dist(a.x, a.z, dono.x, dono.z) - dist(b.x, b.z, dono.x, dono.z))[0] : null;
    if (toma && !toma.hora) { const [x, z] = fase?.tipo === "voo" ? [fase.v.px, fase.v.pz] : [dono!.x, dono!.z], n = dist(toma.x, toma.z, x, z) || 1; toma.ax = x + (toma.x - x) / n; toma.az = z + (toma.z - z) / n; toma.rapido = TIRO; }
    for (const g of gente.values()) {
      const o = g === d.quem ? [d.x, d.z] : g === d.marca ? (caso ? noCaminho(d, dono) : d.sai ? naFrente(d) : [d.x + frente(d.i.l) * 1.8, d.z + (d.z > MEIO ? -1 : 1)]) : d.onde.get(g.id); if (!o || (g.s === "G" && !peca && !(caso && (g === d.marca || g === d.quem))) || g === dono || g === toma || g.hora) continue;
      // quem não está na bola sobe e desce com o time, e só vai para o lugar dele na cena quando já é hora: a linha não entra na área com a
      // bola ainda no meio do campo, e ninguém espera por ela lá na frente
      const n = dist(g.x, g.z, o[0], o[1]), dele = g === d.quem || g === d.marca, vai = !peca || d.pronta != null || caso || (g === d.quem && !!d.sai) || (dele && fase?.tipo === "voo" && fase.v.para === d.quem) ? 1 : /* (antes da falta de um pênalti, ninguém vai para o lugar da cobrança) */ d.i.falta && !dele ? 0 : lim(1 - ((g === d.quem ? falta : Math.max(falta, vem)) - n / (dele ? CHEGA : NA_HORA) - (dele ? 0.9 : g.l === d.i.l ? 0.9 : RECUA)) / 1.2);
      g.ax = mix(g.ax, o[0], vai); g.az = mix(g.az, o[1], vai); g.arranca = 0; g.rapido = dele && vai === 1 ? TIRO : Math.max(vai < 1 ? g.rapido : 0, vai * lim(n / falta * 1.3, TROTE * 0.7, TIRO));
    }
  };
  const noAr = (n: number, alto: boolean) => alto ? minimo(n, TENSA) : lim(0.15 + n / PRESSA, 0.28, 2.6);
  /** antes de um escanteio (ou de um lateral): com a bola no pé de alguém em (x, z), quanto falta para ela sair do campo, no mínimo: de
   *  perto, um cruzamento travado; de longe, a bola na área */
  const praSair = (d: Leva, x: number, z: number) => d.i.parada === "lat" ? 1.6 : Math.max(1.2, arma() + 0.8 + naArea(dist(x, z, (d.i.l === "h" ? W : 0) - frente(d.i.l) * 9, MEIO) - 5));
  /** uma bola levantada na área, de n unidades: quanto mais longe, mais forte */
  const naArea = (n: number) => minimo(n, TENSA);
  /** antes de um escanteio: quanto a bola esperaria por ele no caminho, além do que ela leva (s) */
  const atraso = (w: {px: number; pz: number; dur: number; alto: number}, x: number, z: number) => w.dur - noAr(dist(w.px, w.pz, x, z), w.alto > 0);
  /** o passe para quem começa a cena, com a bola em (x, z); espera: até o toque nela. Se ele não chega a tempo ao lugar, no caminho */
  const passeDaDeixa = (d: Leva, x: number, z: number, espera: number): Omit<Voo, "de" | "x" | "y" | "z" | "t"> => {
    const g = d.quem!, resta = Math.max(0.3, d.ate - t - espera - (d.sai ? 1.2 : 0)); let px = d.x, pz = d.z, k = 1; while (k > 0.05 && demora(g, px, pz) > resta + espera) { k -= 0.1; px = mix(g.x, d.x, k); pz = mix(g.z, d.z, k); }
    const n = dist(px, pz, x, z), ux = (px - x) / (n || 1), uz = (pz - z) / (n || 1), barra = Math.min(9, ...time(outro(g.l)).map(o => { const a = (o.x - x) * ux + (o.z - z) * uz; return a < 1.5 || a > n - 1 ? 9 : Math.abs((o.x - x) * -uz + (o.z - z) * ux); })), alto = n > 27 || (barra < 1.3 && n > 13);
    if (alto) { const [ax, az] = aoAlcance(g, px, pz, x, z, espera), m = dist(ax, az, x, z); return {tipo: "lanca", para: g, px: ax, pz: az, ...voa(m, tempoDaBola(m, Math.min(demora(g, ax, az) - espera, resta), TENSA))}; }
    return {tipo: "passe", para: g, px, py: RB, pz, dur: Math.max(noAr(n, false), Math.min(demora(g, px, pz) - espera, resta)), alto: 0};
  };
  // de primeira para quem começa a cena, se a bola não tiver de voltar por onde veio
  const dePrimeira = (g: Atleta, v: Voo, falta: number) => {
    const d = leva!; if (!d.quem) return; const w = passeDaDeixa(d, v.px, v.pz, falta), n = dist(w.px, w.pz, v.px, v.pz) || 1, ux = (w.px - v.px) / n, uz = (w.pz - v.pz) / n;
    if (!d.sai && saiDoCentro(g.l, w.px, w.pz, v.px, v.pz)) return;
    // (ninguém lança de primeira: uma bola dessas, ele domina antes)
    if (n < 4 || (n > 32 && (peca || caso || !leva)) || Math.abs(giro(Math.atan2(ux, uz) - Math.atan2(v.x - v.px, v.z - v.pz))) > 2 || (d.sai && (atraso(w, v.px, v.pz) > 0.4 || (d.i.parada === "lat" && v.t + v.dur + w.dur > d.ate - 0.9)))) return;
    bate(g, v.t + v.dur, peDe(g, v.px, v.pz, ux, uz), v.px, v.pz, ux, uz, w, n); v.seg = {...w, de: g, x: v.px, y: RB, z: v.pz, t: v.t + v.dur};
  };
  // ---------- antes de um escanteio (ou de um lateral): o time ataca, e a bola sai num desvio de quem defende ----------
  /** por onde sai do campo a bola desviada em (x, z): do lado da cobrança e, pela linha de fundo, longe da trave */
  const porOnde = (x: number, z: number, folga = 2.6): [number, number] => {
    const d = leva!, f = frente(d.i.l), L = d.sai!.lado; if (d.i.parada === "lat") return [x + lim(d.x - x, -14, 14), L > 0 ? H + 1.3 : -1.3];
    return [(f > 0 ? W : 0) + f * 1.3, MEIO + L * lim((z - MEIO) * L + entre(0.5, 5), M.gol / 2 + folga, H / 2 - 2.5)];
  };
  /** a bola que bate em alguém e anda n unidades: perto, rente ao chão, perdendo força; longe, pelo alto */
  const resvala = (n: number, alto: number, vel = 17): Pick<Voo, "py" | "dur" | "alto" | "voa"> => n > 9 ? voa(n, Math.max(n / vel, 0.2 * Math.sqrt(n))) : {py: RB, dur: Math.max(0.2, -Math.log(1 - Math.min(0.9, 1.4 * n / (vel * 1.35))) / 1.4), alto};
  /** a bola do voo em curso bate em o e sai do campo a vel unidades por segundo */
  const rebate = (o: Atleta, jeito: Desvio, vel: number, alto: number, folga?: number) => {
    const v = (fase as {v: Voo}).v, [x, z] = porOnde(v.px, v.pz, folga), quando = v.t + v.dur; leva!.desvio = {id: o.id, jeito, x: v.px, z: v.pz, t: quando};
    v.seg = {tipo: "rebote", de: o, para: null, x: v.px, y: v.py, z: v.pz, px: x, pz: z, t: quando, ...resvala(dist(v.px, v.pz, x, z), alto, vel)};
  };
  /** g cruza ou chuta, e quem está na frente (e num lugar que vale) põe o pé: a bola bate nele. lado: o do gol em que o chute iria. null: não há
   *  ninguém ali */
  const bloqueio = (g: Atleta, chuta: boolean, lado: number, vale: (x: number, z: number) => boolean): {v: Voo; o: Atleta} | null | false => {
    const l = g.l, f = frente(l), X = l === "h" ? W : 0, [ax, az] = chuta ? [X, MEIO + lado * 2] : [X - f * 8, MEIO], rumo = Math.atan2(ax - bola.x, az - bola.z); let m: {o: Atleta; px: number; pz: number; T: number; ux: number; uz: number; nota: number} | null = null;
    for (const o of time(outro(l))) if (o.s !== "G") {
      const T0 = arma() + 0.12, [ox, oz] = depois(o, T0), n = dist(ox, oz, bola.x, bola.z), de = Math.abs(giro(Math.atan2(ox - bola.x, oz - bola.z) - rumo)); if (n < 1.5 || n > (chuta ? 12 : 7) || de > (chuta ? 0.5 : 0.95) || !vale(ox, oz)) continue;
      const ux = (ox - bola.x) / n, uz = (oz - bola.z) / n, px = ox - ux * 0.62 * o.e, pz = oz - uz * 0.62 * o.e, T = lim(dist(px, pz, bola.x, bola.z) / (chuta ? CHUTE : 21), 0.05, 0.45); if (demora(o, ox, oz) > arma() + T + 0.05) continue;
      const nota = n * 0.2 + de * 2 + (o.s === "A" ? 1.5 : 0); if (!m || nota < m.nota) m = {o, px, pz, T, ux, uz, nota};
    }
    if (!m) return null;
    const {o, px, pz, T} = m, alto = RB + entre(0, 0.22) * E; if (chuta) contas.chutes++; else contas.cruzamentos++;
    manda(g, {tipo: "tiro", jeito: chuta ? "forte" : "alto", para: o, px, py: alto, pz, dur: T, alto: 0}); const v = (fase as {v: Voo}).v; if (v.para !== o) return false;
    // a perna esticada na bola, na hora em que ela passa
    const n = dist(v.x, v.z, px, pz) || 1, ux = (v.x - px) / n, uz = (v.z - pz) / n, pe = peDe(o, px, pz, ux, uz); v.dur = Math.max(T, n / (chuta ? CHUTE : 21)); marcaToque(o, v.t + v.dur, pe, px, alto, pz, ux, uz, 0.62, false); o.acao = {tipo: "bote", t: v.t + v.dur, dir: Math.atan2(ux, uz), direita: pe === 1};
    return {v, o};
  };
  /** antes de um escanteio (ou de um lateral): g cruza ou chuta, e a bola desvia em quem defende e sai. false: não há ninguém ali */
  const trava = (g: Atleta, chuta: boolean) => {
    // (da linha de fundo, sem ângulo, ninguém chuta: cruza)
    const d = leva!, l = g.l, X = l === "h" ? W : 0; if (chuta && (avanco(l, bola.x) < 66 || dist(bola.x, bola.z, X, MEIO) > 34 || Math.abs(X - bola.x) < 0.4 * Math.abs(bola.z - MEIO))) return false;
    const b = bloqueio(g, chuta, d.sai!.lado, (x, _z) => d.i.parada === "esc" ? avanco(l, x) >= 74 : (bola.z - MEIO) * d.sai!.lado >= 8); if (b) rebate(b.o, chuta ? "chute" : "cruzamento", chuta ? 18 : 17, entre(0.4, 1.8)); return b !== null;
  };
  /** no meio do jogo, o chute (ou o cruzamento) é travado, e a bola sai pela linha de fundo: escanteio */
  const travado = (g: Atleta, chuta: boolean) => {
    const l = g.l, b = podeParar() && bola.y < E ? bloqueio(g, chuta, Math.sign(g.z - MEIO) || 1, x => avanco(l, x) >= 70) : null; if (!b) return b === false;
    const {v, o} = b, x = (l === "h" ? W : 0) + frente(l) * 0.4, L = Math.sign(v.pz - MEIO) || 1, z = MEIO + L * lim((v.pz - MEIO) * L + entre(1, 6), M.gol / 2 + 2.4, H / 2 - 3), quando = v.t + v.dur; if (chuta) { chute[l] = null; ataque = 0; }
    // (longe da linha de fundo, ela não sai: sobra por ali)
    if (Math.abs(x - v.px) > 17) { const r = Math.atan2(v.x - v.px, v.z - v.pz) + entre(-1.2, 1.2), n = entre(4, 8), px = lim(v.px + Math.sin(r) * n, 3, W - 3), pz = lim(v.pz + Math.cos(r) * n, 3, H - 3), q = [...time("h"), ...time("a")].filter(g => g.s !== "G" && g !== o && g !== v.de && !noSolo(g)).sort((a, b) => demora(a, px, pz) - demora(b, px, pz) + (a.l === l ? 0 : 0.7) - (b.l === l ? 0 : 0.7))[0]; if (q) v.seg = {tipo: "rebote", de: o, para: q, x: v.px, y: v.py, z: v.pz, px, py: RB, pz, t: quando, dur: Math.max(0.5, demora(q, px, pz) - (quando - t)), alto: 0.5}; return true; }
    v.seg = {tipo: "rebote", de: o, para: null, x: v.px, y: v.py, z: v.pz, px: x, pz: z, t: quando, ...resvala(dist(v.px, v.pz, x, z), entre(0.4, 1.8)), sai: {tipo: "esc", l}}; return true;
  };
  /** g levanta a bola na área (no lateral, na ponta), e quem defende chega antes e a tira de cabeça */
  const tiraDeCabeca = (g: Atleta) => {
    const d = leva!, l = g.l, L = d.sai!.lado, lat = d.i.parada === "lat", X = (u: number) => l === "h" ? u : W - u; let m: {o: Atleta; px: number; pz: number; T: number; nota: number} | null = null;
    for (const o of time(outro(l))) if (o.s !== "G") {
      const T0 = arma() + 0.8, [ox, oz] = depois(o, T0), px = lat ? X(lim(avanco(l, ox), Math.min(avanco(l, bola.x) + 6, 80), Math.min(avanco(l, bola.x) + 32, 95))) : X(lim(avanco(l, ox), 89, 94)), pz = MEIO + L * (lat ? H / 2 - entre(4, 7) : lim((oz - MEIO) * L, 1, 11)), n = dist(px, pz, bola.x, bola.z); if (n < 8 || n > (peca ? DE_LONGE : ALCANCE)) continue;
      const T = Math.max(0.5, naArea(n), demora(o, px, pz) - arma()), nota = T + (o.s === "D" ? 0 : o.s === "M" ? 0.25 : 0.7) + 2 * Math.max(0, T - minimo(n, CRUZADA)); if (!m || nota < m.nota) m = {o, px, pz, T, nota};
    }
    // no escanteio, às vezes é o goleiro que sai e a soca para fora
    const gl = goleiro(outro(l)); if (!lat && gl && !gl.acao && !noSolo(gl) && sorte() < 0.55) {
      const px = X(entre(93.8, 96.4)), pz = MEIO + L * entre(-0.5, 4), n = dist(px, pz, bola.x, bola.z), T = Math.max(0.55, naArea(n), demora(gl, px, pz) - arma() + 0.08); if (n > 9 && n < (peca ? DE_LONGE : ALCANCE) && T <= minimo(n, CRUZADA) + 0.1) { contas.passes++; contas.cruzamentos++; manda(g, {tipo: "cruza", para: gl, px, pz, ...voa(n, T, 2.32 * E), curva: gira(EFEITO.cruza, T)}); if ((fase as {v: Voo}).v.para === gl) rebate(gl, "defesa", 13, 1, 3.4); return true; }
    }
    if (!m) return false;
    const {o, px, pz} = m, n = dist(px, pz, bola.x, bola.z), T = Math.min(m.T, minimo(n, CRUZADA)); if (m.T - T > 0.4) return false; contas.passes++; contas.cruzamentos++;
    manda(g, {tipo: "cruza", para: o, px, pz, ...voa(n, T, 1.95 * E), curva: gira(EFEITO.cruza, T)}); o.ax = px; o.az = pz; if ((fase as {v: Voo}).v.para === o) rebate(o, "cabeca", 18, 1.3); return true;
  };
  /** g chuta no canto do lado da cobrança, e o goleiro salta e espalma para trás do gol */
  const espalma = (g: Atleta) => {
    const d = leva!, l = g.l, f = frente(l), X = l === "h" ? W : 0, gl = goleiro(outro(l)); if (d.i.parada !== "esc" || !gl || gl.acao || bola.y > E || avanco(l, bola.x) < 72 || Math.abs(bola.z - MEIO) > 15) return false;
    const px = X - f * 0.8, L = d.sai!.lado, pz = MEIO + L * lim(entre(2, M.gol / 2 - 0.5), (gl.z - MEIO) * L + 0.75 * E, M.gol / 2 - 0.25), py = entre(RB + 0.35, M.trave - 0.6), n = dist(px, pz, bola.x, bola.z), T = lim(n / CHUTE, 0.32, 1), falta = Math.abs(pz - gl.z), ux = (px - bola.x) / n, uz = (pz - bola.z) / n;
    // só se dá para saltar nela, e com o caminho aberto
    if (n > 26 || falta < 0.7 * E || falta > 3.1 * E || Math.abs(gl.x - X) > 3.6) return false;
    for (const o of time(outro(l))) if (o !== gl) { const k = (o.x - bola.x) * ux + (o.z - bola.z) * uz; if (k > 1.5 && k < n && Math.abs((o.x - bola.x) * -uz + (o.z - bola.z) * ux) < 0.6) return false; }
    contas.chutes++; manda(g, {tipo: "chute", para: null, px, py, pz, dur: T, alto: GRAV * E * T * T / 8, curva: gira(sorte() < 0.5 ? EFEITO.col : EFEITO.bate, T), fim: "def"});
    noChute(gl, (fase as {v: Voo}).v, true); rebate(gl, "defesa", 14, 0.5, 3.8); return true;
  };
  /** um zagueiro perto do próprio gol, com um atacante em cima, tira para fora como dá; pela lateral, qualquer um, do seu campo */
  const corte = (g: Atleta) => {
    const d = leva!, l = d.i.l, u = avanco(l, bola.x), L = (bola.z - MEIO) * d.sai!.lado; if (d.i.parada === "lat" ? g.s === "G" || u < 25 : g.s !== "D" || u < 83 || L < 1 || pertoDe(l, g.x, g.z)[1] > 3.5) return false;
    const [x, z] = porOnde(bola.x, bola.z), n = dist(x, z, bola.x, bola.z); if (n > (d.i.parada === "lat" ? 42 : 24)) return false;
    manda(g, {tipo: "passe", para: null, px: x, pz: z, ...(n > 12 ? voa(n, minimo(n, n > 27 ? TENSA : 0.24)) : {py: RB, dur: lim(0.14 + n / PASSE, 0.28, 1.5), alto: 0})}); const v = (fase as {v: Voo}).v; d.desvio = {id: g.id, jeito: "corte", x: v.x, z: v.z, t: v.t}; return true;
  };
  /** o fim do ataque: o desvio que se quer ou, se não dá dali, outro */
  const desvia = (g: Atleta) => {
    const cruzada = () => trava(g, false), chute = () => trava(g, true), alta = () => tiraDeCabeca(g), defesa = () => espalma(g), {jeito} = leva!.sai!;
    // a bola na área leva mais tempo do que a que é travada ali mesmo
    for (const faz of jeito === "cruzamento" || (jeito === "cabeca" && leva!.ate - t < 1.9) ? [cruzada, chute, alta, defesa] : jeito === "cabeca" ? [alta, cruzada, chute, defesa] : jeito === "defesa" ? [defesa, chute, cruzada, alta] : [chute, defesa, cruzada, alta]) if (faz()) return true;
    return false;
  };
  /** o que g faz com a bola antes de um escanteio. false: o mesmo que nos outros lances (o passe para quem ataca, ou perdê-la) */
  const ataca = (g: Atleta) => {
    const d = leva!, l = d.i.l; if (g.l !== l) return corte(g);
    // com o tempo no fim, o desvio sai de onde a bola estiver
    const resta = d.ate - t - praSair(d, bola.x, bola.z), q = d.quem, perto = dist(bola.x, bola.z, d.x, d.z) < 5;
    if (g !== q) {
      // de muito longe, a bola passa antes por alguém no meio do caminho
      if (peca && dist(bola.x, bola.z, d.x, d.z) > DE_LONGE ) { const v = peloMeio(d, g) ?? maisUm(d, g, Math.max(resta, 4.5)); if (v) { contas.passes++; manda(g, v); return true; } }
      // o passe para ele: na hora em que ele chega; antes, conduz. Sem tempo para isso, a bola vai já para a área
      const w = q && passeDaDeixa(d, bola.x, bola.z, arma()), cedo = w ? atraso(w, bola.x, bola.z) : 0; if (!w || resta < 0 || arma() + w.dur + praSair(d, w.px, w.pz) > d.ate - t) return desvia(g);
      if (cedo > 0.4 && arma() + w.dur < resta - 0.45) { conduz(g, t + Math.min(cedo - 0.3, 0.45)); return true; } return false;
    }
    if ((perto || demora(g, d.x, d.z) > resta) && desvia(g)) return true;
    conduz(g, t + (perto ? 0.1 : 0)); return true;
  };
  /** longe demais de quem começa a cena para um passe só: um companheiro no meio do caminho, que recebe e toca para ele, com o time subindo
   *  junto. null: não há ninguém livre ali, ou não dá tempo */
  const peloMeio = (d: Leva, g: Atleta): Omit<Voo, "de" | "x" | "y" | "z" | "t"> | null => {
    const l = g.l, D = dist(bola.x, bola.z, d.x, d.z), contra = time(outro(l)); if (D < (caso ? 38 : LONGO) || !(peca || caso)) return null; let m: {o: Atleta; px: number; pz: number; n: number; T: number; nota: number} | null = null;
    for (const o of time(l)) {
      if (o.s === "G" || o === g || o === d.quem || noSolo(o) || d.onde.has(o.id) || impedido(o)) continue; const [px, pz] = depois(o, 1.3, mix(o.x, d.x, 0.3), mix(o.z, d.z, 0.3)), n = dist(px, pz, bola.x, bola.z), resto = dist(px, pz, d.x, d.z); if (n < 8 || n > MUITO || resto > D - 6) continue;
      const ux = (px - bola.x) / n, uz = (pz - bola.z) / n, barra = Math.min(9, ...contra.map(c => { const a = (c.x - bola.x) * ux + (c.z - bola.z) * uz; return a < 1.5 || a > n - 1 ? 9 : Math.abs((c.x - bola.x) * -uz + (c.z - bola.z) * ux); })), livre = Math.min(...contra.map(c => dist(c.x, c.z, px, pz)));
      const alto = n > 27 || barra < 1.2, T = alto ? tempoDaBola(n, demora(o, px, pz) - arma(), TENSA) : Math.max(0.17 + n / PASSE, Math.min(demora(o, px, pz) - arma(), 1.6)); if (livre < 1.8 || (alto && n < 15)) continue;
      const nota = T + noAr(resto, resto > 27) + (alto ? 0.5 : 0) + Math.max(0, resto - LONGO) * 0.05 - lim(livre, 0, 8) * 0.06; if (t + arma() * 2 + T + noAr(resto, resto > 27) + (resto > LONGO + 6 ? 0.7 : 0) > Math.max(d.ate + 1.8, t + arma() + noAr(D, true) + 1.6)) continue; if (!m || nota < m.nota) m = {o, px, pz, n: alto ? n : -n, T, nota};
    }
    if (!m) return null; m.o.ax = m.px; m.o.az = m.pz; const {o, px, pz, n, T} = m; return {tipo: n > 0 ? "lanca" : "passe", para: o, px, pz, ...(n > 0 ? voa(n, T) : {py: RB, dur: T, alto: 0})};
  };
  /** quanto ainda falta para o lance poder começar com a bola em (x, z), no pé de quem o começa: a hora dele, e a de quem mais toca nela chegar (s) */
  const faltaPro = (d: Leva, x: number, z: number): number => {
    const hora = d.ate - t; if (!peca?.prepara(0) || d.i.parada) return hora; const q = d.quem, [c, m] = peca.custo(id => { const p = posto(id); return p && id === q?.id ? {...p, x, z} : p; }, [x, RB, z], aparece); return Math.max(hora, (c - 1.2) / JUNTO, (m - 3.5) / JUNTO);
  };
  /** cedo demais para quem começa o lance ficar com a bola: o time a toca mais uma vez, e ela volta para ele na hora. cabe: o tempo que há (s);
   *  lado: de longe, quanto o passe tem de chegar mais perto dele */
  const maisUm = (d: Leva, g: Atleta, cabe: number, lado = 3, /** quanto a bola pode voltar */ recua = 99): Omit<Voo, "de" | "x" | "y" | "z" | "t"> | null => {
    const l = g.l, contra = time(outro(l)), imp = linha(l) + 0.4, D = dist(bola.x, bola.z, d.x, d.z); let m: {o: Atleta; px: number; pz: number; T: number; nota: number} | null = null;
    // (poucas vezes; e, de longe, só para a frente: o lance não fica esperando)
    if ((d.extra ?? 0) >= (d.livre ? 7 : 3)) return null;
    for (const o of time(l)) {
      if (o.s === "G" || o === g || (o === d.quem && !d.livre) || noSolo(o) || impedido(o)) continue; const n0 = dist(o.x, o.z, bola.x, bola.z); if (n0 < 5 || n0 > 24) continue;
      const [px, pz] = depois(o, arma() + 0.17 + n0 / PASSE, mix(o.x, bola.x, 0.1), mix(o.z, bola.z, 0.1)), n = dist(px, pz, bola.x, bola.z) || 1, ux = (px - bola.x) / n, uz = (pz - bola.z) / n, resto = dist(px, pz, d.x, d.z), T = Math.max(lim(0.17 + n / PASSE, 0.3, 1.4), demora(o, px, pz) - arma());
      if (T > 1.5 || n > MUITO || avanco(l, px) > imp || avanco(l, bola.x) - avanco(l, px) > recua || (D > MUITO && resto > D - lado) || arma() * 2 + T + noAr(resto, resto > MUITO) > cabe + 0.5) continue;
      const barra = Math.min(9, ...contra.map(c => { const a = (c.x - bola.x) * ux + (c.z - bola.z) * uz; return a < 1.5 || a > n - 1 ? 9 : Math.abs((c.x - bola.x) * -uz + (c.z - bola.z) * ux); })), livre = Math.min(...contra.map(c => dist(c.x, c.z, px, pz))); if (barra < 1.3 || livre < 2.2 || saiDoCentro(l, px, pz) || doGoleiro(l, px, pz, arma() + T)) continue;
      const nota = Math.abs(n - 11) * 0.05 - lim(livre, 0, 7) * 0.2 + Math.max(0, resto - 20) * (resto > 30 ? 0.13 : 0.07) + (d.onde.has(o.id) ? 1.2 : 0) + (o === ultimo ? 0.5 : 0) + sorte() * 0.4; if (!m || nota < m.nota) m = {o, px, pz, T, nota};
    }
    if (!m) return null; d.extra = (d.extra ?? 0) + 1; m.o.ax = m.px; m.o.az = m.pz; return {tipo: "passe", para: m.o, px: m.px, py: RB, pz: m.pz, dur: m.T, alto: 0};
  };
  /** longe demais para uma bola só até quem começa o lance: o companheiro dele no caminho, e daí ela vai até lá. null: não precisa, ou não há */
  const aoMeio = (d: Leva, x: number, z: number): Atleta | null => {
    const D = dist(d.x, d.z, x, z), q = d.quem!; if (!peca || D < 42) return null; const nota = (r: Atleta) => dist(r.x, r.z, d.x, d.z) + 2 * Math.abs(dist(r.x, r.z, x, z) - 26);
    return time(q.l).filter(r => r.s !== "G" && r !== q && !noSolo(r) && !impedido(r) && Math.abs(dist(r.x, r.z, x, z) - 22) < 14 && dist(r.x, r.z, d.x, d.z) < D - 12).sort((a, b) => nota(a) - nota(b))[0] ?? null;
  };
  /** com a bola no meio do ataque e o lance mais atrás (ou na ponta): ela não volta num passe. A defesa a trava, e a sobra é de quem começa o lance */
  const sobraPra = (o: Atleta, x: number, y: number, z: number, quando: number): Voo => {
    const d = leva!, falta = quando - t; let q = d.quem!, ax = d.x, az = d.z; const r = aoMeio(d, x, z); if (r) { q = r; ax = r.x; az = r.z; }
    const [px, pz] = aoAlcance(q, ax, az, x, z, falta, n => n > 10 ? maximo(n) : 1.1), n = dist(px, pz, x, z), vem = demora(q, px, pz) - falta;
    q.ax = px; q.az = pz; return {tipo: "rebote", de: o, para: q, x, y, z, px, pz, t: quando, ...(n > 10 ? voa(n, tempoDaBola(n, vem, TENSA)) : {...resvala(n, 0.5), dur: Math.max(lim(n / 17 * 1.5, 0.3, 1), vem)})};
  };
  /** a bola está no meio do ataque do time l, e (x, z) fica na ponta ou bem atrás dela */
  const saiDoCentro = (l: Lado, x: number, z: number, bx = bola.x, bz = bola.z) => avanco(l, bx) >= 70 && Math.abs(bz - MEIO) <= 17.5 && (Math.abs(z - MEIO) >= 17 || avanco(l, x) <= avanco(l, bx) - 14);
  /** false: não é o caso, ou não há ninguém da defesa ali */
  const segundaBola = (g: Atleta): boolean => {
    const d = leva!, l = g.l, q = d.quem; if (!q || d.sai || d.i.falta || (caso && (g === q || d.ate - t < 0.6)) || bola.y > E || !saiDoCentro(l, d.x, d.z)) return false;
    const b = bloqueio(g, dist(bola.x, bola.z, l === "h" ? W : 0, MEIO) < 30, Math.sign(d.z - MEIO) || 1, () => true); if (b === false) return true; if (b) { b.v.seg = sobraPra(b.o, b.v.px, b.v.py, b.v.pz, b.v.t + b.v.dur); return true; }
    const [o, n] = pertoDe(outro(l), g.x, g.z); if (o && n < 4.5 && !noSolo(o) && bote(o, g, 0.3, 0.8)) { (fase as {sobra?: boolean}).sobra = true; return true; }
    // ninguém na frente dele: o toque curto que um zagueiro corta e afasta
    const p = comoPerde(g, 1, (_o, x, z) => dist(x, z, d.x, d.z) / PRESSA); if (!p || (p.jeito !== "corte" && p.jeito !== "errado")) return false;
    entrega(g, p); const {v} = fase as {v: Voo}; if (v.para === p.quem) v.seg = sobraPra(p.quem, v.px, v.py, v.pz, v.t + v.dur); return true;
  };
  /** antes de um lance do outro time, quem está livre não entrega a bola: toca para um companheiro marcado, e é o marcador quem a toma dele. custo:
   *  quanto falta para o lance se o a tem em (x, z), T segundos depois do toque; cabe: o mais que se aceita. null: nenhum a tempo */
  const aoMarcado = (g: Atleta, custo: (o: Atleta, x: number, z: number, T: number) => number, cabe: number): Omit<Voo, "de" | "x" | "y" | "z" | "t"> | null => {
    const l = g.l, imp = linha(l) + 0.4, deles = time(outro(l)).filter(o => o.s !== "G" && !noSolo(o)); let m: {r: Atleta; px: number; pz: number; T: number; nota: number} | null = null;
    for (const r of time(l)) {
      const n0 = dist(r.x, r.z, bola.x, bola.z); if (r === g || r.s === "G" || noSolo(r) || n0 < 5 || n0 > 26 || avanco(l, r.x) > imp) continue;
      const [px, pz] = depois(r, arma() + 0.17 + n0 / PRESSA, mix(r.x, bola.x, 0.12), mix(r.z, bola.z, 0.12)), n = dist(px, pz, bola.x, bola.z) || 1, ux = (px - bola.x) / n, uz = (pz - bola.z) / n, T = Math.max(0.28, 0.17 + n / PRESSA, demora(r, px, pz) - arma()); if (T > 1.3 || n > MUITO) continue;
      // ninguém no caminho, e o marcador chega nele pouco depois da bola
      let o: Atleta | null = null, c = 9, livre = true; for (const e of deles) { const k = (e.x - bola.x) * ux + (e.z - bola.z) * uz; if (k > 1 && k < n - 2.2 && Math.abs((e.x - bola.x) * uz - (e.z - bola.z) * ux) < 1.5) livre = false; const s = demora(e, px, pz); if (s < c) { c = s; o = e; } }
      if (!o || !livre || c > arma() + T + 0.3) continue; const nota = custo(o, px, pz, Math.max(T, c - arma()) + 0.45) + sorte() * 0.2; if (nota < cabe && (!m || nota < m.nota)) m = {r, px, pz, T, nota};
    }
    return m && {tipo: "passe", para: m.r, px: m.px, py: RB, pz: m.pz, dur: m.T, alto: 0};
  };
  /** o que g faz com a bola, na deixa */
  const encaminha = (g: Atleta) => {
    const d = leva!, l = d.i.l, livre = d.livre; if (d.pronta != null) return conduz(g, t + 0.3);
    if (livre) { mira(d, g); if (g.l === l && g.s !== "G" && (g === d.quem || (livre.escritor.comeca(g.id) && avanco(l, g.x) > 54 && livre.com !== g.id))) return levaLivre(d, g); livre.com = null; }
    if (d.sai && ataca(g)) return;
    // a falta é longe daqui: em vez de levar a bola até lá, ele lança para quem está na frente
    if (g === d.quem && d.marca && !caso && !d.sai && dist(bola.x, bola.z, d.x, d.z) > 30) { const o = time(l).filter(o => o.s !== "G" && o !== g).sort((a, b) => demora(a, d.x, d.z) - demora(b, d.x, d.z))[0]; if (o && demora(o, d.x, d.z) < demora(g, d.x, d.z) - 1) d.quem = o; }
    const q = d.quem; if (!q) return conduz(g, t + 0.3); if (g.l === l && segundaBola(g)) return;
    const perto = dist(bola.x, bola.z, d.x, d.z) < 5;
    // a falta de um cartão: assim que quem a faz chega em quem está com a bola (numa lesão, só em quem se machuca)
    if (caso) {
      // (com a bola no meio do ataque, ela não volta para quem ia sofrer a falta: quem a tem é que a sofre)
      if (d.marca && caso.tipo !== "les" && g.l === l && g !== q && g.s !== "G" && saiDoCentro(l, d.x, d.z) && demora(d.marca, bola.x, bola.z) < Math.max(2.4, d.ate - t + 0.8)) d.quem = g;
      const c = caso, m = d.marca, vale = g.l === l && (c.tipo !== "les" || g === c.o); if (!m && g === d.quem) return conduz(g, t + 0.3);
      if (m && vale && (demora(m, bola.x, bola.z) < 0.85 || d.ate - t < 0.9) && !(c.volta && naAreaDe(m.l, g.x, g.z, 0.6) && d.ate - t > 0.9)) { const jeito = c.jeito === "carrinho" || c.jeito === "tranco" ? c.jeito : "chegada"; if (bote(m, g, jeito === "carrinho" ? 0.42 : 0.32, Math.max(0.8, d.ate - t), jeito)) { c.faz = m; return; } return conduz(g, t); }
    }
    // a falta: no lugar certo ou, sem tempo para chegar lá, onde ele está
    // (a de um pênalti, só dentro da área; o batedor não é quem a sofre)
    const vale = !d.i.falta || naAreaDe(outro(l), bola.x, bola.z, -0.6);
    if (!caso && vale && d.marca && !d.sai && g.l === l && ((g === q && perto) || (d.ate - t < 1.2 && !(d.i.falta && g.id === d.i.id && d.ate - t > -2)))) {
      const m = time(outro(l)).filter(o => o.s !== "G").sort((a, b) => demora(a, bola.x, bola.z) - demora(b, bola.x, bola.z))[0], pisa = !!d.i.falta && sorte() < 0.45;
      if (m && pisa && bote(m, g, 0.42, Math.max(0.75, d.ate - t - 0.1), "carrinho")) { d.marca = m; return; }
      if (m && bote(m, g, 0.28, Math.max(0.75, d.ate - t - 0.1, 0.75 + (t - d.ate) * 0.8))) { d.marca = m; return; }
      // (ele vem de trás, e não passa à frente da bola: derruba quem a leva por ali mesmo)
      if (m && t > d.ate - 0.3 && (bote(m, g, 0.28, 1.1, "chegada") || bote(m, g, 0.28, 1.1, "tranco"))) { d.marca = m; return; } return conduz(g, t);
    }
    if (g === q) {
      // cedo demais, ou com os companheiros longe: em vez de esperar parado, ele toca e vai para o lugar
      if (peca && !caso && !d.i.parada && t < d.ate) { const r = faltaPro(d, d.x, d.z); if (r > 1.5) { const v = maisUm(d, g, r); if (v) { contas.passes++; return manda(g, v); } } }
      // (longe do lugar da falta, com alguém em cima: ele não atravessa o campo com a bola, toca, e quem a recebe segue)
      if (!perto && !caso && d.i.parada && !d.i.falta && dist(bola.x, bola.z, d.x, d.z) > 13 && pertoDe(outro(l), bola.x, bola.z)[1] < 4) { const v = maisUm(d, g, 9); if (v) { d.quem = v.para; contas.passes++; return manda(g, v); } }
      if (!perto) return conduz(g, t); if (!d.marca) d.pronta = t; return conduz(g, t + 0.3);
    }
    if (g.l === l) {
      // espera ele chegar perto, com a bola no pé
      const meio = d.sai ? null : peloMeio(d, g); if (meio) { contas.passes++; return manda(g, meio); }
      // ninguém no meio do caminho: ele leva a bola um pouco, e o time sobe
      if (peca && !caso && !d.sai && g.s !== "G" && dist(bola.x, bola.z, d.x, d.z) > MUITO + 4 && (d.levou ?? 0) < (t < d.ate + ATRASO ? 0.6 : 0) && pertoDe(outro(l), g.x, g.z)[1] > (d.ate - t > 1.2 ? 2.2 : 4)) { d.levou = (d.levou ?? 0) + 0.3; return conduz(g, t + 0.3); }
      // (quem está impedido volta antes de ela sair)
      if (impedido(q) && (d.volta ?? 0) < 1.8) { d.volta = (d.volta ?? 0) + 0.3; const v = livre || d.i.parada ? null : maisUm(d, g, Math.max(3, d.ate - t)); if (v) { contas.passes++; return manda(g, v); } return conduz(g, t + 0.3); }
      const w = passeDaDeixa(d, bola.x, bola.z, arma()), vale = peca && !caso && !d.i.parada && !livre, hora = vale ? faltaPro(d, w.px, w.pz) : d.ate - t, cedo = vale ? hora - arma() - w.dur - 0.2 : Math.min(atraso(w, bola.x, bola.z) - 0.2, hora - arma() - w.dur - 0.1);
      if (vale && cedo > 0.5 && t < d.ate) { const v = maisUm(d, g, hora); if (v) { contas.passes++; return manda(g, v); } }
      if (cedo > 0.12 && (t < d.ate + ATRASO || !peca || caso || d.sai) && pertoDe(outro(l), g.x, g.z)[1] > 1.8) return conduz(g, t + Math.min(cedo, 0.4) * 0.5);
      // ainda assim longe demais para um passe: mais um toque, por perto
      if (peca && !caso && dist(bola.x, bola.z, w.px, w.pz) > (d.sai ? 44 : MUITO + 3)) { const v = maisUm(d, g, Math.max(hora, 4.5)) ?? (dist(bola.x, bola.z, w.px, w.pz) > DE_LONGE ? maisUm(d, g, Math.max(hora, 4.5), -6) : null); if (v) { contas.passes++; return manda(g, v); } }
      const r = caso || (d.extra ?? 0) > 5 ? null : aoMeio(d, bola.x, bola.z); if (r && r !== g) { d.extra = (d.extra ?? 0) + 1; contas.passes++; const [px, pz] = aoAlcance(r, r.x, r.z, bola.x, bola.z, arma()), n = dist(px, pz, bola.x, bola.z); return manda(g, {tipo: "lanca", para: r, px, pz, ...voa(n, tempoDaBola(n, demora(r, px, pz) - arma(), TENSA))}); }
      // e um lançamento de um lado ao outro do campo, só em último caso: quem estiver um pouco à frente (ou, uma vez, ao lado) serve de ponte; sem ninguém, ele a conduz enquanto o time sobe
      if ((peca || caso) && !d.sai && dist(bola.x, bola.z, w.px, w.pz) > LONGE_DEMAIS) {
        const D = dist(bola.x, bola.z, d.x, d.z), falta = (o: Atleta) => dist(o.x, o.z, d.x, d.z), serve = (menos: number) => time(l).filter(o => { const n = dist(o.x, o.z, bola.x, bola.z); return o.s !== "G" && o !== g && o !== q && !noSolo(o) && !impedido(o) && n > 7 && n < 38 && falta(o) < D - menos; }).sort((a, b) => falta(a) - falta(b))[0];
        const ponte = (d.pontes ?? 0) > 2 ? null : serve(6) ?? (d.lado ? null : serve(-5));
        if (ponte) {
          if (falta(ponte) >= D - 6) d.lado = true; d.pontes = (d.pontes ?? 0) + 1; contas.passes++; const [px, pz] = aoAlcance(ponte, ponte.x, ponte.z, bola.x, bola.z, arma()), n = dist(px, pz, bola.x, bola.z), T = demora(ponte, px, pz) - arma();
          return manda(g, {tipo: n > LONGO ? "lanca" : "passe", para: ponte, px, pz, ...(n > LONGO ? voa(n, tempoDaBola(n, T, TENSA)) : {py: RB, dur: Math.max(lim(0.17 + n / PRESSA, 0.28, 1.4), T), alto: 0})});
        }
        if (g.s !== "G" && (d.sobe ?? 0) < 1.8 && pertoDe(outro(l), g.x, g.z)[1] > 2.2) { d.sobe = (d.sobe ?? 0) + 0.3; return conduz(g, t + 0.3); }
      }
      return manda(g, w);
    }
    // a bola é do outro time: ele a perde, do jeito mais natural que não atrase o lance
    const [ap, da] = pertoDe(l, g.x, g.z); if (ap && da < 3.8 && bote(ap, g, 0.3, 0.75)) { perda = "desarme"; return; }
    const ateLa = (o: Atleta, x: number, z: number, T: number) => { const resto = dist(x, z, d.x, d.z); return T + (o === q ? resto / 6.5 : 0.3 + resto / PRESSA + Math.max(0, demora(q, d.x, d.z) - arma() - T - resto / PRESSA - 0.3)) + (d.sai ? Math.max(0, avanco(l, x) - avanco(l, bola.x) - 8) * 0.06 : 0); }, perdida = comoPerde(g, caso ? 1 : lim(1 - (d.ate - t - 2) / 2.6), caso || d.sai ? (o, x, z, T) => 1.7 * ateLa(o, x, z, T) : ateLa);
    // (se quem vem tomá-la chega quase tão depressa, ele segue com ela até o bote)
    // (com tempo de sobra, dá para esperar mais por quem vem)
    const sobra = peca && !caso ? lim((d.ate - t - (d.sai ? 3.2 : 2.4)) / 1.6) : 0, Tb = da / 11 + 0.3, espera = !!ap && (da > 3.4 || sobra > 0) && Tb < (caso || d.sai ? 1 : 1.5) + 0.9 * sobra && (!(caso || d.sai) || d.ate - t > 2.4) && g.s !== "G" && t - (d.espera ?? t) < 0.7 + 1.2 * sobra && ateLa(ap, mix(ap.x, bola.x, 0.6), mix(ap.z, bola.z, 0.6), Tb) < (perdida ? arma() + perdida.nota + 0.25 + 1.2 * sobra : 99);
    if (espera) { d.espera ??= t; return conduz(g, t + 0.1); }
    if (da > 3.8 && (d.toques ?? 0) < (sobra > 0.3 ? 3 : 2)) { const resta = d.ate - t - arma(), w = aoMarcado(g, ateLa, /* (antes de um escanteio, a bola ainda tem de sair do campo) */ d.sai ? resta - praSair(d, d.x, d.z) : Math.max(resta + FOLGA, perdida ? perdida.nota + 0.3 + sobra : 0)); if (w) { d.toques = (d.toques ?? 0) + 1; contas.passes++; return manda(g, w); } }
    // ninguém por perto, e com tempo: ele ainda toca para um companheiro
    if (sobra > 0.4 && da > 4.5 && (d.toques ?? 0) < 3) { const w = planoDoPasse(g, false, bola.x, bola.z, arma()); if (w?.para?.l === g.l && w.tipo === "passe") { d.toques = (d.toques ?? 0) + 1; return manda(g, w); } }
    if (perdida) return entrega(g, perdida);
    // ninguém à mão: ele ainda anda um pouco com ela, e quem vem tomá-la chega; no fim do tempo, a bola sai errada
    if (d.ate - t > 1.5 + dist(bola.x, bola.z, d.x, d.z) / PRESSA) return conduz(g, t + 0.2);
    let m: {o: Atleta; px: number; pz: number; T: number; nota: number} | null = null;
    for (const o of time(l)) if (o.s !== "G") {
      const n0 = dist(o.x, o.z, bola.x, bola.z); if (n0 > (d.ate - t < 1 ? 36 : MUITO)) continue;
      const alvo = o === q ? [d.x, d.z] : [mix(o.x, bola.x, 0.35), mix(o.z, bola.z, 0.35)], T0 = lim(0.17 + n0 / PRESSA, 0.28, 1.6), [px, pz] = depois(o, arma() + T0, alvo[0], alvo[1]), n = dist(px, pz, bola.x, bola.z), T = Math.max(lim(0.17 + n / PRESSA, 0.28, 1.7), demora(o, px, pz) - arma()), vira = Math.abs(giro(Math.atan2(px - bola.x, pz - bola.z) - g.dir)), resto = dist(px, pz, d.x, d.z);
      const nota = T + (o === q ? resto / 6.5 : 0.3 + resto / PRESSA + Math.max(0, demora(q, d.x, d.z) - arma() - T - resto / PRESSA - 0.3)) + 0.35 * suave((vira - 1) / 1.6) + (d.sai ? Math.max(0, avanco(l, px) - avanco(l, bola.x) - 8) * 0.06 : 0); if (!m || nota < m.nota) m = {o, px, pz, T, nota};
    }
    if (!m) return conduz(g, t + 0.2); perda = "direto";
    const n = dist(m.px, m.pz, bola.x, bola.z), alta = n > 27, T = alta ? tempoDaBola(n, demora(m.o, m.px, m.pz) - arma(), TENSA) : m.T; m.o.ax = m.px; m.o.az = m.pz; manda(g, {tipo: alta ? "lanca" : "passe", para: m.o, px: m.px, pz: m.pz, ...(alta ? voa(n, T) : {py: RB, dur: T, alto: 0})});
  };
  // a bola que já estava no ar vai para um adversário de quem começa a cena: quem chega antes a ela, no caminho
  const corta = (v: Voo) => {
    const d = leva!, a = v.voa ? v.arco ?? arcoDe(dist(v.x, v.z, v.px, v.pz) || 1, v.dur, v.y, v.py, RB, GRAV * E) : null, perde = v.tipo === "rebote" ? 1.4 : v.alto <= 1 && v.tipo !== "chute" ? ROLA : 0, resta = v.t + v.dur - t, F = (u: number) => perde ? (1 - Math.exp(-perde * u)) / (1 - Math.exp(-perde * v.dur)) : u / v.dur;
    for (let s = perde || a ? 0.24 : resta; s <= resta + 1e-6; s += 0.06) {
      // (pelo alto, só onde ela já desceu até o peito dele)
      const [ka, y] = a ? noArco(a, t + s - v.t) : [0, RB]; if (a && y > 1.4 * E) continue; const k = F(t + s - v.t), [x, z] = a ? noCaminhoDela(v, ka) : [mix(v.x, v.px, k), mix(v.z, v.pz, k)], o = time(d.i.l).filter(o => o.s !== "G").sort((a, b) => demora(a, x, z) - demora(b, x, z))[0]; if (!o || demora(o, x, z) > s + 0.03) continue;
      if (v.para) { solta(v.para); if (v.para.acao && v.para.acao.tipo !== "defesa") v.para.acao = null; v.pra = v.para; } contas.cortes++; perda = "antecipa";
      // com efeito, ela continua de onde está, e a curva acaba no pé de quem a corta
      if (a) { Object.assign(v, {para: o, reta: v.reta ?? {px: v.px, pz: v.pz}, arco: a, px: x, py: y, pz: z, dur: t + s - v.t, seg: undefined, visto: false}); partiu(v); return; }
      const k0 = lim((t - v.t) / v.dur), k1 = lim((t - v.t) / (t + s - v.t)), curva = v.curva && k1 < 0.96 ? v.curva * k0 * (1 - k0) / (k1 * (1 - k1) || 1) : 0;
      Object.assign(v, {para: o, px: x, pz: z, dur: t + s - v.t, curva, seg: undefined, visto: false}); partiu(v); return;
    }
  };
  /** antes de um escanteio (ou de um lateral): por onde o time ataca, do lado da cobrança, com quem, e o desvio que se quer */
  const prepara = (d: Leva, dele: Atleta | null | undefined) => {
    const {l, parada} = d.i, esc = parada === "esc", lado = Math.sign(d.z - MEIO) || 1, jeito: Desvio = esc ? (["cruzamento", "cabeca", "defesa", "defesa", "chute"] as const)[Math.floor(sorte() * 5)] : sorte() < 0.6 ? "cruzamento" : "cabeca", aberto = jeito === "cruzamento" || jeito === "cabeca", u = esc ? aberto ? entre(82, 88) : entre(78, 84) : avanco(l, d.x);
    d.sai = {lado, jeito, cobra: d.i.id}; d.x = l === "h" ? u : W - u; d.z = MEIO + lado * (!esc ? H / 2 - entre(4.5, 7) : aberto ? entre(16, 22) : entre(6, 12)); if (d.i.id != null) d.onde.delete(d.i.id);
    // quem cobra ataca por ali; ou um companheiro que já está com a bola, ou bem mais perto
    const custo = (g: Atleta) => demora(g, d.x, d.z) - (g === dele ? 0.6 : 0) - (fase && "dono" in fase && fase.dono === g ? 0.5 : 0) + (g.s === "D" ? 0.3 : 0);
    d.quem = time(l).filter(g => g.s !== "G").sort((a, b) => custo(a) - custo(b))[0] ?? null; d.marca = time(outro(l)).filter(g => g.s !== "G").sort((a, b) => demora(a, d.x, d.z) - demora(b, d.x, d.z))[0] ?? null;
  };
  /** o jogo vai, em até dur segundos, para o começo da cena de um lance: a bola chega a quem a começa, no lugar dele, e os outros da
   *  cena correm para perto dos seus; na bola parada, ela sai do campo ou há a falta */
  const levaAte = (i: Inicio, dur: number, dupla?: {quem: Atleta; marca: Atleta | null}, p: Lance | null = null, livre: Livre | null = null) => {
    // (com a jogada por nascer, o começo do roteiro não vale: só o time que ataca)
    if (i.parada) livre = null; if (livre) i = {l: livre.escritor.l, id: null, bola: [bola.x, bola.z], parada: null, gente: []};
    if (fase?.tipo === "lance") retoma(peca!); peca = p; feito = arrumou = espera = false;
    pen = null; const [ix, iz] = i.falta ?? i.bola, [x, z] = [lim(ix, 1.5, W - 1.5), lim(iz, 1.5, H - 1.5)], onde = new Map(i.gente.map(g => [g.id, [lim(g.x, 2, W - 2), lim(g.y, 2, H - 2)] as [number, number]])), falta = i.parada === "fal" || i.parada === "pen";
    // (a deixa de um pênalti vai até a falta; o resto do tempo é da cobrança)
    if (i.falta) dur = Math.max(Math.min(dur, 1.8), dur - PENALTI_MS / 1000);
    ideia = null; leva = {i, x, z, quem: null, marca: null, ate: t + dur, onde, pronta: null, sai: null, desvio: null, t, corre: 1, vem: null}; for (const g of gente.values()) g.arranca = 0;
    const antes = (l: Lado) => time(l).filter(g => g.s !== "G").sort((a, b) => demora(a, x, z) - demora(b, x, z))[0] ?? null, dele = i.id != null ? gente.get(i.id) : null;
    if (dupla) Object.assign(leva, dupla); else if (i.parada === "esc" || i.parada === "lat") prepara(leva, dele); else if (falta) { leva.quem = (i.falta ? time(i.l).filter(g => g.s !== "G" && g !== dele).sort((a, b) => demora(a, x, z) - demora(b, x, z))[0] : null) ?? antes(i.l); leva.marca = antes(outro(i.l)); } else leva.quem = dele && dele.marca !== "vm" ? dele : antes(i.l);
    if (livre) { leva.livre = livre; mira(leva, fase && "dono" in fase ? fase.dono : null); }
    const f = fase; if (!f || apito) return;
    // o campo é grande: com a bola longe de onde ela tem de chegar (ou com o outro time), a jogada passa um pouco mais depressa
    { const deles = "dono" in f ? f.dono.l !== i.l : f.tipo !== "voo" || f.v.para?.l !== i.l, precisa = i.parada === "esc" ? 0.6 + praSair(leva, bola.x, bola.z) : Math.max(0.6 + noAr(dist(bola.x, bola.z, leva.x, leva.z), true), leva.quem ? demora(leva.quem, leva.x, leva.z) - (deles ? 1.1 : 0) : 0);
      leva.corre = lim(((deles ? 1.7 : 0.6) + precisa) / dur, 1, i.parada === "esc" ? 1.35 : 1.25); leva.ate = t + dur * leva.corre - 0.1 * (leva.corre - 1); }
    // na saída e no tiro de meta, quem ainda corre até a bola chega a ela antes; o goleiro que se jogou se levanta primeiro
    const vem = f.tipo === "saida" && dist(f.dono.x, f.dono.z, bola.x, bola.z) > 1.6 * E ? demora(f.dono, bola.x - frente(f.dono.l) * 1.1 * E, bola.z) : 0;
    const cai = f.tipo === "saida" && f.dono.acao?.tipo === "defesa" ? f.dono.acao.t + LEVANTA - t : 0;
    if (f.tipo === "saida" && (vem || cai > 0)) f.ate = Math.min(f.ate, t + Math.max(0.1, vem, cai));
    else if (f.tipo === "pe" || f.tipo === "saida") encaminha(f.dono); else if (f.tipo === "drible") { largaDrible(); solta(f.dono); encaminha(f.dono); }
    else if (f.tipo === "arma") { if (f.v.tipo === "chute" || f.v.t - t > 0.16) { for (const g of gente.values()) if (g.acao?.tipo === "defesa") { firma(g); g.acao = null; } if (f.v.para) solta(f.v.para); encaminha(f.dono); } else if (f.v.para && f.v.para.l !== i.l) corta(f.v); }
    else if (f.tipo === "bote") { if (f.quem.l !== i.l) { solta(f.quem); f.quem.acao = null; encaminha(f.dono); } }
    // (um cruzamento que um zagueiro já vai tirar da área: ele a tira pela linha de fundo, e o escanteio é esse)
    else if (f.tipo === "voo" && i.parada === "esc" && leva.sai && f.v.tipo === "cruza" && f.v.seg && f.v.para && f.v.para.l !== i.l && avanco(i.l, f.v.px) > 84) rebate(f.v.para, "cabeca", 18, 1.3);
    else if (f.tipo === "voo") { if (f.v.para && f.v.tipo !== "chute") { if (f.v.para.l !== i.l) corta(f.v); else if (f.v.seg) { f.v.seg = undefined; f.v.visto = false; } } }
    else if (f.tipo === "maos") f.ate = Math.min(f.ate, t + 0.15);
    else if (f.tipo === "fora") f.ate = Math.min(f.ate, t + 0.15);
  };
  // ---------- um lance do motor, no meio do jogo (lance.ts) ----------
  const golDe = (p: Lance) => !p.rot.fim || p.rot.fim === "gol";
  /** o mais que um lance espera, depois da hora, por quem ainda vem com a bola de longe (s): sem isso, ela voaria até o gol para recuperar o caminho */
  const DEMORA = 10, /* daí em diante, antes de um lance, quem tem a bola não espera mais ninguém */ ATRASO = 5, /* (o motor espera até 11 s) */ FOLGUINHA = 1.8, /* e, com a jogada por nascer, o mais que se espera por uma (s) */ ESPERA_LIVRE = 12.5;
  /** quanto depois de uma chance perdida (s) o jogo segue sem o roteiro */
  const DEPOIS = 1.05;
  /** a bola parada antes de um lance: ela vai para o lugar, quem está nele também, e os outros se ajeitam em volta */
  const arruma = (d: Leva, p: Lance) => {
    const u = t - (d.pronta ?? t), {parada, bola: [x, z]} = d.i; if (parada == null) return;
    const lugar = p.lugares();
    if (u < 0.25) { for (const g of gente.values()) { g.ax = g.x + g.vx * 0.25; g.az = g.z + g.vz * 0.25; g.rapido = 2.2; } return; }
    // quem a câmera não mostra já está chegando
    if (!d.vem) for (const [id, [X, Z]] of lugar) { const g = gente.get(id); if (!g || g.marca === "vm" || aparece(g.x, g.z)) continue; const [x, z] = naBeira(g, X, Z, aparece) ?? [X, Z]; if (dist(x, z, g.x, g.z) > 2) { g.x = x; g.z = z; g.vx = g.vz = g.px = g.pz = 0; g.passos.nova = true; } }
    if (!d.vem) {
      // a que saiu do campo fica lá, e outra é posta no lugar; a da falta rola até ele, num toque
      const n = dist(bola.x, bola.z, x, z), fora = parada === "esc" || parada === "lat" || bola.x < 0 || bola.x > W || bola.z < 0 || bola.z > H; if (!fora) d.vem = {t, x: bola.x, z: bola.z, dur: 0.3 + n / (9 + 0.3 * n)};
      else if (u > 0.6) { d.vem = {t, x, z, dur: 0.01}; bola.x = x; bola.z = z; bola.y = RB; }
    }
    for (const g of gente.values()) {
      const o = lugar.get(g.id); g.arranca = 0; if (g.marca === "vm") continue;
      if (o) { g.ax = o[0]; g.az = o[1]; g.rapido = lim(dist(g.x, g.z, o[0], o[1]) * 1.5 + 1, 2, TIRO); } else { const n = dist(g.ax, g.az, x, z) || 1; if (n < RAIO) { g.ax = x + (g.ax - x) / n * RAIO; g.az = z + (g.az - z) / n * RAIO; } g.rapido = Math.max(g.rapido, dist(g.x, g.z, x, z) < 4 ? 4.6 : 0); }
    }
    if (parada === "lat" && d.vem && p.primeiro != null) { const g = gente.get(p.primeiro); if (g && dist(g.x, g.z, g.ax, g.az) < 0.8 && t > d.vem.t + 0.2) bola.y = p.bola(0)[1]; }
  };
  /** a falta na área: g cai, o árbitro marca o pênalti, e a bola morre ali, do lado da marca */
  const faltaNaArea = (o: Atleta, g: Atleta) => {
    const d = leva!, l = g.l, [mx, mz] = d.i.bola, vira = lim(giro((Math.cos(g.dir) >= 0 ? 0 : Math.PI) - g.dir), -1.2, 1.2), S = Math.sin(g.dir + vira), C = Math.cos(g.dir + vira);
    g.queda = {tipo: "caido", s: t, ate: t + HORA.levanta + 0.5, l: (g.x - o.x) * C - (g.z - o.z) * S >= 0 ? 1 : -1}; g.gira = vira * VIRA; g.drible = null; if (posse !== l) posse = l; desde = t; ultimo = null; ataque = 0;
    const n = dist(mx, mz, bola.x, bola.z) || 1, v = lim(n * 0.5, 0.8, 3) * 1.6; morre((mx - bola.x) / n * v, (mz - bola.z) / n * v); pen = novoPenalti(t, l, [mx, mz], {caiu: g, fez: o, bate: (d.i.id != null && gente.get(d.i.id)) || null, gol: goleiro(outro(l))});
  };
  /** da falta até a cobrança: cada um no seu lugar, e o batedor com a bola (penalti.ts) */
  const noPenalti = (p: Penalti, d: Leva, q: Lance) => {
    const u = t - p.t, cena = q.lugares(), g = p.bate; if (g && (!gente.has(g.id) || g.marca === "vm")) p.bate = null;
    // quem a câmera não mostra já está chegando
    if (u > 0.9 && !d.vem) { d.vem = {t: 1e9, x: bola.x, z: bola.z, dur: 1}; const la = p.lugar ??= todosOsLugares(p.l, gente.values(), cena); for (const o of gente.values()) { const lugar = o === g ? [bola.x - frente(p.l) * 2, bola.z] : la.get(o.id); if (!lugar || o.marca === "vm" || aparece(o.x, o.z) || (o !== g && dist(o.x, o.z, lugar[0], lugar[1]) < 24)) continue; const [x, z] = naBeira(o, lugar[0], lugar[1], aparece) ?? lugar; if (dist(x, z, o.x, o.z) > 2) { o.x = x; o.z = z; o.vx = o.vz = o.px = o.pz = 0; o.passos.nova = true; } } }
    arrumaPenalti(p, t, gente.values(), bola, juiz, cena, TIRO); if (!g || !d.vem) return;
    if (p.maos == null) {
      if (u > HORA.busca + 0.4 && dist(g.x, g.z, bola.x, bola.z) < 0.72 * E && Math.hypot(g.vx, g.vz) < 2) { p.maos = t + 0.34; g.acao = {tipo: "segura", t, ate: t + 99}; }
      // ele não chega: outra bola já está na marca
      else if (u > 7.5) { p.maos = -1; p.pos = t + 0.34; }
    } else if (p.pos == null && t > p.maos + 0.5 && u > 4.4 && dist(g.x, g.z, p.marca[0] - frente(p.l) * 0.56, p.marca[1]) < 0.22 && Math.hypot(g.vx, g.vz) < 0.7 && Math.abs(giro(g.dir - Math.atan2(frente(p.l), 0))) < 0.5) { p.pos = t + 0.38; const o = p.lugar?.get(g.id); p.costas = !o || dist(o[0], o[1], g.x, g.z) < 4.4; }
    if (p.pos != null && t > p.pos + 0.1 && g.acao?.tipo === "segura") g.acao = null;
  };
  /** na hora da batida, quem ainda não saiu da área (ou, num corte, todos) aparece no lugar dele */
  const esvazia = (p: Lance, todos: boolean) => {
    const la = (pen ??= novoPenalti(-99, p.l, [(p.l === "h" ? W - CAMPINHO.marca : CAMPINHO.marca), MEIO])).lugar ??= todosOsLugares(p.l, gente.values(), p.lugares());
    for (const g of gente.values()) { const o = la.get(g.id); if (!o || p.ator(g.id) >= 0 || g.marca === "vm" || !(todos || naAreaOuMeiaLua(p.l, g.x, g.z))) continue; g.x = g.ax = o[0]; g.z = g.az = o[1]; g.vx = g.vz = g.px = g.pz = g.gira = 0; g.acao = g.queda = null; g.dir = Math.atan2(frente(p.l), 0); solta(g); g.passos.nova = true; }
  };
  /** na cobrança, só o batedor e o goleiro se mexem antes da batida; aí os outros entram na área, atrás da sobra */
  const correPraSobra = (p: Lance) => {
    const bateu = p.rot.toques[0] * p.rot.dur / 1000, [sx, , sz] = p.bola(0.9), f = frente(p.l), X = p.l === "h" ? W : 0;
    for (const g of gente.values()) { if (p.ator(g.id) >= 0 || g.marca === "vm") continue; const i = Math.abs(g.id) % 7, o = pen?.lugar?.get(g.id), u = avanco(p.l, g.x); g.arranca = 0;
      if (p.s < bateu + 0.05 + i * 0.05 || g.s === "G" || u < 74) { if (o && g.s !== "G" && u >= 74 && dist(g.x, g.z, o[0], o[1]) < 3) { g.ax = o[0]; g.az = o[1]; } else { g.ax = g.x + g.vx * 0.2; g.az = g.z + g.vz * 0.2; } g.rapido = 1.4; continue; }
      const a = i * 0.9 + (g.l === p.l ? 0.4 : 0), r = 2.5 + i * 0.9; g.ax = lim(sx - f * Math.abs(Math.cos(a)) * r, Math.min(X - f * 4, X - f * 20), Math.max(X - f * 4, X - f * 20)); g.az = lim(sz + Math.sin(a) * r, MEIO - 19, MEIO + 19); g.rapido = 6; }
  };
  /** durante o lance, quem não está nele: sai do caminho da bola; num gol, comemora com quem marcou, ou para */
  const emVoltaDoLance = (p: Lance) => {
    if (pen && !(p.foi && golDe(p))) return correPraSobra(p);
    const gol = p.foi && golDe(p), autor = gol ? p.rot.atores.find(a => a.papel === "a")?.id : null, fim = autor != null && gente.has(autor) ? p.fica(p.ator(autor)) : null, a = fim && {x: fim[0], z: fim[1]}, por = gol ? [] : [0, 0.25, 0.5, 0.8, 1.1, 1.5, 2].map(s => p.bola(s)); let j = 0;
    for (const g of gente.values()) {
      if (p.ator(g.id) >= 0 || g.marca === "vm") continue; g.arranca = 0;
      if (gol && g.s !== "G") {
        // os companheiros correm para onde ele vai acabar, sem ficar entre ele e a câmera (que o vê do lado de cá, z maior); e ninguém do outro time passa ali
        if (a && g.l === p.l) { const d = dist(g.x, g.z, a.x, a.z) || 1, r = 2.6 + (j++ % 3) * 0.8, ux = (g.x - a.x) / d, uz = Math.min((g.z - a.z) / d, 0.25), n = Math.hypot(ux, uz) || 1, k = uz < (g.z - a.z) / d ? Math.sign(ux || (j % 2 ? 1 : -1)) * Math.sqrt(1 - uz * uz) : ux / n; g.ax = a.x + k * r; g.az = a.z + uz / (k === ux / n ? n : 1) * r; g.rapido = 6.8; }
        else if (a && g.z > a.z + 0.5 && g.z < a.z + 9 && Math.abs(g.x - a.x) < 3.2) { g.ax = a.x + (g.x >= a.x ? 5 : -5); g.az = g.z; g.rapido = 2.6; } else { g.ax = mix(g.x, g.ax, 0.2); g.az = mix(g.z, g.az, 0.2); g.rapido = 1.5; } continue;
      }
      const foge = (x: number, z: number) => { let m: P3 | null = null, n = 4.4; for (const q of por) { const e = dist(x, z, q[0], q[2]); if (e < n) { n = e; m = q; } } return m && [m, n || 1] as const; }, aqui = foge(g.x, g.z), la = foge(g.ax, g.az);
      if (aqui) { const [q, n] = aqui; g.ax = q[0] + (g.x - q[0]) / n * 5.2; g.az = q[2] + (g.z - q[2]) / n * 5.2; g.rapido = 5.6; } else if (la) { const [q, n] = la; g.ax = q[0] + (g.ax - q[0]) / n * 5; g.az = q[2] + (g.az - q[2]) / n * 5; }
    }
  };
  const aparece = (x: number, z: number) => longe(x, z, true) <= 0, posto = (id: Id) => { const g = gente.get(id); return g ? {x: g.x, z: g.z, vx: g.vx, vz: g.vz, dir: g.dir, gira: g.gira, passos: g.passos, mem: memoria(id)} : null; };
  /** o lance pode começar? Com a bola rolando, num toque de quem começa a jogada, se todos chegam a tempo aonde a bola vai; na bola parada,
   *  com ela e todos no lugar. O goleiro que acabou de se jogar se levanta antes. Sem esperar demais */
  const tenta = () => {
    const p = peca, d = leva; if (!p || p.rolando || feito || !fase || caso || aguarda) return;
    const noChao = (p: Lance) => [...gente.values()].some(g => g.acao?.tipo === "defesa" && p.ator(g.id) >= 0);
    if (d?.livre) { const q = cabe(d); if (q && !noChao(q)) { peca = q; return comeca(q); } if (t - d.t < ESPERA_LIVRE) return; } const caido = noChao(p);
    if (d && pen) { if (faltaNoPenalti(pen, t, gente.values())) return; }
    else if (d?.i.parada) {
      if (d.pronta == null) return; const u = t - d.pronta, lugar = p.lugares(), {firmes} = p, falta = (g: Atleta) => { const o = lugar.get(g.id); return !o || (!aparece(g.x, g.z) && !aparece(...o)) ? 0 : dist(g.x, g.z, o[0], o[1]); };
      if (u < 3.4) {
        if (caido) return;
        if (fase.tipo !== "morta" || !d.vem || t < d.vem.t + d.vem.dur) return; const todos = [...gente.values()]; if (!todos.every(g => !firmes.has(g.id) || falta(g) < (g.id === p.primeiro ? 0.5 : 1.2))) return;
        // os outros, se não faltar muito; ou assim que quem toca na bola possa chegar a ela a tempo
        if (!todos.every(g => falta(g) < 2.5)) { if (u < 1.5) return; const [c, m] = p.custo(posto, [bola.x, bola.y, bola.z], aparece); if (c > 1.5 || m > 3) return; }
      }
    } else if (d) {
      // (passada a hora, ainda espera um pouco pelo passe que já vai para quem começa, ou por alguém que esteja muito longe do lugar dele)
      const tarde = Math.max(0, t - d.ate), dele = !!d.quem && (fase.tipo === "pe" ? fase.dono === d.quem : (fase.tipo === "voo" || fase.tipo === "arma") && fase.v.para === d.quem);
      if (fase.tipo !== "pe" || fase.r.t !== t || (d.quem && fase.dono !== d.quem)) { if (tarde < DEMORA + (dele ? FOLGUINHA : 0)) return; }
      else { const [c, m] = p.custo(posto, [bola.x, bola.y, bola.z], aparece); espera = caido || c > 1.5 + tarde * 0.5 || m > 4 + tarde * 0.5; if (espera && tarde < DEMORA + (m > 6 ? FOLGUINHA : 0)) return; }
    }
    comeca(p);
  };
  const comeca = (p: Lance, ja = false) => {
    if (!ja) for (const g of gente.values()) if (g.acao?.tipo === "defesa" && p.ator(g.id) >= 0) firma(g);
    if (/^pen/.test(p.rot.jogada)) { if (ja) { p.prepara(); pen = null; } esvazia(p, ja); } else pen = null;
    const i = leva?.i; if (i?.parada && dist(bola.x, bola.z, ...i.bola) > 0.3) [bola.x, bola.z] = i.bola;
    // com um corte, todos já aparecem no lugar deles no roteiro
    if (ja) { p.prepara(); p.comeca(() => null, p.bola(), () => true); } else p.comeca(posto, [bola.x, bola.y, bola.z], aparece); feito = false; if (posse !== p.l) { posse = p.l; desde = t; } leva = null; ataque = 0; ultimo = null; chute[p.l] = null;
    for (const g of gente.values()) { g.arranca = 0; g.drible = null; if (p.ator(g.id) >= 0) { g.acao = null; g.queda = null; g.toque = null; solta(g); } else if (!g.queda) { solta(g); if (g.acao?.tipo !== "defesa") g.acao = null; } } fase = {tipo: "lance"}; corre(1e-4); rola(0);
  };
  /** o que cada um traz do lance, para quem desenha (a última postura) */
  const saiu = new Map<Id, Sai>();
  /** a chance se perdeu, e o jogo segue de onde todos estão: com o goleiro, com quem chega antes na bola que sobrou, ou no tiro de meta */
  const retoma = (p: Lance) => {
    const {rot} = p, l = p.l, o = outro(l), gl = goleiro(o), [x0, , z0] = p.bola(-0.05), [x1, , z1] = p.bola(), vx = (x1 - x0) / 0.05, vz = (z1 - z0) / 0.05; saiu.clear();
    for (const g of gente.values()) { const i = p.ator(g.id); if (i < 0) continue; const m = p.sai(i); saiu.set(g.id, m); Object.assign(g, {x: m.x, z: m.z, vx: m.vx, vz: m.vz, dir: m.dir, gira: 0, passos: m.passos, acao: null, queda: m.queda && {...m.queda, s: t + m.queda.s, ate: t + m.queda.ate}}); solta(g); if (m.defesa) g.acao = {tipo: "defesa", t: t + m.defesa.t, plano: m.defesa.plano, ini: t + m.defesa.ini}; }
    // a finalização dela já foi vista (a de um pênalti não entra na conta: quadroVivo)
    feito = true; pen = null; if (vistos && rot.ch != null) { vistos[l][0]++; if (rot.fim !== "fora" && rot.fim !== "trave") vistos[l][1]++; } posse = o; desde = t; ultimo = null; ataque = 0; chute[l] = null; vooAntes = null; rapido = {l: o, ate: chute[o] !== null && sorte() < 0.6 ? t + 6.5 : -1};
    if (rot.segura && gl) { gl.acao = {tipo: "segura", t, ate: t + 0.9}; fase = {tipo: "maos", dono: gl, ate: t + 0.9}; return; }
    if (bola.x < 0.1 || bola.x > W - 0.1 || bola.z < 0 || bola.z > H) { meta = o; fase = {tipo: "fora", ate: t + 0.25, l: o}; return; }
    sobrou(vx, vz);
  };
  /** a bola solta, a (vx, vz) unidades por segundo: rola até onde o primeiro a chega. Quem finalizou e os dele demoram um pouco mais a reagir:
   *  o motor deixa a bola com o outro time */
  const sobrou = (vx: number, vz: number) => {
    const v = Math.hypot(vx, vz), em = (T: number): [number, number] => { const k = (1 - Math.exp(-1.4 * T)) / 1.4; return [lim(bola.x + vx * k, 1, W - 1), lim(bola.z + vz * k, 1, H - 1)]; }, todos = [...time("h"), ...time("a")].filter(g => !noSolo(g) && g.acao?.tipo !== "defesa" && (g.s !== "G" || naAreaDe(g.l, bola.x, bola.z)));
    for (let T = 0.3; T < 4; T += 0.1) { const [px, pz] = em(T), chega = (g: Atleta) => demora(g, px, pz) + (g.l === posse ? 0 : 1.1), g = todos.filter(g => chega(g) <= T).sort((a, b) => chega(a) - chega(b))[0]; if (!g) continue;
      if (posse !== g.l) { posse = g.l; desde = t; } fase = {tipo: "voo", v: {tipo: "rebote", de: null, para: g, x: bola.x, y: bola.y, z: bola.z, px: v ? px : bola.x, py: RB, pz: v ? pz : bola.z, t, dur: T, alto: 0}}; g.ax = px; g.az = pz; partiu(fase.v); return; }
    busca();
  };
  /** um toque na tela: a chance acaba já */
  const pulaLance = () => { const p = peca; if (!p || golDe(p) || feito) return; if (!p.rolando) comeca(p); p.anda(Math.max(0, p.tGol + DEPOIS - p.s)); rola(0); if (!feito) retoma(p); };
  // ---------- um cartão ou uma lesão: a falta, a queda, o árbitro e a bola que volta a rolar ----------
  // quem faz a falta vai para onde estará quem a sofre, já com a bola (ou a caminho dele), ou quem está com ela ali perto; antes disso,
  // para o lugar combinado
  const noCaminho = (d: Leva, dono: Atleta | null): [number, number] => { const m = d.marca!; if (!dono || dono.l !== d.i.l || (dono !== d.quem && (caso!.tipo === "les" || dist(m.x, m.z, dono.x, dono.z) > 9))) return [d.x + frente(d.i.l) * 1.2, d.z]; if (fase?.tipo === "voo") return [fase.v.px + frente(d.i.l) * 1.5, fase.v.pz]; const s = lim(demora(m, dono.x, dono.z), 0, 1); return [dono.x + dono.vx * s, dono.z + dono.vz * s]; };
  /** acontece um caso (null: acaba já o que está em curso). Com falta, o jogo vai até o encontro dos dois, em até tempos.falta segundos */
  const ocorre = (q: CasoNoCampo | null, tempos: TemposDoCaso = {falta: 2.8, cartao: 1.9, fim: 1.3}) => {
    if (!q && !caso && parada?.tipo === "fal") return; acaba(); const o = q ? gente.get(q.id) : null; if (!q || !o || !fase) return; const {jeito} = q, les = q.tipo === "les", dono = "dono" in fase ? fase.dono : fase.tipo === "voo" ? fase.v.para : null;
    const c: Caso = {...q, o, faz: null, cai: null, l: les && jeito === "sozinho" ? posse : les ? o.l : outro(o.l), t0: t, ate: t + tempos.falta, parou: null, cartao: tempos.cartao, fim: tempos.fim, x: o.x, z: o.z, lado: 1, longe: 1.9, bate: null, bola: null, vem: null, barreira: null, cobra: null, apito: null, livre: null}; caso = c; leva = null; if (c.volta === "meta") c.l = o.l;
    if (jeito === "sozinho" || jeito === "reclama") return;
    if (jeito === "simula" || jeito === "cera") levaAte({l: o.l, id: o.id, bola: o.s === "G" ? [o.l === "h" ? 8 : W - 8, o.z] : [lim(o.x + frente(o.l) * 4, 8, W - 8), lim(o.z, 6, H - 6)], parada: null, gente: []}, tempos.falta - 0.2, {quem: o, marca: null});
    else {
      // com quem e onde: o encontro que sai mais cedo. O goleiro só faz falta perto da área dele
      const L = c.l, voa = fase.tipo === "voo" ? fase.v : null, [cx, cz] = voa ? [voa.px, voa.pz] : [bola.x, bola.z], chega = voa ? Math.max(0, voa.t + voa.dur - t) : 0; let m: {v: Atleta; a: Atleta; x: number; z: number; nota: number} | null = null;
      for (const v of les ? [o] : time(L)) if (v.s !== "G" || les) for (const a of les ? time(outro(o.l)).filter(g => g.s !== "G") : [o]) for (const k of [0.1, 0.4, 0.7]) {
        // (com a bola no ar, quem a espera está onde ela cai)
        const la = v === dono && voa; let x = lim(mix(la ? cx : v.x, a.x, k), 4, W - 4), z = lim(mix(la ? cz : v.z, a.z, k), 4, H - 4); if (a.s === "G") x = a.l === "h" ? Math.min(x, 19) : Math.max(x, W - 19); if (!les) [x, z] = foraDaArea(a.l, x, z, 2);
        const bolaLa = chega + (v === dono ? voa ? 0.15 + dist(cx, cz, x, z) / CONDUZ : 0 : (dono?.l === L ? 0.45 : 1.6) + 0.15 + dist(cx, cz, x, z) / PRESSA), nota = Math.max(demora(v, x, z), demora(a, x, z), bolaLa) + bolaLa * 0.2 + (v !== dono && dono?.l === L && saiDoCentro(L, x, z) ? 1.6 : 0); if (!m || nota < m.nota) m = {v, a, x, z, nota};
      }
      if (m) levaAte({l: L, id: m.v.id, bola: [m.x, m.z], parada: "fal", gente: []}, tempos.falta - 0.2, {quem: m.v, marca: m.a});
    }
    if (leva) { const d = leva as Leva; c.ate = d.ate + 0.2; c.x = d.x; c.z = d.z; }
  };
  /** o jogo para: na falta de c.faz em g; ou onde estiver, se ela não saiu a tempo */
  const para = (c: Caso, g: Atleta | null = null) => {
    const {o, jeito} = c, les = c.tipo === "les", falta = jeito === "carrinho" || jeito === "chegada" || jeito === "tranco"; c.parou = t;
    // sem a bola: cai quem está ao lado dele
    if (!g && falta) { const [v, d] = pertoDe(outro(o.l), o.x, o.z); if (v && d < 2.4) g = v; }
    c.cai = les ? o : jeito === "simula" ? o : g; const k = c.cai, f = c.faz;
    if (k) {
      // ele se deita de lado para a câmera, se não tiver de virar muito
      const vira = lim(giro((Math.cos(k.dir) >= 0 ? 0 : Math.PI) - k.dir), -1.2, 1.2), S = Math.sin(k.dir + vira), C = Math.cos(k.dir + vira), dx = f ? k.x - f.x : -C, dz = f ? k.z - f.z : S; k.queda = {tipo: les ? "dor" : "caido", s: t, ate: t + (les ? c.cartao + c.fim : jeito === "simula" ? 1.5 : Math.min(3.1, c.cartao + 0.6)), l: dx * C - dz * S >= 0 ? 1 : -1}; k.gira = vira * VIRA;
      if (f && jeito === "tranco") { const d = Math.hypot(dx, dz) || 1; k.vx += dx / d * 0.9; k.vz += dz / d * 0.9; }
    }
    // a bola perde a força; quem fazia hora ficou com ela no pé
    const vb = Math.hypot(bvx, bvz), q = jeito === "cera" ? 0 : Math.min(1, 9 * E / (vb || 1)); leva = null; const x0 = bola.x, z0 = bola.z; if (f && k) { const s = sorte() < 0.5 ? 1 : -1, r = Math.atan2(k.x - f.x, k.z - f.z), V = (c.volta ? 3.6 : 4.4) * E, vai = (s: number): [number, number] => [Math.sin(r + s * 0.9) * V, Math.cos(r + s * 0.9) * V], [a, b] = vai(s); morre(...(c.volta && naAreaDe(o.l, x0 + a / 1.6, z0 + b / 1.6, 0.8) ? vai(-s) : [a, b] as [number, number])); } else morre(bvx * q, bvz * q); if (k) solta(k);
    if (posse !== c.l) { posse = c.l; desde = t; ataque = 0; } c.x = o.x; c.z = o.z;
    // o árbitro para do lado de onde vem; com quem caiu no meio, um pouco mais longe
    const lado = Math.sign(juiz.x - o.x) || 1; c.lado = o.x + lado * 3.5 > W - 1 || o.x + lado * 3.5 < 1 ? -lado : lado; if (k && k !== o && (k.x - o.x) * c.lado > 0 && Math.abs(k.x - o.x) < 2.6 && Math.abs(k.z - o.z) < 1.6) c.longe = 3;
    // de onde a falta vai ser cobrada: de onde ela foi, ou a bola parou ali perto; nunca de dentro da área de quem a fez
    if (c.volta && fase?.tipo === "morta") {
      const fora = bola.x < 0 || bola.x > W || bola.z < 0 || bola.z > H, px = x0 + fase.vx / 1.6, pz = z0 + fase.vz / 1.6, lugar: [number, number] = c.volta === "meta" ? [o.l === "h" ? 5 : W - 5, MEIO + (bola.z < MEIO ? -5 : 5)] : k && !f ? [k.x, k.z] : fora ? [o.x, o.z] : [px, pz];
      c.bola = c.volta === "meta" ? lugar : foraDaArea(o.l, lim(lugar[0], 1.5, W - 1.5), lim(lugar[1], 1.5, H - 1.5), 0.6); if (!fora && dist(px, pz, ...c.bola) < 2.6 && !naAreaDe(o.l, px, pz, 0.3) && px > 1 && px < W - 1 && pz > 1 && pz < H - 1) c.bola = [px, pz];
    }
  };
  /** o jogo parou para a cobrança: o batedor, a barreira e o resto dos dois times, e quem devolve a bola que ficou longe */
  const naCobranca = (c: Caso) => {
    const u = t - c.parou!, [x, z] = c.bola!, L = c.l, f = frente(L), gx = L === "h" ? W : 0, D = dist(x, z, gx, MEIO) || 1, ux = (gx - x) / D, uz = (MEIO - z) / D, mostra = u < c.cartao + 0.3, preso = (g: Atleta) => g === c.o || g === c.cai || g === c.faz, meta = c.volta === "meta";
    // o tiro de meta é do goleiro; se ele foi expulso, e o outro ainda vem do banco, de quem está mais perto
    if (c.bate && (!gente.has(c.bate.id) || c.bate.marca === "vm")) c.bate = null; const gol = meta ? goleiro(L) : null;
    if (u > 0.3) c.bate ??= gol && demora(gol, x, z) < 3 ? gol : time(L).filter(g => g !== c.cai && g !== c.o && (g.s !== "G" || dist(g.x, g.z, x, z) < 12)).sort((a, b) => demora(a, x, z) + (a.s === "D" ? 0.6 : 0) - demora(b, x, z) - (b.s === "D" ? 0.6 : 0))[0] ?? null;
    // a barreira: os mais perto dela, a 9,15 m, entre a bola e o gol
    const bx = x + ux * RAIO, bz = z + uz * RAIO; if (u > 0.7 && !c.barreira) c.barreira = meta || D > 34 ? [] : time(outro(L)).filter(g => g.s !== "G" && g !== c.o && g !== c.faz).sort((a, b) => dist(a.x, a.z, bx, bz) - dist(b.x, b.z, bx, bz)).slice(0, D < 26 && Math.abs(z - MEIO) < 18 ? 4 : 2).sort((a, b) => (a.z - b.z) * ux - (a.x - b.x) * uz);
    // a bola parou longe: quem está mais perto a devolve, com um toque (a que saiu do campo vem de fora)
    if (!c.vem && u > 1 && fase?.tipo === "morta" && dist(bola.x, bola.z, x, z) > 0.5) {
      const fora = bola.x < 0 || bola.x > W || bola.z < 0 || bola.z > H; if (fora) { bola.z = z > MEIO ? H + 1.5 : -1.5; bola.y = RB; for (const k of [5, 10, 15, 20]) { bola.x = lim(x - f * k, 2, W - 2); if (longe(bola.x, bola.z) > 0) break; } }
      const v = Math.hypot(fase.vx, fase.vz); if (v < 0.7 || u > 2.2 || fora) {
        fase.vx = fase.vz = 0; const n = dist(bola.x, bola.z, x, z), dur = 0.45 + n / mix(6, 17, suave(n / 25)), r = fora ? null : [...gente.values()].filter(g => !preso(g) && g.marca !== "vm" && !(g === c.bate && n > 7)).sort((a, b) => demora(a, bola.x, bola.z) - demora(b, bola.x, bola.z))[0];
        if (r) { const ax = (x - bola.x) / n, az = (z - bola.z) / n, quando = t + Math.max(0.5, demora(r, bola.x - ax * BATIDA * r.e, bola.z - az * BATIDA * r.e) + 0.1); bate(r, quando, peDe(r, bola.x, bola.z, ax, az), bola.x, bola.z, ax, az, {tipo: "passe", alto: 0}, n); c.vem = {t: quando, x: bola.x, z: bola.z, dur}; }
        else c.vem = {t, x: bola.x, z: bola.z, dur};
      }
    }
    let opcao: Atleta | null = null, od = 1e9; for (const g of time(L)) if (g !== c.bate && g.s !== "G" && !preso(g)) { const d = dist(g.x, g.z, x - f * 1, z + (z > MEIO ? -8 : 8)); if (d < od) { od = d; opcao = g; } }
    for (const g of gente.values()) {
      g.arranca = 0; if (g.marca === "vm") { if (dist(g.x, g.z, x, z) < 4) g.ax = x + (g.x >= x ? 5 : -5); continue; }
      if (g === c.o && c.jeito === "reclama" && u < c.cartao) { const d = dist(juiz.x, juiz.z, g.x, g.z) || 1; g.ax = juiz.x + (g.x - juiz.x) / d * 2; g.az = juiz.z + (g.z - juiz.z) / d * 2; g.rapido = 5.4; continue; }
      if (mostra && preso(g) && g !== c.bate) { g.ax = g.x + g.vx * 0.2; g.az = g.z + g.vz * 0.2; g.rapido = 1.6; continue; }
      const i = c.barreira ? c.barreira.indexOf(g) : -1; g.rapido = Math.min(4.6, Math.max(2, dist(g.x, g.z, g.ax, g.az) / 1.5));
      if (g === c.bate) { const [rx, rz] = meta || D > 40 ? [f, 0] : [ux, uz]; g.ax = x - rx * ATRAS * E - rz * 0.7; g.az = z - rz * ATRAS * E + rx * 0.7; g.rapido = 5.6; }
      else if (i >= 0) { const k = (i - (c.barreira!.length - 1) / 2) * 0.92; g.ax = bx - uz * k; g.az = bz + ux * k; g.rapido = 6.6; }
      else if (g.l !== L) {
        // longe da bola; e fora da área de quem cobra, se é dela que a bola sai
        const d = dist(g.ax, g.az, x, z) || 1, perto = dist(g.x, g.z, x, z), de = Math.atan2(g.z - z, g.x - x), volta = giro(Math.atan2(g.az - z, g.ax - x) - de);
        // quem está perto dela sai já, pelo caminho mais curto; e quem vai para o outro lado dá a volta, sem passar por ela
        if (perto < RAIO - 0.2) { g.ax = x + Math.cos(de) * (RAIO + 0.6); g.az = z + Math.sin(de) * (RAIO + 0.6); } else if (perto < RAIO * 1.7 && Math.abs(volta) > 0.8) { const a = de + Math.sign(volta) * 0.7; g.ax = x + Math.cos(a) * (RAIO + 1); g.az = z + Math.sin(a) * (RAIO + 1); }
        else if (d < RAIO) { g.ax = x + (g.ax - x) / d * RAIO; g.az = z + (g.az - z) / d * RAIO; if (g.az < 1 || g.az > H - 1) { g.az = lim(g.az, 1, H - 1); g.ax = x + f * Math.sqrt(Math.max(0, RAIO * RAIO - (g.az - z) ** 2)); } }
        if (g.s !== "G" && naAreaDe(L, x, z)) [g.ax, g.az] = foraDaArea(L, g.ax, g.az, 1); if (perto < RAIO) g.rapido = Math.max(g.rapido, 5.2);
      } else if (g === opcao) { g.ax = x - f * 1; g.az = lim(z + (z > MEIO ? -8 : 8), 2, H - 2); }
      else if (g.s !== "G" || dist(g.ax, g.az, x, z) < 5) {
        // com o gol perto, os atacantes e dois meias esperam a bola na área
        if (!meta && D < 44 && g.s === "A") g.ax = L === "h" ? Math.max(g.ax, Math.min(W - 10, linha(L) - 0.6)) : Math.min(g.ax, Math.max(10, W - linha(L) + 0.6));
        const d = dist(g.ax, g.az, x, z) || 1; if (d < 5) { g.ax = x + (g.ax - x) / d * 5; g.az = z + (g.az - z) / d * 5; }
      }
      // enquanto o cartão está na tela, ninguém chega perto deles nem fica entre eles e a câmera
      if (mostra) {
        const dx = g.ax - c.o.x, dz = g.az - c.o.z, d = Math.hypot(dx, dz) || 1, ex = g.x - c.o.x, naFrente = (z: number) => { const u = (z - c.o.z) * (trocou ? -1 : 1); return u > 0.5 && u < 14; }, espera = g === c.bate ? 2.2 : Math.min(RODA, 3.4); if (d < espera) { g.ax = c.o.x + dx / d * espera; g.az = c.o.z + dz / d * espera; }
        if ((naFrente(g.az) && Math.abs(g.ax - c.o.x) < 5) || (naFrente(g.z) && Math.abs(ex) < 6.5)) { g.ax = c.o.x + (ex >= 0 ? 7.5 : -7.5); g.rapido = Math.max(g.rapido, 3.6); }
      }
    }
  };
  /** já se pode bater a falta: assim que todos estiverem prontos (ou em até dur segundos) */
  const cobra = (dur: number) => { const c = caso; if (c?.volta && c.parou != null && c.cobra == null) { c.cobra = t; c.fim = dur; } };
  // o árbitro autoriza e, logo depois, ele bate (quem fez a falta pode ainda estar indo para longe)
  const cobranca = (c: Caso) => {
    const g = c.bate; if (fase?.tipo === "voo") { caso = null; return; } if (fase?.tipo !== "morta" || !c.bola || c.cobra == null) return;
    if (c.tipo === "vm" && !gente.has(c.o.id)) c.livre ??= t; const s = t - c.cobra, saiu = c.tipo !== "vm" || c.livre != null, [x, z] = c.bola, parada = dist(bola.x, bola.z, x, z) < 0.55, pronto = saiu && parada && !!g && !longe(x, z, "dentro") && !longe(g.x, g.z, "dentro") && dist(g.x, g.z, g.ax, g.az) < 0.7 && Math.hypot(g.vx, g.vz) < 1.4 && ![...gente.values()].some(o => { const d = dist(o.x, o.z, x, z), dele = o === c.o || o === c.cai || o === c.faz; return (o.l !== c.l && o.marca !== "vm" && d < (dele ? 5.5 : RAIO - 1.1)) || (o !== g && d < (dele ? 1.5 : 2)) || (c.barreira?.includes(o) && dist(o.x, o.z, o.ax, o.az) > 1.2); });
    if (c.apito == null) { if ((pronto && t - (c.livre ?? c.cobra) > 0.7) || s > c.fim - 1.9) c.apito = t; return; }  // (e com a câmera já lá)
    if (!g || dist(g.x, g.z, x, z) > 4) return recomeca(c); posse = c.l; desde = t; ultimo = null; ataque = 0; batendo(c, g);
  };
  /** a cobrança: direto para o gol, se o motor contou um chute; na área, de longe dele; ou curta (e lá na frente, no tiro de meta) */
  const batendo = (c: Caso, g: Atleta) => {
    const l = c.l, gx = l === "h" ? W : 0, D = dist(bola.x, bola.z, gx, MEIO), f = frente(l); if (c.volta === "meta") return tiro(g);
    if (chute[l] !== null && c.volta === "fal" && D < 31) return finaliza(g, true);
    if (D < 42 && avanco(l, bola.x) > 58 && levanta(g, l, D, o => !c.barreira?.includes(o))) return;
    passa(g);
  };
  /** g levanta a bola na área, e um zagueiro (um dos que valem) chega antes e a tira de cabeça. false: ninguém chega */
  const levanta = (g: Atleta, l: Lado, longeDoGol: number | null, vale: (o: Atleta) => boolean) => {
    if (saiNela(g)) return true;
    const f = frente(l), gx = l === "h" ? W : 0, D = longeDoGol ?? 34, px = gx - f * entre(8, 12), pz = MEIO + entre(-6, 6), n = dist(px, pz, bola.x, bola.z), T = Math.max(0.9, minimo(n, 0.34)), o = time(outro(l)).filter(o => o.s !== "G" && vale(o)).sort((a, b) => demora(a, px, pz) - demora(b, px, pz))[0];
    if (!o || demora(o, px, pz) >= T + ARMA + 0.5) return false;
    let cx = px - f * entre(14, 20), cz = lim(pz + entre(9, 15) * (sorte() < 0.5 ? 1 : -1), 4, H - 4); const r = [...time("h"), ...time("a")].filter(q => q.s !== "G" && q !== o && q !== g).sort((a, b) => demora(a, cx, cz) - demora(b, cx, cz))[0]; let d2 = 0.9;
    // (se quem está mais perto não chega a tempo, ela vai mais para o lado dele)
    if (r) for (let k = 0; k < 5; k++) { d2 = Math.max(0.9, demora(r, cx, cz) - T - ARMA); if (d2 < 1.8) break; cx = mix(cx, r.x, 0.35); cz = mix(cz, r.z, 0.35); }
    contas.passes++; contas.cruzamentos++; manda(g, {tipo: "cruza", para: o, px, pz, ...voa(n, T, 1.95 * E), curva: gira(EFEITO.cruza, T), ...(r ? {seg: {tipo: "lanca", de: o, para: r, x: px, y: 1.95 * E, z: pz, px: cx, py: RB, pz: cz, t: 0, dur: d2, alto: 1.2} as Voo} : {})}); const v = (fase as {v: Voo}).v; if (v.seg) v.seg.t = v.t + v.dur; return true;
  };
  // com o jogo parado, cada um anda para o seu lugar, sem chegar perto; quem é o dono do caso espera o árbitro, e quem vai bater se ajeita
  const emVolta = (c: Caso) => {
    if (c.bola) return naCobranca(c); const u = t - c.parou!; c.bate ??= u > c.cartao + 0.2 ? time(c.l).filter(g => g !== c.cai && g !== c.o && (g.s !== "G" || dist(g.x, g.z, bola.x, bola.z) < 12)).sort((a, b) => dist(a.x, a.z, bola.x, bola.z) - dist(b.x, b.z, bola.x, bola.z))[0] ?? null : null;
    for (const g of gente.values()) {
      g.arranca = 0;
      if (g === c.o && c.jeito === "reclama" && u < c.cartao) { const d = dist(juiz.x, juiz.z, g.x, g.z) || 1; g.ax = juiz.x + (g.x - juiz.x) / d * 2; g.az = juiz.z + (g.z - juiz.z) / d * 2; g.rapido = 5.4; continue; }
      if (g === c.o || g === c.cai || g === c.faz) { g.ax = g.x + g.vx * 0.2; g.az = g.z + g.vz * 0.2; g.rapido = 1.6; continue; }
      if (g === c.bate) { g.ax = bola.x - frente(g.l) * 1.1 * E; g.az = bola.z; g.rapido = TROTE; continue; }
      g.rapido = Math.min(g.rapido, g.s === "G" ? 3 : 2); const dx = g.ax - c.o.x, dz = g.az - c.o.z, d = Math.hypot(dx, dz) || 1; if (d < RODA) { g.ax = c.o.x + dx / d * RODA; g.az = c.o.z + dz / d * RODA; }
      // e ninguém fica entre a câmera e eles
      const ex = g.x - c.o.x; if (g.z > c.o.z + 0.5 && g.z < c.o.z + 14 && Math.abs(ex) < 6.5) { g.ax = c.o.x + (ex >= 0 ? 7.5 : -7.5); g.rapido = Math.max(g.rapido, 3.6); }
    }
  };
  /** a bola volta a rolar, com quem está mais perto dela */
  const recomeca = (c: Caso) => {
    caso = null; const g = (c.bate && gente.has(c.bate.id) ? c.bate : null) ?? pertoDe(c.l, bola.x, bola.z)[0]; if (!g) return; const f = frente(c.l); if (posse !== c.l) desde = t; posse = c.l;
    // a que tinha saído do campo fica lá: outra é posta onde o jogo parou
    if (bola.x < 0 || bola.x > W || bola.z < 0 || bola.z > H) { bola.x = lim(c.x - f, 2, W - 2); bola.z = lim(c.z, 2, H - 2); bola.y = RB; } ultimo = null; ataque = 0;
    for (const o of gente.values()) if (o.queda && o !== c.o) o.queda.ate = Math.min(o.queda.ate, Math.max(t, o.queda.s) + 0.8);
    fase = {tipo: "saida", dono: g, ate: t + Math.max(0.12, demora(g, bola.x - f * 1.1 * E, bola.z) - 0.15), atras: false};
  };
  /** um lance avisado durante uma falta comum: ele espera a cobrança, com os adversários longe dela */
  let aguarda: (() => void) | null = null;
  // um toque na tela, ou outro lance: o caso em curso acaba já
  const acaba = () => { if (aguarda) aguarda = peca = null; encerra(); const c = caso; if (!c) return; if (c.parou == null && fase?.tipo !== "bote") { caso = null; leva = null; return; } if (c.bola && fase?.tipo !== "morta") { caso = null; return; } if (c.parou == null) para(c, (fase as {dono: Atleta}).dono); if (c.cai?.queda && c.cai === c.o) c.cai.queda.ate = Math.min(c.cai.queda.ate, t + 0.8); recomeca(c); };
  const vigia = () => {
    const c = caso; if (!c) return; if (c.parou != null) { if (c.bola) cobranca(c); else if (t >= c.parou + c.cartao + c.fim - 0.2) recomeca(c); return; }
    const u = t - c.t0, tem = fase?.tipo === "pe" && fase.dono === c.o && bola.y < 2 * RB; if (fase?.tipo === "bote" && c.faz) return;
    // (a bola já vai para quem sofre a falta, ou acabou de chegar: mais um instante)
    const quase = !!leva?.marca && c.faz == null && t < c.ate + 0.8 && ((fase?.tipo === "voo" && fase.v.para === leva.quem && fase.v.t + fase.v.dur - t < 0.6) || fase?.tipo === "bote" || (fase?.tipo === "pe" && fase.dono.l === c.l && dist(leva.marca.x, leva.marca.z, bola.x, bola.z) < 7));
    if ((t >= c.ate && !quase) || (c.jeito === "sozinho" && u > 0.5 && c.o.acao?.tipo !== "defesa" && (u > 1.4 || Math.hypot(c.o.vx, c.o.vz) > 2)) || (c.jeito === "reclama" && u > 0.6 && dist(c.o.x, c.o.z, juiz.x, juiz.z) < 15) || (c.jeito === "simula" && tem && u > 0.5 && Math.hypot(c.o.vx, c.o.vz) > 2.5) || (c.jeito === "cera" && tem && u > 0.7) || (c.jeito === "cera" && fase?.tipo === "maos" && fase.dono === c.o)) para(c);
  };
  // a deixa está pronta: quem começa a cena tem a bola, no lugar dela
  const chegou = () => { const d = leva; if (d && !d.livre && d.pronta == null && !d.i.parada && fase?.tipo === "pe" && fase.dono === d.quem && dist(bola.x, bola.z, d.x, d.z) < 4) d.pronta = t; };
  // ---------- o que se ouve ----------
  // só olha o que a jogada acabou de fazer, sem mudar nem sortear nada: a tela esvazia a lista (barulhos) a cada quadro
  const barulhos: Barulho[] = []; let vooAntes: Voo | null = null, faseAntes: Fase | null = null, parouAntes = false, autorizou = false, marcou = false;
  const barulho = (tipo: Barulho["tipo"], forca = 1, l?: Lado) => { if (barulhos.length > 11) barulhos.shift(); barulhos.push({tipo, forca, ...(l ? {l} : {})}); };
  const escuta = () => {
    const v = fase?.tipo === "voo" && t >= fase.v.t ? fase.v : null, foiChute = vooAntes?.tipo === "chute" ? vooAntes : null, l = foiChute?.de?.l;
    if (v && v !== vooAntes) {
      const vel = dist(v.x, v.z, v.px, v.pz) / (v.dur || 1);
      if (foiChute) { barulho("luva"); barulho("quase", 0.8, l); }  // o goleiro espalma
      else if (v.tipo === "chute" || (v.tipo === "tiro" && v.jeito === "forte")) barulho("chute", lim((vel - 10) / 20));
      // a bola que só segue rolando (escapa) não foi tocada por ninguém
      else if (v.tipo !== "rebote" || !vooAntes || v.de !== vooAntes.de) barulho("toque", lim((vel - 5) / 25));
      vooAntes = v;
    }
    if (fase !== faseAntes && foiChute && fase?.tipo === "maos") { barulho("luva"); barulho("quase", 0.5, l); }
    if (fase !== faseAntes && foiChute && fase?.tipo === "fora") barulho("quase", 1, l);
    if (fase !== faseAntes && fase?.tipo !== "voo" && fase?.tipo !== "arma") vooAntes = null; faseAntes = fase;
    // o árbitro para o jogo, e depois autoriza a cobrança; na deixa de uma falta ou de um pênalti, marca
    const parou = caso?.parou != null; if (parou && !parouAntes) barulho("falta"); parouAntes = parou;
    const deu = caso?.apito != null; if (deu && !autorizou) barulho("autoriza"); autorizou = deu;
    const falta = !caso && leva?.pronta != null && (leva.i.parada === "fal" || leva.i.parada === "pen"); if (falta && !marcou) barulho("falta"); marcou = falta;
  };
  /** o quadro do motor. corte: todos já aparecem no lugar */
  const quadro = (q: QuadroVivo, corte: boolean) => {
    trocou = !!q.virado;
    const vem = new Set<Id>(), novos: Atleta[] = [], foram: Atleta[] = [];
    for (const n of q.jog) {
      vem.add(n.id); let g = gente.get(n.id); const tt = q.tatica[n.id] ?? {com: [n.x, n.y] as [number, number], sem: [n.x, n.y] as [number, number]};
      if (g && (g.s === "G") !== (n.s === "G")) { foram.push(g); gente.delete(n.id); const {x, z} = g; g = undefined; novos.push(entra(n, x, z)); g = gente.get(n.id)!; }
      if (!g) { g = corte ? entra(n, n.x, n.y) : entra(n, W / 2 + (novos.length + 1) * (trocou ? -1.2 : 1.2), trocou ? H - 0.8 : 0.8); novos.push(g); }
      g.s = n.s; g.marca = n.marca ?? ""; g.com = tt.com; g.sem = tt.sem;
      if (corte) { g.x = g.ax = n.x; g.z = g.az = n.y; g.vx = g.vz = g.px = g.pz = 0; g.gira = 0; g.acao = null; g.toque = null; g.queda = null; g.drible = null; g.embora = undefined; solta(g); g.passos.nova = true; g.arranca = 0; g.dir = Math.atan2(frente(n.l), 0); }
    }
    for (const g of [...gente.values()]) if (!vem.has(g.id)) { gente.delete(g.id); foram.push(g); }
    quer = q.posse; sugerido = q.bola.dono; nivel = q.nivel; estilo.h = estiloDe(q.est.h); estilo.a = estiloDe(q.est.a);
    for (const l of ["h", "a"] as const) { const [f, a] = q.chutes[l], [f0, a0] = vistos?.[l] ?? [f, a]; if (corte) chute[l] = null; else if (f > f0) chute[l] = !!chute[l] || a > a0; }
    vistos = {h: [...q.chutes.h], a: [...q.chutes.a]};
    if (corte) { leva = null; caso = null; peca = aguarda = null; pen = null; parada = null; barulhos.length = 0; } else if (feito && fase?.tipo !== "lance") peca = null;
    if (corte || !fase) {
      for (const g of gente.values()) { g.acao = null; solta(g); }
      posse = q.posse; desde = t; ataque = 0; ultimo = null; ideia = null; bola.y = RB; fase = null; meio = apito = false; meta = null;
      const dono = (q.bola.dono != null && gente.get(q.bola.dono)) || pertoDe(q.posse, q.bola.x, q.bola.y)[0];
      if (dono && q.lance[0] === "s") { bola.x = q.bola.x; bola.z = q.bola.y; fase = {tipo: "saida", dono, ate: t + 0.9, atras: true}; meio = apito = true; deu = dono; meioAte = t + 4; dono.dir = Math.atan2(bola.x - dono.x, bola.z - dono.z); }
      else if (dono) { [bola.x, bola.z] = noPe(dono); segura(dono, t + 0.35); }
    } else if ("dono" in fase && !gente.has(fase.dono.id)) busca();
    lance = q.lance; return {novos, foram};
  };
  const entra = (n: NoCampo, x: number, z: number): Atleta => { const g: Atleta = {id: n.id, l: n.l, s: n.s, marca: "", com: [n.x, n.y], sem: [n.x, n.y], x, z, vx: 0, vz: 0, px: 0, pz: 0, lx: 0, lz: 0, dir: Math.atan2(frente(n.l), 0), gira: 0, e: E * altura(n.id), passos: criarPassada(n.id), hora: null, toque: null, prox: null, ax: x, az: z, rapido: TROTE, arranca: 0, acao: null, queda: null, drible: null}; gente.set(n.id, g); return g; };
  return {gente, bola, contas, juiz, quadro, defesa, barulhos, ocorre, cobra, pulaLance, saiu,
    /** p: o lance que vem aí, já em preparo */
    levaAte(i: Inicio, dur: number, p: Lance | null = null, livre: Livre | null = null) {
      if (parada?.tipo === "fal" && fase?.tipo === "morta" && !caso) { peca = p; feito = false; aguarda = () => levaAte(i, dur, undefined, p, livre); return; }
      acaba(); levaAte(i, dur, undefined, p, livre);
    },
    /** o lance p já está acontecendo há s segundos: todos aparecem no lugar deles */
    jaNoLance(p: Lance, s: number) { acaba(); peca = p; comeca(p, true); p.anda(s); },
    /** o lance a caminho, ou acontecendo; na: ele está acontecendo; feito: já acabou, e o jogo segue */
    get peca() { return peca; }, get noLance(): Lance | null { return fase?.tipo === "lance" ? peca : null; }, get feito() { return feito; },
    /** anda dt segundos, em passos curtos */
    passo(dt: number) {
      const L = leva?.livre; if (L) buscaJogada(L, proximo(L), k => vivoEm(k as Toque & {x: number; z: number}), poupa ? 1.8 : Infinity);
      // (a cena é preparada aos poucos, e não no quadro em que o lance chega: esse já tem o minuto do motor e a montagem do roteiro)
      if (peca && !arrumou && leva && (!L || t - leva.t > ESPERA_LIVRE - 2) && (!poupa || (leva.quadros = (leva.quadros ?? 0) + 1) > 2) && peca.prepara(poupa ? 1.5 : Infinity)) { arrumou = true; const {quem, marca, onde, i, sai} = leva, q = peca.primeiro; for (const [id, p] of peca.lugares()) if (onde.has(id)) onde.set(id, p);
        // quem vai cobrar o escanteio (ou o lateral) já fica por ali
        if (sai && q != null && q !== quem?.id && q !== marca?.id && gente.get(q)?.s !== "G") { const f = frente(i.l), [x, z] = i.bola; onde.set(q, [x - f * (i.parada === "esc" ? 9 : 4), z + (z > MEIO ? -9 : 9)]); } }
      const n = Math.max(1, Math.ceil(dt / 0.0175)), h = dt / n; for (let i = 0; i < n; i++) { t += h; sobra += h * ((posse === "h" ? 1 : 0) - (quer === "h" ? 1 : 0)); const x = bola.x, z = bola.z; alvos(); corre(h); rola(h); bvx = (bola.x - x) / h; bvz = (bola.z - z) / h; chegou(); vigia(); vigiaParada(); if (aguarda && !parada && fase?.tipo !== "arma") { const f = aguarda; aguarda = null; f(); } tenta(); escuta(); }
      if (meio && (t > meioAte || dist(bola.x, bola.z, W / 2, MEIO) > CAMPINHO.raio || (fase?.tipo === "pe" && fase.dono !== deu))) meio = false; },
    /** a bola ainda está no círculo central, à espera da saída (ou no primeiro passe) */
    get noMeio() { return meio; },
    /** o cartão ou a lesão em curso (null: nenhum) */
    get caso(): Readonly<Caso> | null { return caso; },
    /** a bola está saindo do campo, para uma cobrança */
    get saindo() { return fase?.tipo === "voo" && !!(fase.v.sai ?? fase.v.seg?.sai); },
    /** o pênalti, da falta até a bola parar (null: nenhum) */
    get penalti(): Readonly<Penalti> | null { return pen && (leva || fase?.tipo === "lance") ? pen : null; },
    /** a bola parada no meio do jogo (null: nenhuma) */
    get parada(): Readonly<Parada> | null { return parada; },
    /** a deixa (null: nenhuma): a cena já pode abrir? Na bola parada, qual é, quando já dá para dizer */
    get deixa(): {pronta: boolean; aviso: Inicio["parada"]} | null { return aguarda ? {pronta: false, aviso: null} : !leva || caso ? null : {pronta: !pen && leva.pronta != null && (!leva.i.parada || t - leva.pronta > 0.4), aviso: leva.pronta != null ? leva.i.parada : !leva.i.falta && leva.ate - t < (leva.sai ? 0.2 : 0.55) ? leva.i.parada : null}; },
    /** antes de um escanteio ou de um lateral: quem desviou a bola, como e onde (null: ainda não) */
    get desvio(): Leva["desvio"] { return leva?.desvio && t >= leva.desvio.t ? leva.desvio : null; },
    /** o ritmo da jogada, na deixa: 1, ou um pouco mais quando a bola tem muito campo pela frente */
    get pressa() { return leva && leva.pronta == null ? mix(1, leva.corre, suave((t - leva.t) / 0.3)) : 1; },
    get tempo() { return t; }, get posse() { return posse; },
    /** a procura de uma jogada para o lance que vem (null: nenhuma); e a linha do impedimento de quem ataca para l */
    get livre(): Readonly<Livre> | null { return leva?.livre ?? null; }, linha: (l: Lado) => linha(l),
    /** como a bola mudou de time da última vez (perda.ts) */
    get perda() { return perda; },
    /** a jogada que o time com a bola está tentando (ideia.ts; null: nenhuma) */
    get ideia(): Readonly<Ideia<Atleta>> | null { return ideia; }, get lance() { return lance; },
    /** a bola está perto do gol (ou a caminho dele): para a câmera */
    get perigo() { return !!(pen && leva) || (fase?.tipo === "lance" && avanco(posse, bola.x) > 58) || (chute[posse] !== null && avanco(posse, bola.x) > 62) || (fase?.tipo === "voo" && fase.v.tipo === "chute") || fase?.tipo === "fora" || fase?.tipo === "maos"; },
    /** no ar ou rolando (ou já no movimento de quem vai lançar), quanto a bola tem de caminho até quem a recebe: para a câmera */
    get vai() { return fase?.tipo === "lance" ? peca!.vai : (fase?.tipo === "voo" || fase?.tipo === "arma") && fase.v.para ? dist(fase.v.x, fase.v.z, fase.v.px, fase.v.pz) : 0; },
    /** onde a bola estará daqui a s segundos, pelo que se sabe agora: para a câmera ir com ela, e não atrás dela */
    preve(s: number): [x: number, z: number] {
      if (fase?.tipo === "lance") { const [x, , z] = peca!.bola(s); return [lim(x, 0, W), lim(z, 0, H)]; }
      if (fase?.tipo === "voo" || fase?.tipo === "arma") {
        let v = fase.v; if (t + s < v.t) { const {r} = fase as {r: Rolo}, k = lim((t + s - r.t) / (r.ate - r.t || 1)); return [mix(r.x, r.px, k), mix(r.z, r.pz, k)]; }
        while (v.seg && t + s > v.t + v.dur) v = v.seg; const k = lim((t + s - v.t) / v.dur); if (v.arco) { const [x, z] = noCaminhoDela(v, noArco(v.arco, Math.min(v.dur, t + s - v.t))[0]); return [lim(x, 0, W), lim(z, 0, H)]; } return [lim(mix(v.x, v.px, k), 0, W), lim(mix(v.z, v.pz, k), 0, H)];
      }
      if (fase?.tipo === "pe" || fase?.tipo === "bote" || fase?.tipo === "drible") { const g = fase.dono; return [lim(bola.x + g.vx * s * 0.8, 0, W), lim(bola.z + g.vz * s * 0.8, 0, H)]; }
      return [lim(bola.x, 0, W), lim(bola.z, 0, H)];
    },
    get fase() { return fase?.tipo ?? null; },
    /** quem está com a bola: até ela sair do pé, quem vai passar; no ar, quem vai receber */
    get dono(): Atleta | null { if (fase?.tipo === "lance") { const {dono} = peca!; return dono == null ? null : gente.get(dono) ?? null; } return !fase || fase.tipo === "fora" || fase.tipo === "morta" ? null : fase.tipo === "voo" ? fase.v.para : fase.dono; }
  };
}
export type JogoDoCampo = ReturnType<typeof criarJogo>;
