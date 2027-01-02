// Partida ao vivo: o relógio minuto a minuto, as pausas, a comemoração do gol, a disputa de pênaltis, o apito final e as
// trocas do técnico, sem timers nem tela. Saiu de apps/web/src/ui/vivo.js e dos toques do jogo ao vivo (acoes.js, voltar.js)
// com o mesmo comportamento. A tela guarda o estado dela (AoVivo, que não vai para o jogo salvo), chama passo() a cada disparo
// do relógio dela (de msPorMinuto em msPorMinuto) e redesenha conforme o que ele devolve. O motor não lê relógio: quem chama
// passa agora (ms, de um relógio que só anda para a frente), para a comemoração do gol.
import {fe, rendeFolego} from "./engine/nucleo.ts";
import {SUB, banco, contar, ficarSem, intervalo, papel, podeTrocar, trocaPermitida, trocar} from "./engine/partida.ts";
import {candidatosGol, goleirosNoBanco, idxLado, improvisadoAuto, improvisarGoleiro, linhaLivre, saiParaGoleiro, semGoleiro, trocarPorGoleiro} from "./engine/goleiro.ts";
import {iniciarPerna, ladoDe, minhaPartida, pendente, rodarAte} from "./engine/rodada.ts";
import {concluirPerna} from "./engine/temporada.ts";
import {penaltis} from "./engine/lances.ts";
import {empateCopa} from "./engine/copa.ts";
import {REPLAY_CHANCES, REPLAY_DESLIGADO, REPLAY_MEUS, decidirPenaltis, fecharJogos, proximaVelocidade} from "./comandos.ts";
import {jeitoDoCaso, narracao, registrarNarracao, rodarNarrando, viuJogada, type JeitoDoCaso, type Narrado} from "./narrador.ts";
import {DEIXA_MS, PENALTI_MS, quadroDoCampo, saidaDeBola} from "./campo.ts";
import {REPLAY_GOL} from "./data/base.ts";
import {inicioDaCena, roteiroChance, roteiroCobranca, roteiroGol, roteiroPenaltiPerdido, trechoDoGol, type Inicio, type Onde, type Roteiro, type Trecho} from "./replay.ts";
import {guardarCena} from "./rever.ts";
import {escritorDaChance, escritorDoGol, jogadaVista, zagueiroSobe, type Escritor} from "./escrever.ts";
import type {Escalacao, Id, Indices, Jogador, Jogo, Lado, Partida, PorSetor} from "./tipos.ts";

// ---------- relógio e estado da tela ----------
/** um minuto de jogo, em ms, na velocidade 1x (2x e 4x dividem): todos os jogos da A e da B andam juntos */
export const MIN_MS = 600;
/** jogos sem o seu time (fase da Copa ou playoff da Série B): um minuto a cada 0,15 s */
export const MIN_MS_ASSISTIR = Math.min(MIN_MS, 150);
/** comemoração do gol do seu jogo no painel: o relógio espera */
export const GOL_MS = 2000;
/** disputa de pênaltis ao vivo: uma cobrança a cada tantos minutos do relógio (1,2 s em 1x); a última fica na tela por mais 2 */
export const MIN_COBRANCA = 2;

/** pausa: null (bola rolando), "manual", "intervalo", "lesao" (troca obrigatória) ou "retomar" (jogo reaberto) */
export type Pausa = null | "manual" | "intervalo" | "lesao" | "retomar";
/** o ritmo de tudo o que se vê em campo, na velocidade do jogo: quantos segundos de bola rolando passam em cada segundo de tela. O
 *  campinho, a jogada que o leva até um lance e a cena do lance andam juntos (em 4x só há o campinho) */
export const RITMO_CAMPO = {1: 1.2, 2: 2, 4: 2.8} as const;
export const ritmoDoCampo = (G: Jogo): number => RITMO_CAMPO[(G.vel || 1) as 1 | 2 | 4] ?? RITMO_CAMPO[1];
/** quanto duram na tela ms de bola rolando */
const naTela = (G: Jogo, ms: number) => Math.round(ms / ritmoDoCampo(G));
/** a cena de uma substituição, em 2x, é mais curta */
export const TROCA_2X = 0.72;
/** a cena na tela: o roteiro, quando começou, quanto dura e quanto ela já esperou pelo aparelho (ms). trecho: o replay curto de um gol que
 *  já aconteceu no campinho, só o fim da jogada (dur é a dele) */
export interface CenaNaTela {rot: Roteiro; t0: number; dur: number; atraso?: number; trecho?: Trecho; /** no campinho, quem escreve a jogada a partir do jogo (escrever.ts); sem ele, vale a do roteiro */ escreve?: Escritor}
/** gol em comemoração: até quando (no relógio de quem chama) e o lado que marcou; com replay, o roteiro da cena, quando ela
 *  começou e quanto dura (ms) */
export interface Festa {
  ate: number;
  l: Lado;
  rep?: CenaNaTela;
  /** o lance acontece no próprio campinho, antes do replay (se houver um): o roteiro, quando começou e quanto dura inteiro (acertarLance) */
  campo?: CenaNaTela;
  /** com o lance no campinho: quanto a transição (vinheta) leva para cobrir a tela, e depois para descobri-la (ms) */
  vin?: number;
  /** não é gol: a cena de uma grande chance perdida (ou de um pênalti perdido) */
  chance?: boolean;
  /** a chance foi pulada antes de se resolver: o jogo segue depois de uma transição */
  pulou?: boolean;
  /** antes da cena, o campinho leva a bola até quem a começa */
  deixa?: Deixa;
  /** não é gol: um cartão ou uma lesão, no campinho */
  caso?: Caso;
  /** o seu jogo antes do lance: é o que a tela mostra até a jogada se resolver (partidaNaTela) */
  antes?: Partida;
}
/** a jogada que leva o campinho até o começo da cena: quando começou, quanto dura (ms) e onde ela tem de chegar. A cena abre no
 *  fim dela, ou antes, se a bola já chegou (abrirCena) */
export interface Deixa {t0: number; dur: number; inicio: Inicio; /** o quanto o relógio espera, no máximo, o lance começar no campinho (ms) */ max: number}
export {DEIXA_MS, PENALTI_MS};
/** antes de um escanteio, até isto: o time ataca, e a bola sai num desvio de quem defende */
export const DEIXA_ESC_MS = 4480;
/** com o lance no próprio campinho, depois que a bola entra: a comemoração em campo, até o replay curto ou, sem ele, até a saída de bola; e,
 *  depois de uma chance perdida, até o relógio voltar a andar (o jogo já segue). Em ms de bola rolando (a comemoração: 3 s na tela, em 1x) */
export const LANCE_MS = {festa: 3600, semReplay: 3650, chance: 1500} as const;
/** a transição entre o campinho e o replay curto (e a substituição), nas cores do time: quanto ela leva para cobrir a tela, e o mesmo para
 *  descobri-la. Em ms de bola rolando */
export const VINHETA_MS = 380;
/** o quanto o relógio ainda espera, no máximo, o lance começar no campinho, depois da deixa dele: isto vezes a deixa comum */
const ESPERA_LANCE = 3.3;
/** um cartão ou uma lesão do seu jogo, como acontece no campinho: a jogada vai até a falta (ou a queda), o jogo para, o árbitro chega e
 *  mostra o cartão (ou chama o atendimento), e a bola volta a rolar: depois de um cartão, com a cobrança da falta */
