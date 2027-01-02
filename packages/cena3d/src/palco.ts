// O lance no próprio campinho, de quadro em quadro, igual na versão web e no app: põe o gol ou a chance do motor em andamento na cena
// (campo.ts), diz ao relógio em que ponto ele está, toca os sons dele, mostra depois o replay curto do gol e diz o que vai por cima do
// campo: o grito, o rodapé do replay e a transição (a vinheta) nas cores do time. Quem chama desenha isso e redesenha a tela quando a
// etapa muda.
import {acertarLance, cenaNaTela, deixa, emSuspense, festa, instanteDoReplay, mudaJogada, pularEtapa, vinheta, type AoVivo, type CenaNaTela} from "@jogo/motor/aovivo";
import {coresDaCena, type BolaParada} from "@jogo/motor/replay";
import {rotulosDaCena} from "@jogo/motor/rotulos";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import type {Campo3D} from "./campo.ts";
import {daCena, doCampo, fundo, fundoDaCena, trilhaDaCena, type Toca} from "./trilha.ts";

/** o que o palco pede à tela */
export interface Vista {
  toca(l: Toca[]): void;
  /** a torcida ao fundo (0 a 1) */
  fundo(vol: number): void;
  /** a bola parada que vem aí, antes do lance */
  avisa(p: BolaParada): void;
  /** a bola entrou; visto: na tela, e não porque alguém pulou o lance */
  gol(visto: boolean): void;
  /** o lance começou, se resolveu ou acabou: a tela se redesenha */
  mudou(): void;
}
/** o que vai por cima do campinho, agora: o grito do lance que se resolveu (gol: a bola entrou); no replay, de que gol ele é e a medida do chute (distância e
 *  velocidade); e a transição:
 *  onde está a faixa (x, em larguras da tela: 0, no meio, cobrindo tudo) e as cores dela */
export interface PorCima {grito: {txt: string; gol: boolean} | null; rodape: string | null; medida: string | null; vinheta: {x: number; cores: [string, string]} | null}
export interface Palco {
  /** anda dt segundos de tela, se há um lance no campinho (ou o replay dele); false: não há, e quem anda é o jogo */
  quadro(dt: number, agora: number): boolean;
  porCima(agora: number): PorCima;
  /** um toque: o lance vai para a etapa seguinte. false: não há nenhum */
  pula(agora: number): boolean;
}
/** o lance (ou a deixa dele, ou o replay) que ocupa o campinho agora: até ele acabar, os quadros do minuto esperam */
export const lanceNoCampinho = (vv: AoVivo, agora: number): boolean => !!festa(vv, agora)?.campo;

// por quanto tempo o grito fica na tela (s); o quanto o campinho pode se atrasar em relação ao relógio (s): mais do que isso, um corte; e o volume
// dos toques no replay
const GRITO = 1.7, ATRASO = 0.3, DE_LONGE = 0.5;
/** a faixa da transição anda depressa nas pontas e devagar quando cobre a tela: k de 0 a 1 (vinheta, no motor) vira o lugar dela */
export const lugarDaFaixa = (k: number): number => { const u = k * 2 - 1; return u * Math.abs(u) ** 0.7 * 1.5; };

