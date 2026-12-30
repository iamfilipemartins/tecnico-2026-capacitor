// Comandos do jogador: o que cada toque muda no jogo, sem nada de tela. Saíram dos tratadores de clique da interface web
// (apps/web/src/ui/acoes.js) com o mesmo comportamento, para a interface web e o app usarem as mesmas regras.
// A tela continua cuidando do resto: aba aberta, redesenho, relógio do jogo ao vivo, salvar.
import {disp, escalarAuto} from "./engine/nucleo.ts";
import {MINIMO} from "./engine/partida.ts";
import {iniciarPerna, iniciarRodada, ladoDe, minhaPartida, rodarAte} from "./engine/rodada.ts";
import {concluirPerna, concluirRodada, envolvidoPlayoff, novoJogo} from "./engine/temporada.ts";
import {entressafra} from "./engine/entressafra.ts";
import {janelaAberta} from "./engine/negociacao.ts";
import {devolver} from "./engine/emprestimos.ts";
import {avancarDia, doC, iniciarTemporada, noC} from "./engine/pretemporada.ts";
import {concluirCopa, copaPendente, empateCopa, iniciarCopa, jogarCopa, naCopa} from "./engine/copa.ts";
import {penaltis} from "./engine/lances.ts";
import {trocarClube} from "./engine/diretoria.ts";
import {REPLAY_GOL} from "./data/base.ts";
import type {Cobradores, Estrategia, Formacao, Id, JogadorBase, Jogo, Partida, Setor, Sigla} from "./tipos.ts";

/** resposta de um comando que dá recado ao jogador */
export interface Recado {
  msg: string;
}

// ---------- botão principal (fora de partida) ----------

/** a rodada terminou e o botão volta à preparação (no playoff sem o seu time, depois da ida, o botão já começa a volta) */
export const podeVoltarPreparacao = (G: Jogo) => G.modo === "jogo" && !(G.fase === "playoff" && !envolvidoPlayoff(G) && G.po!.perna === 1);
/** há jogo para começar: campeonato, playoff ou a final da Copa */
export const faseJogavel = (G: Jogo) => G.fase === "liga" || G.fase === "playoff" || G.fase === "final";

/** começa os jogos da vez, ao vivo: a rodada (ou a fase da Copa antes dela), a perna do playoff ou a final da Copa */
export function comecarJogos(G: Jogo) {
  // no playoff sem o seu time, você assiste aos dois jogos da Série B; os resultados das duas pernas ficam juntos
  if (G.fase === "playoff" && !envolvidoPlayoff(G) && G.po!.perna === 0) G.ult = null;
  if (G.fase === "final") iniciarCopa(G);  // a final: o seu jogo, ou assistir à final sem o seu time
  else if (G.fase === "liga") { if (copaPendente(G) && !naCopa(G)) jogarCopa(G); if (copaPendente(G)) iniciarCopa(G); else iniciarRodada(G); } else iniciarPerna(G);
  G.modo = "jogo";
}

/** sua escalação sem lesionados e suspensos, completada pela escalação automática */
export function completarEscalacao(G: Jogo) {
  G.esc = G.esc.filter(id => disp(G.P[id]));
  if (G.esc.length < 11) G.esc = escalarAuto(G, G.clube, G.form, G.esc);
}

/** fora de temporada: um dia de pré-temporada (no último, começa a temporada) ou a virada de temporada.
 * Devolve true quando a temporada começou. */
export function avancarCalendario(G: Jogo): boolean {
  let comecou = false;
  if (G.fase === "mercado") {
    // pré-temporada: um dia por toque (a IA negocia e faz propostas); no último, começa a temporada
    if (G.merc!.dia < G.merc!.dias) avancarDia(G); else { iniciarTemporada(G); comecou = true; }
  }
  else entressafra(G);
  completarEscalacao(G);
  return comecou;
}

/** o que o botão principal fez */
export type Passo = "preparacao" | "jogo" | "calendario" | "temporada";

/** o botão principal fora de partida: volta à preparação, começa os jogos ou avança o calendário */
export function proximoPasso(G: Jogo): Passo {
  if (podeVoltarPreparacao(G)) { G.modo = "prep"; G.aviso = ""; return "preparacao"; }
  G.aviso = "";
  if (faseJogavel(G)) { comecarJogos(G); return "jogo"; }
  return avancarCalendario(G) ? "temporada" : "calendario";
}

// ---------- segundo botão: assistir à Copa ou pular a pré-temporada ----------

/** dá para assistir à fase da Copa sem o seu time (fora de partida) */
export const podeAssistirCopa = (G: Jogo) => !G.partida && G.modo !== "jogo" && copaPendente(G) && !naCopa(G);
/** assistir à fase da Copa: os jogos ao vivo, depois os resultados e as manchetes */
export function assistirCopa(G: Jogo) { G.aviso = ""; iniciarCopa(G); G.modo = "jogo"; }