export interface Caso {
  tipo: "am" | "vm" | "les";
  id: Id;
  l: Lado;
  /** vermelho pelo segundo amarelo */
  seg: boolean;
  jeito: JeitoDoCaso;
  /** quando a jogada começou; quando o jogo para, no mais tardar (a tela diz se foi antes: houveCaso); e quando o cartão aparece */
  t0: number;
  falta: number;
  cartao: number;
  /** a tela já disse quando foi (houveCaso) */
  houve?: boolean;
  /** numa expulsão, quando ele começa a deixar o campo (null: não é uma): a cobrança espera por isso; e a tela já disse que ele saiu
   *  (expulsoSaiu) */
  sai: number | null;
  saiu?: boolean;
  /** a partida antes dele: é nela que o lugar da falta é escolhido (quadroNoCaso) */
  antes: Partida;
  /** como o jogo recomeça: a cobrança da falta, um tiro livre (reclamação, simulação, cera) ou o tiro de meta (a cera do goleiro);
   *  null: numa lesão, a bola só volta a rolar */
  volta: Volta | null;
  /** quando a cobrança começou a ser preparada (null: ainda não); o relógio só anda quando ela é batida (cobrouCaso) */
  cobra: number | null;
}
export type Volta = "fal" | "livre" | "meta";
/** o nome da cobrança, na tarja do campinho */
export const COBRANCAS: Record<Volta, string> = {fal: "Cobrança de falta", livre: "Tiro livre", meta: "Tiro de meta"};
/** o que a tarja diz enquanto o expulso sai */
export const EXPULSO = "Expulso deixa o campo";
/** quanto dura cada parte (ms de bola rolando): até a falta, no máximo (a bola pode estar longe do goleiro); dela até o cartão (ou, numa lesão, até o árbitro chegar e chamar o atendimento: atende); e daí
 *  até a bola voltar a rolar (fim, numa lesão) ou até a cobrança começar a ser preparada (ler). Numa expulsão, antes dela, até ele deixar
 *  o campo, no máximo (sair); e, no máximo, até ela ser batida */
export const CASO_MS = {falta: 4600, doGoleiro: 5400, cartao: 1900, atende: 2600, fim: 1300, ler: 150, sair: 7200, cobranca: 4300} as const;
/** a saída de bola: numa tela que não diz quando a bola saiu do meio, o relógio espera isto (ms de bola rolando); nas outras, espera a
 *  bola, até SAIDA_MAX_MS */
export const SAIDA_MS = 1000, SAIDA_MAX_MS = 5000;
/** uma substituição: quem entra e quem sai, e se cada um é goleiro (a camisa é outra) */
export interface DuplaTroca {l: Lado; entra: {id: Id; gol: boolean}; sai: {id: Id; gol: boolean}}
/** o jogo parado para uma ou mais substituições: quando a cena começou, quanto dura (ms) e até quando o relógio espera. vin: no campinho em
 *  3D, a transição que a abre e a fecha (como em Festa): a cena aparece quando ela cobre a tela (trocaNaTela) */
export interface Parada {t0: number; dur: number; ate: number; duplas: DuplaTroca[]; vin?: number}
/** a cena de uma substituição dura isto (ms), e cada outra na mesma parada, mais isto */
export const TROCA_MS = 3100, TROCA_MAIS_MS = 900;
/** estado da tela do jogo ao vivo (não vai para o jogo salvo) */
export interface AoVivo {
  pausa: Pausa;
  /** painel de trocas aberto */
  painel: boolean;
  /** no painel de trocas: quem sai (ou o jogador de linha que dá lugar ao goleiro do banco) */
  sel: Id | null;
  /** gol do seu jogo em comemoração */
  gol: Festa | null;
  /** gol aos 45': o intervalo espera a comemoração */
  intPend: boolean;
  /** o seu jogo e quantos gols ele tinha no minuto anterior (um gol a mais é comemoração) */
  golP: Partida | null;
  golN: number;
  /** a tela não mostra o replay do gol (movimento reduzido no aparelho) */
  semReplay?: boolean;
  /** a tela sabe mostrar as cenas das grandes chances (com a opção de replay que as inclui, o relógio para nelas) */
  chances?: boolean;
  /** a tela mostra a cena das substituições no campinho (com ele ligado, o relógio para nelas) */
  trocas?: boolean;
  /** a tela sabe levar o campinho até o começo da cena de um lance (com ele ligado, o relógio espera a deixa) */
  deixas?: boolean;
  /** a tela sabe fazer o lance acontecer no próprio campinho, agora (em 3D, com ele no ar): o gol tem depois um replay curto, e a chance
   *  perdida, nenhum */
  encena?: () => boolean;
  /** onde cada jogador está no campinho da tela, agora: a cena de um lance escolhe, entre os que podem estar nela, os que estão
   *  mais perto de onde ela começa */
  onde?: () => Onde;
  /** a tela encena no campinho os cartões e as lesões do seu jogo (com ele ligado, o relógio para neles) */
  casos?: boolean;
  /** a tela mostra a saída de bola (com o campinho ligado, o relógio só anda quando ela sai do meio); noMeio: a bola ainda está no
   *  círculo central, à espera da saída? (null: a tela não sabe dizer) */
  saidas?: boolean;
  noMeio?: () => boolean | null;
  /** a saída de bola que o relógio está esperando: de que jogo, em que minuto e desde quando */
  saida?: {P: Partida; m: number; t0: number} | null;
  /** os cartões e as lesões do último minuto que o campinho ainda não mostrou */
  porVer?: PorVer | null;
  /** depois de um cartão: a cobrança que falta, com o jogo parado (antes dela vêm as trocas obrigatórias) */
  cobrar?: {P: Partida; caso: Caso} | null;
  /** uma lesão do seu time espera a cena dela para o jogo parar na troca obrigatória */
  lesPend?: boolean;
  /** as substituições na tela */
  parada?: Parada | null;
  /** o seu jogo e quantas substituições dele já foram vistas (as novas têm a cena) */
  troP?: Partida | null;
  troN?: number;
  /** disputa de pênaltis: a cobrança (posição em P.pen.seq) cuja cena já passou; o resultado dela vem em seguida */
  penCena?: number;
  /** disputa de pênaltis: disparos que ainda faltam da pausa para ler o comentário, depois da cena de uma cobrança */
  penLer?: number;
}
/** o que o campinho ainda não mostrou do último minuto: os lances dele (posições em P.ev) que têm cena, o jogo antes do minuto (e quantos
 *  lances ele tinha), quantos tem agora e, em T, o jogo como a tela o conta até lá */
interface PorVer {P: Partida; is: number[]; era: Partida; n: number; T: Partida}
/** com cena, a cobrança seguinte espera mais estes disparos do relógio (além de MIN_COBRANCA) para o comentário ser lido */
export const LER_COBRANCA = 2;
/** estado da tela ao abrir o jogo: parado até o relógio começar */
export const novoAoVivo = (): AoVivo => ({pausa: "retomar", painel: false, sel: null, gol: null, intPend: false, golP: null, golN: 0});

/** intervalo do relógio da tela: um minuto de jogo na velocidade escolhida (assistindo, sempre MIN_MS_ASSISTIR) */
export const msPorMinuto = (G: Jogo) => G.partida && !minhaPartida(G) ? MIN_MS_ASSISTIR : MIN_MS / (G.vel || 1);
/** a comemoração em curso (null: nenhuma) */
export const festa = (vv: AoVivo, agora: number): Festa | null => vv.gol && agora < vv.gol.ate ? vv.gol : null;
// o intervalo (e o comentário dele) espera a festa de um gol aos 45'
const esperaFesta = (vv: AoVivo, agora: number) => vv.intPend || !!festa(vv, agora);
/** a deixa em curso: a cena do lance ainda não abriu (null: nenhuma) */
export const deixa = (vv: AoVivo, agora: number): Deixa | null => { const g = festa(vv, agora); return g?.deixa && agora < (g.campo ?? g.rep!).t0 ? g.deixa : null; };
/** a cena que está na tela (null: nenhuma, ou ainda na deixa) */
export const cenaNaTela = (vv: AoVivo, agora: number): CenaNaTela | null => { const g = festa(vv, agora); return g?.rep && agora >= g.rep.t0 ? g.rep : null; };
/** o lance que está acontecendo no próprio campinho, até o replay dele ou até a bola voltar a rolar (null: nenhum, ou ainda na deixa) */
export const encenando = (vv: AoVivo, agora: number): CenaNaTela | null => { const g = festa(vv, agora), c = g?.campo; return c && agora >= c.t0 && !(g.rep && agora >= g.rep.t0) ? c : null; };
// o lance (ou a cena) começa em t0: tudo o que vem depois muda junto
function mudaCena(g: Festa, t0: number) { const c = g.campo ?? g.rep!, d = t0 - c.t0; c.t0 = t0; if (g.campo && g.rep) g.rep.t0 += d; g.ate += d; }
/** a bola chegou ao começo da cena (ou um toque na deixa): ela abre já, e a comemoração acaba mais cedo */
export function abrirCena(vv: AoVivo, agora: number) { const g = vv.gol; if (g && (g.rep || g.campo) && deixa(vv, agora)) mudaCena(g, agora); }
/** o campinho diz em que ponto está o lance c que acontece nele (ms de tela desde o começo do roteiro; null: ainda não começou, porque a
 *  bola ou alguém está a caminho), e o relógio o acompanha */