export function criarPalco(G: Jogo, P: Partida, campo: Campo3D, vv: AoVivo, vista: Vista): Palco {
  let atual: CenaNaTela | null = null, trilha: ReturnType<typeof trilhaDaCena> | null = null, replay: ReturnType<typeof trilhaDaCena> | null = null, rotulos: ReturnType<typeof rotulosDaCena> = null, comecou = false, resolveu = false, avisou = false, n = 0;
  const cores = {h: coresDaCena(P, "h").at, a: coresDaCena(P, "a").at}, seg = (c: CenaNaTela) => c.rot.dur / 1000, ehGol = (c: CenaNaTela) => !c.rot.fim || c.rot.fim === "gol";
  const abre = (c: CenaNaTela | null, agora: number) => {
    const d = c && deixa(vv, agora); if (d) campo.levaAte(d.inicio, Math.max(0.2, (d.dur - (agora - d.t0)) / 1000 * c.rot.dur / c.dur), c.rot, c.escreve);
    atual = c; trilha = replay = rotulos = null; comecou = resolveu = avisou = false;
  };
  const resolve = (visto: boolean) => { if (resolveu) return; resolveu = true; if (ehGol(atual!)) vista.gol(visto); };
  return {
    quadro(dt, agora) {
      const g = festa(vv, agora), c = g?.campo ?? null;
      if (c !== atual) { const era = atual; abre(c, agora); if (era) { vista.mudou(); return true; } } if (!c || !atual) return false;
      let S = seg(c), tGol = c.rot.tGol * S; const R = c.rot.dur / c.dur, r = cenaNaTela(vv, agora);
      if (r?.trecho) {
        // o mesmo gol, de novo: a bola se ouve mais longe, e a torcida não explode outra vez
        if (!campo.lance) campo.encena(c.rot, S); comecou = true; resolve(false); const s = instanteDoReplay(r, agora); campo.repete(s); campo.ouvir();
        replay ??= trilhaDaCena(P, c.rot, l => vista.toca(l.filter(x => x.som !== "gol").map(x => ({...x, vol: x.vol * DE_LONGE}))), r.trecho.de); replay.ate(s / S); vista.fundo(fundo(P, 0.5)); return true;
      }
      // o relógio passou à frente (a tela ficou escondida, ou quem começaria a jogada não chegou): um corte até onde ele está
      const l0 = campo.lance, s0 = (agora - c.t0) * R / 1000; if (!deixa(vv, agora) && (!l0 || (l0.s == null ? s0 > ATRASO : s0 >= tGol && l0.s < tGol - ATRASO && !emSuspense(vv, agora)))) campo.encena(c.rot, Math.min(S, Math.max(0, s0)));
      campo.passo(dt * R); const l = campo.lance, d = campo.deixa; if (l && l.s != null && l.rot !== c.rot) { mudaJogada(G, vv, l.rot); S = seg(c); tGol = c.rot.tGol * S; rotulos = null; } const ouviu = campo.ouvir(); if (l && !l.acabou) acertarLance(vv, c, l.s == null ? null : l.s * 1000 / R, agora);
      if (l?.s == null) { if (ouviu.length) vista.toca(ouviu.map(b => doCampo(P, b, n++))); if (d?.aviso && !avisou) { avisou = true; vista.avisa(d.aviso); } return true; }
      trilha ??= trilhaDaCena(P, c.rot, vista.toca, l.s / S - 0.02); trilha.ate(l.s / S); if (l.acabou) { if (ouviu.length) vista.toca(ouviu.map(b => doCampo(P, b, n++))); } vista.fundo(l.acabou ? fundo(P, +campo.jogo.perigo) : fundoDaCena(P, c.rot, l.s / S));
      const era = comecou, resolvido = resolveu; comecou = true; if (l.s >= tGol) resolve(true); if (!era || resolvido !== resolveu) vista.mudou(); return true;
    },
    porCima(agora) {
      const g = festa(vv, agora), c = g?.campo, v = vinheta(vv, agora), r = cenaNaTela(vv, agora), u = c ? (agora - c.t0) / c.dur * seg(c) - c.rot.tGol * seg(c) : -1, t = c && (r?.trecho || (u >= 0 && u < GRITO)) && c === atual ? rotulos ??= rotulosDaCena(G, P, c.rot) : null;
      return {grito: t && !r?.trecho ? {txt: t.grito, gol: ehGol(c!)} : null, rodape: t && r?.trecho ? t.fim : null, medida: t && r?.trecho ? t.medida : null, vinheta: v && {x: lugarDaFaixa(v.k), cores: [cores[v.l][0], cores[v.l][1] ?? cores[v.l][0]]}};
    },
    pula(agora) {
      const c = festa(vv, agora)?.campo; if (!c) return false; if (c !== atual) abre(c, agora);
      const oQue = pularEtapa(vv, agora); if (oQue === "lance") { campo.encena(c.rot); comecou = true; vista.mudou(); return true; }
      // o gol que ninguém viu entrar ainda se ouve
      if (!resolveu) { if (trilha) trilha.pula(); else { const x = daCena(P, c.rot).find(x => x.som === "gol"); if (x) vista.toca([{som: x.som, vol: x.vol}]); } resolve(false); } trilha = trilhaDaCena(P, c.rot, () => {}, 1); vista.mudou(); return true;
    }
  };
}