export const podePularPreTemporada = (G: Jogo) => G.fase === "mercado" && !G.partida;
/** passa os dias que faltam da pré-temporada e começa a temporada */
export function pularPreTemporada(G: Jogo) {
  G.aviso = "";
  while (G.merc!.dia < G.merc!.dias) avancarDia(G);
  iniciarTemporada(G);
}

// ---------- escalação ----------

/** mínimo da escalação (o mesmo de dentro do jogo): 1 goleiro, 3 defensores e 2 meio-campistas */
export const NOMES_POS: Record<Setor, [string, string]> = {G: ["goleiro", "goleiros"], D: ["defensor", "defensores"], M: ["meio-campista", "meio-campistas"], A: ["atacante", "atacantes"]};
export const qtd = (n: number, s: Setor) => `${n} ${NOMES_POS[s][n === 1 ? 0 : 1]}`;
const porSetor = (G: Jogo, ids: Id[]) => { const c = {G: 0, D: 0, M: 0, A: 0}; ids.forEach(i => c[G.P[i].s]++); return c; };
/** o que falta para o mínimo, por extenso ("1 goleiro e 2 defensores"); "" se nada falta */
export function faltaTxt(G: Jogo, ids: Id[]) {
  const c = porSetor(G, ids);
  const f = (["G", "D", "M"] as const).filter(s => c[s] < MINIMO[s]).map(s => qtd(MINIMO[s] - c[s], s));
  return f.length > 1 ? f.slice(0, -1).join(", ") + " e " + f.at(-1) : f[0] || "";
}
/** quantos jogadores faltam para o mínimo */
export const faltamQtd = (G: Jogo, ids: Id[]) => { const c = porSetor(G, ids); return (["G", "D", "M"] as const).reduce((t, s) => t + Math.max(0, MINIMO[s] - c[s]), 0); };

/** põe ou tira um jogador da escalação (a escalação deixa de ser automática). Devolve o recado quando ele não cabe:
 * as vagas que sobram têm de dar para o mínimo. */
export function alternarEscalado(G: Jogo, id: Id): string | null {
  G.autoEsc = false;
  if (G.esc.includes(id)) G.esc = G.esc.filter(x => x !== id);
  else if (G.esc.length < 11) {
    const nova = G.esc.concat(id);
    if (faltamQtd(G, nova) <= 11 - nova.length) G.esc = nova;
    else return `Antes, escolha ${faltaTxt(G, G.esc)}: o time precisa de pelo menos 1 goleiro, 3 defensores e 2 meio-campistas.`;
  }
  return null;
}
export function escalarAutomatico(G: Jogo) { G.esc = escalarAuto(G, G.clube, G.form); }
/** liga ou desliga a escalação automática a cada rodada */
export function alternarAutoEscalacao(G: Jogo) { G.autoEsc = G.autoEsc === false; }
/** troca a formação e refaz a escalação */
export function mudarFormacao(G: Jogo, form: Formacao) { G.form = form; G.esc = escalarAuto(G, G.clube, G.form); }
export function mudarEstrategia(G: Jogo, est: Estrategia) { G.est = est; }
/** estratégia do seu time na partida em andamento */
export function mudarEstrategiaAoVivo(G: Jogo, est: Estrategia) { const P = minhaPartida(G)!; P.L[ladoDe(P, G.clube)].est = est; }
export function escolherCapitao(G: Jogo, id: Id | null) { G.cap = id; }
/** cobrador de pênalti ou de falta (null: automático) */
export function escolherCobrador(G: Jogo, tipo: "pen" | "fal", id: Id | null) { G.cob ||= {} as Cobradores; G.cob[tipo] = id; }
/** ordem dos 5 cobradores na disputa de pênaltis: põe o jogador na vez i (0 a 4) e tira das outras */
export function ordemPenaltis(G: Jogo, i: number, v: Id | null) {
  G.cob ||= {} as Cobradores;
  const o = G.cob.ord = (G.cob.ord || [null, null, null, null, null]).slice(0, 5);
  for (let k = 0; k < 5; k++) if (o[k] === v && v != null) o[k] = null;
  o[i] = v;
}

// ---------- jogo ao vivo ----------