export function acertarLance(vv: AoVivo, c: CenaNaTela, ms: number | null, agora: number) {
  const g = festa(vv, agora); if (!g || g.campo !== c || (g.rep && agora >= g.rep.t0) || (ms == null && g.deixa && agora - g.deixa.t0 > g.deixa.max)) return;
  const t0 = ms == null ? Math.max(c.t0, agora + 100) : agora - ms; if (Math.abs(t0 - c.t0) > (ms == null ? 0 : 25)) mudaCena(g, t0);
}
/** um toque na tela durante a cena de um lance: vai para a etapa seguinte. Devolve o que começa: o lance (no campinho, ou a cena dele), o
 *  replay curto ou nada (o jogo segue) */
export function pularEtapa(vv: AoVivo, agora: number): "lance" | "replay" | "segue" {
  const g = festa(vv, agora); if (g && deixa(vv, agora)) { abrirCena(vv, agora); return "lance"; }
  // o que vem depois começa quando a transição cobre a tela
  if (g?.campo && g.rep && agora < g.rep.t0) { const d = g.rep.t0 - Math.min(g.rep.t0, agora + (g.vin ?? 0)); g.ate -= d; g.rep.t0 -= d; return "replay"; }
  if (g?.campo && g.vin && (!g.chance || emSuspense(vv, agora))) { g.pulou = true; g.ate = Math.min(g.ate, agora + g.vin); return "segue"; }
  pularFesta(vv, agora); return "segue";
}
/** a transição que está na tela: de que time são as cores, e em que ponto ela está (k, de 0 a 1: em 0,5, ela cobre tudo, e é aí que o que está
 *  embaixo muda). null: nenhuma */
export function vinheta(vv: AoVivo, agora: number): {l: Lado; k: number} | null {
  const g = vv.gol, p = vv.parada, em = (x: number, v: number, l: Lado) => Math.abs(agora - x) < v ? {l, k: (agora - x + v) / (2 * v)} : null;
  const a = p?.vin ? em(p.t0 + p.vin, p.vin, p.duplas[0].l) ?? em(p.ate, p.vin, p.duplas[0].l) : null; if (a) return a;
  return !g?.campo || !g.vin || (g.chance && !g.pulou) ? null : (g.rep && em(g.rep.t0, g.vin, g.l)) || em(g.ate, g.vin, g.l);
}
/** em que instante do roteiro (s) está o replay curto r: ele começa a andar com a transição saindo da frente, e segue até ela cobrir a tela de novo */
export function instanteDoReplay(r: CenaNaTela, agora: number): number {
  const c = r.trecho!, S = r.rot.dur / 1000, ms = Math.max(0, (agora - r.t0) * (c.dur + 2 * VINHETA_MS) / r.dur - VINHETA_MS / 2);
  return Math.min(S, c.em(ms) * S + Math.max(0, ms - c.dur) / 1000);
}
/** a jogada da cena ainda não se resolveu (a bola não entrou, ou a chance não se perdeu): a tela não conta o que houve */
export const emSuspense = (vv: AoVivo, agora: number): boolean => { const g = festa(vv, agora), r = g?.campo ?? g?.rep; return !!g?.antes && !(g.campo && g.rep && agora >= g.rep.t0) && (r ? agora - r.t0 - (r.atraso || 0) < r.rot.tGol * r.dur : !!g.caso && agora < g.caso.cartao); };
/** o seu jogo como a tela o mostra agora: durante uma cena, como estava antes do lance, até a jogada se resolver; com um cartão ou uma
 *  lesão ainda por mostrar, sem eles (null: o seu time não joga) */
export function partidaNaTela(G: Jogo, vv: AoVivo, agora: number): Partida | null {
  const P = minhaPartida(G) ?? null, v = vv.porVer; if (!P) return null;
  return emSuspense(vv, agora) ? vv.gol!.antes! : v && v.P === P && v.n === P.ev.length ? v.T : P;
}
/** o cartão ou a lesão que o campinho está mostrando (null: nenhum) */
export const casoNaTela = (vv: AoVivo, agora: number): Caso | null => festa(vv, agora)?.caso ?? vv.cobrar?.caso ?? null;
/** a falta (ou a queda) do caso acabou de acontecer no campinho: o resto dele vem mais cedo (ou um pouco mais tarde). true: mudou */
export function houveCaso(vv: AoVivo, agora: number): boolean {
  const g = vv.gol, c = casoNaTela(vv, agora); if (!g || !c || c.houve || agora >= c.cartao) return false;
  const d = agora - c.falta; c.houve = true; c.falta = agora; c.cartao += d; if (c.sai != null) c.sai += d; g.ate += d; return true;
}
/** o expulso acabou de deixar o campo: a cobrança já pode ser preparada. false: não havia nenhum saindo */
export function expulsoSaiu(vv: AoVivo, agora: number): boolean {
  const g = festa(vv, agora), c = g?.caso; if (!g || !c || c.sai == null || c.saiu || c.cobra != null || agora < c.cartao) return false;
  c.saiu = true; g.ate = Math.max(agora, c.sai); return true;
}
/** a cobrança acabou de ser batida no campinho: o relógio volta a andar no próximo disparo. false: não havia nenhuma */
export function cobrouCaso(vv: AoVivo, agora: number): boolean { const g = festa(vv, agora); if (g?.caso?.cobra == null) return false; g.ate = agora; return true; }
/** o caso foi uma falta (e não reclamação, cera, simulação ou alguém que se machucou sozinho) */
export const foiFalta = (c: Pick<Caso, "tipo" | "jeito">): boolean => c.tipo !== "les" && (c.jeito === "carrinho" || c.jeito === "chegada" || c.jeito === "tranco");
/** o nome do caso, na tarja do campinho */
export const nomeDoCaso = (c: Pick<Caso, "tipo" | "seg">): string => c.tipo === "les" ? "Lesão" : c.tipo === "am" ? "Cartão amarelo" : c.seg ? "Segundo amarelo: expulso" : "Cartão vermelho";
/** em que pé está a cena (ou a comemoração) que segura o relógio, e quando ela muda: a bola vai até o começo dela (deixa) ou até a falta
 *  (falta), a jogada ainda não se resolveu (cena), ou já (festa), ou o replay curto do gol está passando (replay), ou o expulso está saindo
 *  (saida), ou a falta vai ser cobrada (cobranca); null: nada na tela */
export function etapaDaFesta(vv: AoVivo, agora: number): {e: "deixa" | "falta" | "cena" | "festa" | "replay" | "saida" | "cobranca"; ate: number} | null {
  const g = festa(vv, agora), r = g?.campo ?? g?.rep, c = g?.caso; if (!g) return null;
  if (r && deixa(vv, agora)) return {e: "deixa", ate: r.t0};
  if (c?.cobra != null) return {e: "cobranca", ate: g.ate};
  if (c && agora < c.falta) return {e: "falta", ate: c.falta};
  if (emSuspense(vv, agora)) return {e: "cena", ate: r ? Math.min(g.campo && g.rep ? g.rep.t0 : g.ate, r.t0 + (r.atraso || 0) + r.rot.tGol * r.dur) : c!.cartao};
  if (g.campo && g.rep) return agora < g.rep.t0 ? {e: "festa", ate: g.rep.t0} : {e: "replay", ate: g.ate};
  if (c?.sai != null) return agora < c.sai ? {e: "festa", ate: c.sai} : {e: "saida", ate: g.ate};
  return {e: "festa", ate: g.ate};
}
/** pula o resto da comemoração (toque no replay do gol), ou de um cartão, com a cobrança: o relógio volta a andar no próximo disparo */
export function pularFesta(vv: AoVivo, agora: number) { vv.cobrar = null; if (vv.gol && vv.gol.ate > agora) vv.gol.ate = agora; }
/** a cena esperou ms pelo aparelho (preparar o 3D, um engasgo): ela segue de onde estava, em vez de pular um pedaço, e a
 *  comemoração acaba mais tarde. ms negativo devolve o que não foi preciso; com a cena já acabada (ou pulada), nada */
export function atrasarFesta(vv: AoVivo, rep: CenaNaTela, ms: number, agora: number) {
  if (!vv.gol || vv.gol.rep !== rep || agora >= vv.gol.ate) return;
  vv.gol.ate += ms; rep.atraso = (rep.atraso || 0) + ms;
}
/** quanto da cena já passou (ms, de 0 a rep.dur) */
export const tempoDaCena = (rep: CenaNaTela, agora: number) => Math.max(0, Math.min(rep.dur, agora - rep.t0 - (rep.atraso || 0)));
/** a cena das substituições em curso (null: nenhuma) */
export const parada = (vv: AoVivo, agora: number): Parada | null => vv.parada && agora < vv.parada.ate ? vv.parada : null;
/** a cena das substituições, já na tela (null: nenhuma, ou a transição ainda não a cobriu) */
export const trocaNaTela = (vv: AoVivo, agora: number): Parada | null => { const p = parada(vv, agora); return p && agora >= p.t0 + (p.vin ?? 0) ? p : null; };
/** pula o resto da cena das substituições (toque nela): o relógio volta a andar no próximo disparo */
export function pularParada(vv: AoVivo, agora: number) { const p = vv.parada; if (p && p.ate > agora) p.ate = p.vin && agora >= p.t0 + p.vin ? Math.min(p.ate, agora + p.vin) : agora; }
/** o jogo para nas substituições? Nas bases com o campinho ao vivo, com ele ligado, em 1x e 2x, numa tela que sabe mostrá-las */
export const temParada = (G: Jogo, vv: AoVivo): boolean => REPLAY_GOL && !!vv.trocas && !vv.semReplay && !G.semCampo && (G.vel || 1) < 4;
/** os cartões e as lesões do seu jogo acontecem no campinho? Como nas substituições */
export const temCasos = (G: Jogo, vv: AoVivo): boolean => REPLAY_GOL && !!vv.casos && !vv.semReplay && !G.semCampo && (G.vel || 1) < 4;
/** o gol do lance i do seu jogo tem replay? Só nas bases que o ligam, em 1x e 2x, conforme a escolha do técnico (G.rep:
 *  REPLAY_TODOS e REPLAY_CHANCES, todos; REPLAY_MEUS, só os do seu time; REPLAY_DESLIGADO, nenhum) */
export function temReplay(G: Jogo, vv: AoVivo, P: Partida, i: number): boolean {
  const e = P.ev[i]; if (!REPLAY_GOL || vv.semReplay || !e || e[1] !== "gol" || (G.vel || 1) >= 4) return false;
  return !G.rep || G.rep === REPLAY_CHANCES || (G.rep === REPLAY_MEUS && ladoDe(P, G.clube) === e[3]);
}

/** as cobranças da disputa de pênaltis têm cena? Nas bases com replay, em 1x e 2x, a não ser com o replay desligado (na
 *  disputa, "só os do meu time" mostra as duas séries) */
export const temReplayDisputa = (G: Jogo, vv: AoVivo): boolean => REPLAY_GOL && !vv.semReplay && (G.vel || 1) < 4 && G.rep !== REPLAY_DESLIGADO;
/** as grandes chances perdidas (e os pênaltis perdidos) do seu jogo têm cena? Na opção "gols e grandes chances", nas
 *  bases com replay, em 1x e 2x, numa tela que sabe mostrá-las */
export const temReplayChance = (G: Jogo, vv: AoVivo): boolean => REPLAY_GOL && !!vv.chances && !vv.semReplay && (G.vel || 1) < 4 && G.rep === REPLAY_CHANCES;

// a bola ainda não saiu do meio-campo (no começo de cada tempo e depois de um gol): o relógio espera por ela
function esperaSaida(G: Jogo, vv: AoVivo, P: Partida | null | undefined, agora: number): boolean {
  if (!P || !REPLAY_GOL || !vv.saidas || vv.semReplay || G.semCampo) return false;
  const m = G.partida!.min, meio = vv.noMeio?.() ?? null; if (meio === false || (meio == null && !saidaDeBola(P, m))) return false;
  if (vv.saida?.P !== P || vv.saida.m !== m) vv.saida = {P, m, t0: agora};
  return agora - vv.saida.t0 < naTela(G, meio ? SAIDA_MAX_MS : SAIDA_MS);
}

/** começa o relógio dos jogos (a tela liga o dela): bola rolando, painel fechado */
export function iniciarAoVivo(vv: AoVivo) { vv.pausa = null; vv.painel = false; vv.sel = null; }
/** o jogo ao vivo aparece na tela: com uma lesão do seu time esperando troca (jogo reaberto), para no painel de trocas */
export function abrirAoVivo(G: Jogo, vv: AoVivo) { if (pendente(G)) { vv.pausa = "lesao"; vv.painel = true; } }
export function pausar(vv: AoVivo, motivo: Exclude<Pausa, null>) { vv.pausa = motivo; }
/** a bola volta a rolar e o painel fecha; com troca obrigatória pendente não volta (false) */
export function continuar(G: Jogo, vv: AoVivo): boolean { if (pendente(G)) return false; vv.pausa = null; vv.painel = false; vv.sel = null; return true; }
/** velocidade do jogo ao vivo: 1x, 2x e 4x (vale para os próximos jogos também); devolve o novo intervalo do relógio */
export function mudarVelocidade(G: Jogo): number { proximaVelocidade(G); return msPorMinuto(G); }
/** botão voltar (Android) no jogo ao vivo: fecha o painel de trocas (não na troca obrigatória) ou pausa o jogo; false quando
 *  não há o que fazer */
export function voltarAoVivo(vv: AoVivo): boolean {
  if (vv.painel && vv.pausa !== "lesao") { vv.painel = false; return true; }
  if (!vv.pausa) { vv.pausa = "manual"; return true; }
  return false;
}

// ---------- o minuto ----------
/** o que um disparo do relógio fez, para a tela reagir: nada (parado, comemorando um gol ou entre duas cobranças), minuto (os
 *  jogos andaram um minuto), intervalo (parou no intervalo), lesao (parou para a troca obrigatória, com o painel de trocas
 *  aberto), disputa (começou a disputa de pênaltis do seu jogo), cobranca (mais uma cobrança da disputa) ou fim (apito final:
 *  os jogos do dia foram fechados e G.partida é null) */
export type Aconteceu = "nada" | "minuto" | "intervalo" | "lesao" | "disputa" | "cobranca" | "fim";
export interface Passo {
  o: Aconteceu;
  /** gol no seu jogo neste minuto: o lado que marcou (a comemoração vai até vv.gol.ate) */
  gol: Lado | null;
  /** começou a cena de uma grande chance (ou de um pênalti perdido), de um cartão ou de uma lesão do seu jogo: o relógio espera até
   *  vv.gol.ate */
  lance?: boolean;
  /** o jogo parou para uma substituição do seu jogo: o relógio espera até vv.parada.ate */
  troca?: boolean;
  /** hora de salvar o jogo */
  salvar: boolean;
}
const NADA: Passo = {o: "nada", gol: null, salvar: false};