/** velocidade do jogo ao vivo: 1x, 2x e 4x (vale para os próximos jogos também) */
export function proximaVelocidade(G: Jogo) { G.vel = ({1: 2, 2: 4, 4: 1} as Record<number, number>)[G.vel || 1]; return G.vel; }
/** replay dos gols no jogo ao vivo: de quais gols (o nome de cada opção, na ordem de G.rep) */
// o valor de G.rep (a posição em REPLAYS): os de sempre, para o jogo salvo seguir com a mesma escolha. O primeiro e o último são a mesma opção
// na tela: a diferença é que, sem o campinho em 3D, o último passa também as grandes chances numa cena à parte
export const REPLAYS = ["Todos os gols", "Só os do meu time", "Desligado", "Todos os gols"] as const;
export const REPLAY_TODOS = 0, REPLAY_MEUS = 1, REPLAY_DESLIGADO = 2, REPLAY_CHANCES = 3;
/** a ordem das opções na tela (valores de G.rep) */
export const ORDEM_REPLAYS = [REPLAY_CHANCES, REPLAY_MEUS, REPLAY_DESLIGADO] as const;
/** a opção da tela que está valendo */
export const replayDe = (G: Jogo): number => G.rep || REPLAY_CHANCES;
/** o que a opção faz, embaixo dela */
export const SOBRE_REPLAY = "Os gols acontecem no campinho e, depois, o fim da jogada passa de novo, visto de trás do gol, com o chute em câmera lenta. Um toque pula. Com o replay desligado, o gol ainda acontece no campinho. Sem o campinho em 3D, a jogada passa numa cena à parte; na velocidade 4x, ela não aparece.";
export function escolherReplay(G: Jogo, k: number) { if (k > 0 && k < REPLAYS.length) G.rep = k; else delete G.rep; }
/** liga ou desliga o campinho ao vivo (ligado é o normal e não fica no jogo salvo) */
export function escolherCampinho(G: Jogo, liga: boolean) { if (liga) delete G.semCampo; else G.semCampo = true; }

// ---------- carreira ----------

/** começa uma carreira nova no clube escolhido */
export function novaCarreira(base: JogadorBase[], clube: Sigla, custom: boolean): Jogo {
  const G = novoJogo(base, clube, custom);
  G.modo = "prep";
  if (REPLAY_GOL) G.rep = REPLAY_CHANCES;  // carreira nova: todos os gols (e as grandes chances, sem o campinho em 3D)
  G.aviso = G.fase === "mercado"
    ? `Pré-temporada ${G.temp + 1}: a janela de transferências fica aberta por ${G.merc!.dias} dias. Reforce o elenco, promova ou libere os jovens da categoria de base e escolha o patrocínio na aba Mercado. Cada Próximo dia avança um dia (os outros clubes também negociam); Começar já vai direto para a rodada 1. As regras continuam na aba Carreira.`
    : "Monte o time aqui e toque em Jogar rodada 1. Antes, escolha o patrocínio na aba Mercado. As regras continuam na aba Carreira.";
  return G;
}
/** pode assumir o clube: um dos convites depois da demissão, ou um convite no fim da temporada */
export const podeAssumir = (G: Jogo, s: Sigla) => (G.dem?.ofs || []).includes(s) || ((G.conv || []).includes(s) && G.fase === "fim");
/** assume outro clube (demitido ou convidado); devolve false se o convite não vale */
export function assumirClube(G: Jogo, s: Sigla): boolean {
  if (!podeAssumir(G, s)) return false;
  G.aviso = trocarClube(G, s);
  return true;
}

// ---------- mercado ----------

/** tira uma negociação da lista */
export function removerNegociacao(G: Jogo, k: number) { G.neg = (G.neg || []).filter(x => x.k !== k); }
/** devolve ao clube dele um jogador que você pegou emprestado */
export function devolverEmprestado(G: Jogo, id: Id): Recado | null {
  const p = G.P[id];
  if (p?.ep && p.c === G.clube) { const de = p.ep; devolver(G, p); return {msg: `${p.n} voltou ${noC(de)}.`}; }
  return null;
}
/** traz de volta um jogador seu que está emprestado (só com a janela aberta) */
export function trazerDeVolta(G: Jogo, id: Id): Recado | null {
  const p = G.P[id];
  if (p?.ep === G.clube && janelaAberta(G)) { const de = p.c; devolver(G, p); return {msg: `${p.n} voltou ${doC(de)} e está de novo no seu elenco.`}; }
  return null;
}

// ---------- fim dos jogos do dia ----------
// Saíram de apitoFinal (apps/web/src/ui/vivo.js). Entre os dois, a interface web registra o fim da narração do seu jogo.

/** o resto dos jogos do dia de uma vez, sem o jogo ao vivo (as trocas obrigatórias do seu time são automáticas) */
export function simularAteOFim(G: Jogo) { if (G.partida) rodarAte(G, 90, false); }

/** apito final: o seu jogo da Copa empatado no agregado (ou na final) vai para os pênaltis, se ainda não foi; devolve a sua
 * partida (null se o seu time não jogou) */
export function decidirPenaltis(G: Jogo): Partida | null {
  const P = minhaPartida(G) ?? null;
  if (G.partida!.tipo === "copa" && P && empateCopa(P) && !P.pen) P.pen = penaltis(G, P);
  return P;
}

/** fecha os jogos do dia (rodada, fase da Copa ou perna do playoff) e acerta a sua escalação para o próximo jogo */
export function fecharJogos(G: Jogo) {
  const tipo = G.partida!.tipo;
  if (tipo === "liga") concluirRodada(G); else if (tipo === "copa") concluirCopa(G, true); else concluirPerna(G, !envolvidoPlayoff(G));
  if (G.completou) G.aviso = `Faltavam jogadores disponíveis na sua escalação; completei com ${G.completou}.`;
  completarEscalacao(G);
}