/** um disparo do relógio da tela: um minuto de todos os jogos do dia (ou um passo da disputa de pênaltis do seu jogo). agora:
 *  o relógio de quem chama (ms); a comemoração de um gol dura festaMs, e o relógio não anda nela */
export function passo(G: Jogo, vv: AoVivo, agora: number, festaMs = GOL_MS): Passo {
  if (!G.partida || vv.pausa || festa(vv, agora) || parada(vv, agora)) return NADA;
  const Pm = minhaPartida(G);
  if (Pm && Pm.penK != null) return passoDisputa(G, vv, Pm, agora);
  const obrigatoria = (): Passo | null => { if (!vv.lesPend) return null; vv.lesPend = false; const Pp = pendente(G); return Pp ? paraNaLesao(vv, Pp, NADA) : null; };
  // depois de um cartão, a cobrança: a bola só volta a rolar com ela. Antes, as trocas (a do goleiro expulso, por exemplo)
  if (vv.cobrar) {
    const {caso, P} = vv.cobrar; if (P !== Pm || !temCasos(G, vv)) vv.cobrar = null;
    else {
      if (!vv.porVer?.is.length) { vv.porVer = null; const o = obrigatoria(); if (o) return o; if (trocaNoPainel(G, vv, Pm, agora)) return {...NADA, troca: true}; }
      vv.cobrar = null; caso.cobra = agora; vv.gol = {ate: agora + naTela(G, CASO_MS.cobranca), l: caso.l, caso}; return {...NADA, lance: true};
    }
  }
  // os cartões e as lesões do minuto, um de cada vez (no minuto de um gol, depois da saída de bola)
  if (vv.porVer?.is.length) { if (esperaSaida(G, vv, Pm, agora)) return NADA; if (casoNoPainel(G, vv, Pm, agora)) return {...NADA, lance: true}; }
  vv.porVer = null;
  // a cena da lesão do seu time acabou: o jogo para na troca obrigatória
  const o = obrigatoria(); if (o) return o;
  // as trocas feitas com o jogo parado (as do técnico), ou no minuto de um gol, têm a cena quando a bola voltaria a rolar
  if (trocaNoPainel(G, vv, Pm, agora)) return {...NADA, troca: true};
  // gol aos 45': o intervalo espera a comemoração e o comentário do gol
  if (vv.intPend) {
    vv.intPend = false;
    if (G.partida.min === 45 && Pm) { registrarNarracao(G, Pm); vv.pausa = "intervalo"; return {o: "intervalo", gol: null, salvar: true}; }
  }
  if (G.partida.min >= 90 && !pendente(G)) return fimDoTempo(G, vv, null);  // troca obrigatória feita aos 90': apito (ou pênaltis), sem minuto 91
  if (esperaSaida(G, vv, Pm, agora)) return NADA;
  if (Pm && vv.golP !== Pm) { vv.golP = Pm; vv.golN = Pm.gh + Pm.ga; vv.intPend = false; }  // placar antes do minuto: o gol do 1º minuto também comemora
  const era = REPLAY_GOL && Pm ? retrato(Pm) : null;
  rodarAte(G, G.partida.min + 1, true);
  const P = minhaPartida(G), gol = golNoPainel(G, vv, P, agora, festaMs); let lance = !gol && lanceNoPainel(G, vv, P, agora);
  if (era && (gol || lance) && (vv.gol?.rep || vv.gol?.campo)) { vv.gol.antes = era; if (temDeixa(G, vv)) comDeixa(G, vv.gol, agora); }
  // um cartão ou uma lesão acontece no campinho; no minuto de um gol ou de uma chance, depois da cena dele (não no fim de um tempo)
  if (era && P) guardaCasos(G, vv, P, era, !!gol);
  if (!gol && !lance) lance = casoNoPainel(G, vv, P, agora);
  const comemora = !!festa(vv, agora);
  registrarNarracao(G, P, false, esperaFesta(vv, agora));
  const m = G.partida.min, Pp = pendente(G), r: Passo = {o: "minuto", gol, salvar: false, ...(lance ? {lance} : {})};
  if (Pp) { if (!vv.gol?.caso && !vv.porVer) return paraNaLesao(vv, Pp, r); vv.lesPend = r.salvar = true; }
  if (m >= 90) { if (!comemora) return fimDoTempo(G, vv, gol); }  // gol aos 90': primeiro a comemoração
  else if (m === 45 && P) { if (comemora) vv.intPend = true; else { vv.pausa = "intervalo"; return {...r, o: "intervalo", salvar: true}; } }  // assistindo ao playoff, não para no intervalo
  else if (m % 10 === 0) r.salvar = true;
  // uma troca do adversário neste minuto: o jogo para já (com um gol, depois da comemoração)
  if (!comemora && trocaNoPainel(G, vv, P, agora)) r.troca = true;
  return r;
}
// o jogo para: alguém do seu time tem de sair (ou o goleiro, de ser trocado), e o painel de trocas abre
function paraNaLesao(vv: AoVivo, P: Partida, r: Passo): Passo { vv.pausa = "lesao"; vv.painel = true; vv.sel = P.golPend != null ? null : P.pend[0]; return {...r, o: "lesao", salvar: true}; }
// como o seu jogo está agora: o que o próximo minuto pode mudar na tela (o placar, os lances, quem está em campo, as chances e as
// estatísticas)
const escalados = (L: Escalacao): Escalacao => ({...L, on: [...L.on], saiu: [...L.saiu], fora: [...L.fora]});
const retrato = (P: Partida): Partida => ({...P, ev: [...P.ev], L: {h: escalados(P.L.h), a: escalados(P.L.a)}, ch: P.ch && [...P.ch], me: P.me && [...P.me], st: P.st && {...P.st, h: {...P.st.h}, a: {...P.st.a}}});
/** o seu jogo só com os n primeiros lances: os que vieram depois, no mesmo minuto, a tela ainda não contou. Quem se machucou segue em
 *  campo até alguém entrar no lugar dele */
function vistaAte({P, era}: Pick<PorVer, "P" | "era">, n: number): Partida {
  const L = {h: escalados(era.L.h), a: escalados(era.L.a)};
  for (const [, t, id, l, sai] of P.ev.slice(era.ev.length, n)) if (t === "sub") { const k = L[l].on.indexOf(sai as Id); if (k >= 0) L[l].on[k] = id; } else if (t === "vm") ficarSem({...P, L}, l, id, "vm");
  return {...P, ev: P.ev.slice(0, n), L};
}
const ehCaso = (t: string): t is Caso["tipo"] => t === "am" || t === "vm" || t === "les";
// os cartões e as lesões do minuto que acabou de passar têm cena no campinho: até ela, a tela não os conta
function guardaCasos(G: Jogo, vv: AoVivo, P: Partida, era: Partida, gol: boolean) {
  const m = G.partida!.min, de = era.ev.length, is = P.ev.flatMap((e, i) => i >= de && ehCaso(e[1]) ? [i] : []); vv.porVer = null;
  if (is.length && temCasos(G, vv) && !(gol && (m === 45 || m >= 90))) vv.porVer = {P, is, era, n: P.ev.length, T: vistaAte({P, era}, is[0])};
}
// o próximo deles vai para a tela: o relógio para até a bola voltar a rolar
function casoNoPainel(G: Jogo, vv: AoVivo, P: Partida | null | undefined, agora: number): boolean {
  const v = vv.porVer; if (!v?.is.length) return false;
  // o jogo mudou no meio (uma troca do técnico), ou a tela deixou de mostrá-los (4x)
  if (v.P !== P || v.n !== P.ev.length || !temCasos(G, vv)) { vv.porVer = null; return false; }
  const i = v.is.shift()!, [, tipo, id, l, x] = P.ev[i], goleiro = G.P[id].s === "G", falta = agora + naTela(G, goleiro ? CASO_MS.doGoleiro : CASO_MS.falta), cartao = falta + naTela(G, tipo === "les" ? CASO_MS.atende : CASO_MS.cartao), antes = vistaAte(v, i), jeito = jeitoDoCaso(G, P, i);
  const volta: Volta | null = tipo === "les" ? null : foiFalta({tipo: tipo as Caso["tipo"], jeito}) ? "fal" : goleiro && jeito === "cera" ? "meta" : "livre", caso: Caso = {tipo: tipo as Caso["tipo"], id, l, seg: tipo === "vm" && x === 1, jeito, t0: agora, falta, cartao, sai: tipo === "vm" ? cartao + naTela(G, CASO_MS.ler) : null, volta, cobra: null, antes};
  vv.gol = {ate: caso.sai != null ? caso.sai + naTela(G, CASO_MS.sair) : cartao + naTela(G, volta ? CASO_MS.ler : CASO_MS.fim), l, antes, caso}; vv.cobrar = volta ? {P, caso} : null;
  // depois dele, a tela conta até o seguinte, ou até a troca de quem se machucou, que tem a cena dela
  const troca = temParada(G, vv) ? P.ev.findIndex((e, j) => j > i && e[1] === "sub") : -1; v.T = vistaAte(v, v.is[0] ?? (troca < 0 ? v.n : troca));
  return true;
}
/** os gols e as grandes chances do seu jogo acontecem no próprio campinho? Com ele ligado e em 3D na tela, em 1x e 2x */
export const temLances = (G: Jogo, vv: AoVivo): boolean => temDeixa(G, vv) && !!vv.encena?.();
/** antes da cena de um lance, o campinho leva a bola até quem a começa? Com ele ligado, em 1x e 2x, numa tela que sabe fazer isso */
export const temDeixa = (G: Jogo, vv: AoVivo): boolean => REPLAY_GOL && !!vv.deixas && !vv.semReplay && !G.semCampo && (G.vel || 1) < 4;
// onde cada um está na tela quando o lance sai: em 3D, o campinho é que diz; no campo visto de cima, é o quadro do minuto anterior
const ondeNaTela = (G: Jogo, vv: AoVivo, P: Partida, m: number): Onde => temDeixa(G, vv) ? vv.onde?.() ?? new Map(quadroDoCampo(G, P, Math.max(0, m - 1)).jog.map(j => [j.id, [j.x, j.y] as const])) : null;
/** quanto dura a deixa de cada lance (ms de bola rolando) */
export const duraDeixa = (i: Pick<Inicio, "parada">): number => i.parada === "esc" ? DEIXA_ESC_MS : i.parada === "pen" ? DEIXA_MS + PENALTI_MS : DEIXA_MS;
function comDeixa(G: Jogo, g: Festa, agora: number) {
  const c = (g.campo ?? g.rep)!, inicio = inicioDaCena(c.rot), dur = naTela(G, duraDeixa(inicio));
  g.deixa = {t0: agora, dur, inicio, max: dur + ESPERA_LANCE * naTela(G, DEIXA_MS)}; mudaCena(g, c.t0 + dur);
}
// o lance no próprio campinho: a jogada, a comemoração nele e, num gol com replay, o fim da jogada de novo
function noCampinho(G: Jogo, rot: Roteiro, agora: number, chance: boolean, replay: boolean): Festa {
  const campo: CenaNaTela = {rot, t0: agora, dur: naTela(G, rot.dur)}, fim = agora + naTela(G, rot.tGol * rot.dur + (chance ? LANCE_MS.chance : replay ? LANCE_MS.festa : LANCE_MS.semReplay)), vin = naTela(G, VINHETA_MS); if (chance || !replay) return {ate: fim, l: rot.l, campo, vin, ...(chance ? {chance} : {})};
  const trecho = trechoDoGol(rot), dur = naTela(G, trecho.dur + 2 * VINHETA_MS); return {ate: fim + dur, l: rot.l, campo, vin, rep: {rot, t0: fim, dur, trecho}};
}
/** o campinho escreveu a jogada do lance a partir do jogo: a cena, o replay, o "rever" e a frase do narrador passam a ser os dela */
export function mudaJogada(G: Jogo, vv: AoVivo, rot: Roteiro): void {
  const g = vv.gol, c = g?.campo, P = minhaPartida(G); if (!g || !c || !P || c.rot === rot) return; const n = noCampinho(G, rot, c.t0, !!g.chance, !!g.rep);
  c.rot = rot; c.dur = n.campo!.dur; g.ate = n.ate; if (g.rep && n.rep) Object.assign(g.rep, n.rep); guardarCena(P, rot); jogadaVista(rot.jogada); if (rot.como) viuJogada(G, P, rot, rot.como);
}
// substituições novas no seu jogo: o relógio para e o campinho mostra quem sai e quem entra. As do intervalo não param o jogo
function trocaNoPainel(G: Jogo, vv: AoVivo, P: Partida | null | undefined, agora: number): boolean {
  if (!P) return false;
  const l = P.ev.filter(e => e[1] === "sub"); if (vv.troP !== P) { vv.troP = P; vv.troN = l.length; }
  const novas = l.slice(vv.troN).filter(e => !intervalo(e[0])); vv.troN = l.length;
  if (!novas.length || G.partida!.min >= 90 || !temParada(G, vv)) return false;
  const quem = (l: Lado, id: Id) => ({id, gol: papel(G, P.L[l], id) === "G"}), duplas: DuplaTroca[] = [];
  for (const e of novas) {
    // quem entrou e saiu na mesma parada não aparece: fica quem entrou por último no lugar do primeiro
    const l = e[3], entra = quem(l, e[2]), sai = quem(l, e[4] as Id), d = duplas.find(d => d.entra.id === sai.id); if (d) d.entra = entra; else duplas.push({l, entra, sai});
  }
  const vin = vv.encena?.() ? naTela(G, VINHETA_MS) : 0, dur = Math.round((TROCA_MS + TROCA_MAIS_MS * (duplas.length - 1)) * (G.vel === 2 ? TROCA_2X : 1)) + vin;
  vv.parada = {t0: agora, dur, ate: agora + dur, duplas, ...(vin ? {vin} : {})};
  return true;
}
// gol no seu jogo: o painel comemora (o relógio espera); devolve o lado que marcou
function golNoPainel(G: Jogo, vv: AoVivo, P: Partida | null | undefined, agora: number, festaMs: number): Lado | null {
  if (!P) return null;
  const n = P.gh + P.ga;
  let l: Lado | null = null;
  if (vv.golP === P && n > vv.golN) {
    let i = P.ev.length - 1; while (i >= 0 && P.ev[i][1] !== "gol") i--;
    l = i >= 0 ? P.ev[i][3] : "h";
    // com replay, a comemoração dura a cena (a jogada e a corrida de quem marcou)
    const replay = temReplay(G, vv, P, i), noCampo = i >= 0 && temLances(G, vv); if (noCampo) zagueiroSobe(G, P, i); const rot = replay || noCampo ? roteiroGol(G, P, i, ondeNaTela(G, vv, P, P.ev[i][0])) : null, dur = rot ? naTela(G, rot.dur) : 0;
    if (rot) guardarCena(P, rot); const escreve = noCampo ? escritorDoGol(G, P, i) : null;
    vv.gol = rot && noCampo ? noCampinho(G, rot, agora, false, replay) : rot ? {ate: agora + dur + 150, l, rep: {rot, t0: agora, dur}} : {ate: agora + festaMs, l}; if (escreve && vv.gol.campo) vv.gol.campo.escreve = escreve;
  }
  vv.golP = P; vv.golN = n;
  return l;
}
// grande chance perdida (ou pênalti perdido) no seu jogo neste minuto, com cena: o relógio espera por ela, como no gol. Se
// houve mais de uma no minuto, a última
function lanceNoPainel(G: Jogo, vv: AoVivo, P: Partida | null | undefined, agora: number): boolean {
  const noCampo = temLances(G, vv); if (!P || !(noCampo || temReplayChance(G, vv))) return false;
  const m = G.partida!.min, ch = P.ch || [];
  let ord = -1, rot: Roteiro | null = null, qual = -1;
  for (let j = ch.length - 1; j >= 0 && ch[j][0] === m; j--) if (ch[j][5] > ord) { ord = ch[j][5]; rot = roteiroChance(G, P, j, ondeNaTela(G, vv, P, m)); qual = j; break; }
  for (let i = P.ev.length - 1; i >= 0 && P.ev[i][0] === m; i--) if (P.ev[i][1] === "pp") { if (i + 1 > ord) { ord = i + 1; rot = roteiroPenaltiPerdido(G, P, i); qual = -1; } break; }
  if (!rot) return false;
  const dur = naTela(G, rot.dur); guardarCena(P, rot);
  vv.gol = noCampo ? noCampinho(G, rot, agora, true, false) : {ate: agora + dur + 150, l: rot.l, rep: {rot, t0: agora, dur}, chance: true}; const escreve = noCampo && qual >= 0 ? escritorDaChance(G, P, qual) : null; if (escreve && vv.gol.campo) vv.gol.campo.escreve = escreve;
  return true;
}
// fim do tempo: o seu jogo da Copa empatado vai para a disputa de pênaltis ao vivo; senão, apito final
function fimDoTempo(G: Jogo, vv: AoVivo, gol: Lado | null): Passo {
  if (iniciarDisputa(G)) return {o: "disputa", gol, salvar: true};
  apitoFinal(G, vv);
  return {o: "fim", gol, salvar: true};
}
/** apito final: o seu jogo da Copa empatado no agregado (ou na final) vai para os pênaltis, se ainda não foi; a narração do
 *  seu jogo se completa e os jogos do dia são fechados (G.partida vira null) */
export function apitoFinal(G: Jogo, vv: AoVivo) {
  vv.gol = null; vv.intPend = false; vv.parada = null; vv.saida = vv.porVer = vv.cobrar = null; vv.lesPend = false;
  const P0 = decidirPenaltis(G);
  registrarNarracao(G, P0, true);
  fecharJogos(G);
}
/** pular para o fim: o resto dos jogos é simulado na hora (trocas obrigatórias feitas automaticamente), com a narração do seu
 *  jogo minuto a minuto; assistindo à ida do playoff, a volta também. Termina com o apito final */
export function pularParaOFim(G: Jogo, vv: AoVivo) {
  const P = minhaPartida(G);
  G.aviso = ""; rodarNarrando(G, 90);
  if (!P && G.partida!.tipo === "playoff" && G.po!.perna === 0) { concluirPerna(G, true); iniciarPerna(G); rodarAte(G, 90, false); }  // fim do playoff: ida e volta
  apitoFinal(G, vv);
}

// ---------- disputa de pênaltis ----------
/** seu jogo da Copa empatado no fim: a disputa de pênaltis passa a ser mostrada ao vivo, uma cobrança a cada MIN_COBRANCA
 *  minutos do relógio; false se não é o caso */
export function iniciarDisputa(G: Jogo): boolean {
  const P = minhaPartida(G);
  if (!P || G.partida!.tipo !== "copa" || !empateCopa(P)) return false;
  if (!P.pen) P.pen = penaltis(G, P);
  if (P.penK == null) { P.penK = 0; P.penT = 0; }
  return true;
}
/** um disparo do relógio na disputa: a cada MIN_COBRANCA, mais uma cobrança (salva a cada 4); depois da última, que fica na
 *  tela por mais 2 vezes MIN_COBRANCA, o apito final */
export function passoDisputa(G: Jogo, vv: AoVivo, P: Partida, agora = 0): Passo {
  const n = P.pen!.seq!.length, revela = (): Passo => { P.penK = P.penK! + 1; return {o: "cobranca", gol: null, salvar: P.penK % 4 === 0}; };
  // a cena da cobrança acabou (ou foi pulada): o resultado dela aparece já
  if (vv.penCena === P.penK && P.penK! < n) { vv.penCena = undefined; vv.penLer = LER_COBRANCA; return revela(); }
  // depois de uma cena, um tempo a mais para ler o comentário antes da cobrança seguinte
  if (vv.penLer) { vv.penLer--; return NADA; }
  P.penT = (P.penT || 0) + 1;
  if (P.penT % MIN_COBRANCA) return NADA;
  if (P.penK! < n) {
    // com replay, primeiro a cena da cobrança (o relógio espera por ela, como no gol); o resultado vem depois
    const rot = temReplayDisputa(G, vv) ? roteiroCobranca(G, P, P.penK!) : null;
    if (rot) {
      const dur = naTela(G, rot.dur); guardarCena(P, rot);
      vv.penCena = P.penK!; vv.gol = {ate: agora + dur + 100, l: rot.l, rep: {rot, t0: agora, dur}};
      return {o: "cobranca", gol: null, salvar: false};
    }
    return revela();
  }
  if (P.penT >= (n + 2) * MIN_COBRANCA) { apitoFinal(G, vv); return {o: "fim", gol: null, salvar: true}; }
  return NADA;
}
/** pular a disputa: vai direto ao resultado (apito final); false se não há disputa */
export function pularDisputa(G: Jogo, vv: AoVivo): boolean {
  const P = minhaPartida(G); if (!P || !P.pen) return false;
  P.penK = P.pen.seq!.length; vv.penCena = undefined; vv.penLer = 0; vv.gol = null; apitoFinal(G, vv);
  return true;
}

/** o comentário do narrador no alto do jogo ao vivo (null: nenhum). Com o apito final, os lances já estão todos na súmula; na
 *  disputa de pênaltis, o narrador segue comentando cada cobrança */
export function cartaoNarrador(G: Jogo, vv: AoVivo, agora: number): Narrado | null {
  const P = partidaNaTela(G, vv, agora); if (!P) return null;
  const m = G.partida!.min;
  return m >= 90 && !pendente(G) && P.penK == null ? null : narracao(G, P, m, esperaFesta(vv, agora), vv.pausa === "intervalo");
}

// ---------- trocas do técnico ----------
// Até 5 trocas, em até 3 paradas (as do intervalo não contam como parada). Entra jogador de qualquer posição, desde que o time
// mantenha o mínimo em campo (1 goleiro, 3 defensores e 2 meio-campistas); goleiro só troca com goleiro, a não ser na troca
// obrigatória do goleiro que saiu sem reposição.

/** o que o painel de trocas mostra. tipo: goleiro (o goleiro saiu sem reposição e há goleiro no banco: escolher em sai o
 *  jogador de linha que dá lugar a ele e em entram o goleiro), improvisar (escolher em gol quem vai para o gol), semGoleiro
 *  (ninguém pode ir para o gol: o time segue sem goleiro), semTroca (lesão sem troca possível: o time fica com um a menos),
 *  acabou (sem trocas nesta partida) ou trocar (escolher em sai quem sai e em entram quem entra no lugar do selecionado; na
 *  lesão, só os lesionados saem) */
export interface PainelTrocas {
  tipo: "goleiro" | "improvisar" | "semGoleiro" | "semTroca" | "acabou" | "trocar";
  P: Partida;
  l: Lado;
  /** ainda dá para trocar (trocas e paradas) */
  pode: boolean;
  /** seus lesionados em campo, esperando troca */
  lesionados: Id[];
  /** o goleiro que saiu sem reposição (null: nenhum) e se foi expulso (senão, saiu machucado) */
  golPend: Id | null;
  expulso: boolean;
  /** em campo por posição e a força do time agora */
  contagem: PorSetor;
  forca: Indices;
  /** quem pode sair, por posição (o selecionado é vv.sel) */
  sai: Id[];
  /** quem pode entrar no lugar do selecionado (a mesma posição primeiro), ou os goleiros do banco */
  entram: Jogador[];
  /** quem pode ir para o gol, com o sugerido (o que a IA escolheria) primeiro */
  gol: Id[];
  sugerido: Id | null;
  /** por que não dá para trocar: acabaram as trocas, acabaram as paradas, não há goleiro no banco, não há jogador de linha
   *  para sair, ninguém no banco pode entrar no lugar do lesionado */
  motivo: "trocas" | "paradas" | "goleiro" | "linha" | "banco" | null;
}
/** o painel de trocas do seu time (null: o seu time não joga); acerta o selecionado (vv.sel) quando ele não está na lista */
export function painelTrocas(G: Jogo, vv: AoVivo): PainelTrocas | null {
  const P = minhaPartida(G); if (!P) return null;
  const l = ladoDe(P, G.clube), L = P.L[l], pode = podeTrocar(P, l, G.partida!.min), banc = banco(G, P, l);
  const lesionados = P.pend.filter(id => L.on.includes(id)), forcado = lesionados.length > 0, semGol = P.golPend != null;
  const porPos = (x: Id, y: Id) => "GDMA".indexOf(papel(G, L, x)) - "GDMA".indexOf(papel(G, L, y)) || fe(G.P[y]) - fe(G.P[x]);
  const acabou = L.sub >= SUB.max ? "trocas" : "paradas";
  const o: PainelTrocas = {tipo: "trocar", P, l, pode, lesionados, golPend: semGol ? P.golPend! : null, expulso: semGol && L.fora.some(x => x[0] === P.golPend && x[1] === "vm"),
    contagem: contar(G, L), forca: idxLado(G, L), sai: [], entram: [], gol: [], sugerido: null, motivo: null};
  if (semGol) {
    // goleiro fora: troca obrigatória (sai um jogador de linha, entra o goleiro do banco) ou, sem troca, alguém vai para o gol
    const gks = goleirosNoBanco(G, P, l);
    const ls = [...new Set(linhaLivre(G, L).concat(lesionados))].filter(id => L.on.includes(id) && G.P[id].s !== "G").sort(porPos);
    if (pode && gks.length && ls.length) {
      if (!ls.includes(vv.sel!)) vv.sel = saiParaGoleiro(G, P, l) ?? null;
      return {...o, tipo: "goleiro", sai: ls, entram: gks};
    }
    const motivo = !pode ? acabou : !gks.length ? "goleiro" : "linha";
    const sug = improvisadoAuto(G, P, l) ?? null, gol = candidatosGol(G, P, l).sort((x, y) => Number(y === sug) - Number(x === sug) || porPos(x, y));
    return gol.length ? {...o, tipo: "improvisar", motivo, gol, sugerido: sug} : {...o, tipo: "semGoleiro", motivo};
  }
  if (forcado) {
    // lesão: troca obrigatória; sem ninguém que possa entrar (ou sem trocas), o time fica com um a menos
    const id = lesionados[0];
    if (!(pode && banc.some(x => trocaPermitida(G, L, id, x.id)))) return {...o, tipo: "semTroca", motivo: !pode ? acabou : papel(G, L, id) === "G" ? "goleiro" : "banco"};
  } else if (!pode) return {...o, tipo: "acabou", motivo: acabou};
  // o improvisado no gol fica até o fim (só sai se se machucar)
  const sai = forcado ? lesionados : L.on.filter(id => id !== L.gol).sort(porPos);
  if (!sai.includes(vv.sel!)) vv.sel = sai[0];
  const sel = vv.sel!, ps = papel(G, L, sel);
  const entram = banc.filter(x => trocaPermitida(G, L, sel, x.id)).sort((x, y) => Number(x.s !== ps) - Number(y.s !== ps) || "GDMA".indexOf(x.s) - "GDMA".indexOf(y.s) || fe(y) * rendeFolego(L.en, y.id) - fe(x) * rendeFolego(L.en, x.id));
  return {...o, sai, entram};
}
/** como o time fica se entra entrar no lugar de sai: quantos por posição e a força (ataque e defesa) */
export function efeitoTroca(G: Jogo, L: Escalacao, sai: Id, entra: Id): {contagem: PorSetor; forca: Indices} {
  const L2 = {...L, on: L.on.map(i => i === sai ? entra : i)};
  return {contagem: contar(G, L2), forca: idxLado(G, L2)};
}

/** abre o painel de trocas (o jogo para, se estava rolando) */
export function abrirTrocas(vv: AoVivo) { if (!vv.pausa) vv.pausa = "manual"; vv.painel = true; vv.sel = null; }
export function fecharTrocas(vv: AoVivo) { vv.painel = false; }
/** escolhe no painel quem sai (ou o jogador de linha que dá lugar ao goleiro do banco) */
export function selecionar(vv: AoVivo, id: Id) { vv.sel = id; }
/** substituição: sai o selecionado, entra quem veio do banco. Feita a troca obrigatória da lesão, o jogo fica parado para o
 *  técnico continuar. true: troca feita (hora de salvar) */
export function substituir(G: Jogo, vv: AoVivo, entra: Id): boolean {
  const P = minhaPartida(G), sai = vv.sel;
  if (!P || sai == null || !trocar(G, P, ladoDe(P, G.clube), sai, entra, G.partida!.min)) return false;
  P.pend = P.pend.filter(id => id !== sai); vv.sel = null;
  if (vv.pausa === "lesao" && !pendente(G)) { vv.pausa = "manual"; vv.painel = false; }
  return true;
}
/** lesão sem troca possível: o lesionado sai e o time fica com um a menos; se era o goleiro, alguém tem de ir para o gol (o
 *  painel passa a pedir isso). true: feito (hora de salvar) */
export function ficarSemTroca(G: Jogo, vv: AoVivo): boolean {
  const P = minhaPartida(G), id = P?.pend[0]; if (!P || id == null) return false;
  const l = ladoDe(P, G.clube), gol = papel(G, P.L[l], id) === "G";
  ficarSem(P, l, id, "les"); P.pend = P.pend.slice(1);
  if (gol) semGoleiro(G, P, l, id, G.partida!.min, true);
  obrigFeita(G, vv, P);
  return true;
}
/** goleiro fora (expulso, ou machucado sem reposição): sai o jogador de linha selecionado e entra o goleiro do banco */
export function goleiroDoBanco(G: Jogo, vv: AoVivo, entra: Id): boolean {
  const P = minhaPartida(G); if (!P || vv.sel == null) return false;
  return trocarPorGoleiro(G, P, ladoDe(P, G.clube), P.golPend!, vv.sel, entra, G.partida!.min) && goleiroResolvido(G, vv, P);
}
/** goleiro fora sem troca possível: o jogador de linha id vai para o gol até o fim da partida */
export function improvisarNoGol(G: Jogo, vv: AoVivo, id: Id): boolean {
  const P = minhaPartida(G); if (!P) return false;
  return improvisarGoleiro(G, P, ladoDe(P, G.clube), P.golPend!, id, G.partida!.min) && goleiroResolvido(G, vv, P);
}
/** goleiro fora e ninguém pode ir para o gol: o time segue sem goleiro */
export function seguirSemGoleiro(G: Jogo, vv: AoVivo): boolean {
  const P = minhaPartida(G);
  return !!P && goleiroResolvido(G, vv, P);
}
const goleiroResolvido = (G: Jogo, vv: AoVivo, P: Partida) => { P.golPend = null; obrigFeita(G, vv, P); return true; };
// fim de uma troca obrigatória: segue para a próxima pendência ou deixa o jogo parado para o técnico continuar
function obrigFeita(G: Jogo, vv: AoVivo, P: Partida) { vv.sel = P.pend[0] ?? null; if (!pendente(G)) { vv.pausa = "manual"; vv.painel = false; } }
