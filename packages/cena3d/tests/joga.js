// Joga partidas inteiras no campinho, como a tela faz (o relógio, as deixas, os lances e as festas), para os testes que medem o jogo.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";

/** jogos: quantas partidas; ouve.deixa(x, inicio, rot): vem aí um lance; ouve.quadro(x, corte): a cada quadro. x: o campo, o jogo, o ritmo e a partida do motor.
 *  Quem chama troca REPLAY_GOL por true (vi.mock), que a base fictícia deixa desligado */
export async function joga(jogos, ouve, semente = +(process.env.SEMENTE ?? 7)) {
  const A = await import("@jogo/motor/aovivo"), R = A.ritmoDoCampo({}), C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  aSorte(semente); const G = C.novaCarreira(BASE, "TEM", false), vv = Object.assign(A.novoAoVivo(), {chances: true, deixas: true, encena: () => true}); setG(G); G.rep = C.REPLAY_CHANCES;
  for (let n = 0; n < jogos;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
    n++; A.iniciarAoVivo(vv); const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, numero: () => 9})), {jogo} = campo, x = {campo, jogo, R, G, P, vv}; vv.onde = () => new Map([...jogo.gente.values()].map(g => [g.id, [g.x, g.z]]));
    let t = 0, prox = 0, era = null, vista = "", foi = null, levou = null;
    while (G.partida && (G.partida.min < 90 || A.festa(vv, t))) {
      let cortou = false; t += 1000 / 60; if (t >= prox) { prox = t + A.msPorMinuto(G); A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (!G.partida) break; }
      if (A.cenaNaTela(vv, t)) A.pularFesta(vv, t); const d = A.deixa(vv, t), c = vv.gol?.campo, na = (d && c) || A.encenando(vv, t) || null, m = G.partida.min, T = A.partidaNaTela(G, vv, t), acabou = !na && foi ? foi : null, chave = `${m}|${T.ev.length}`; foi = na ? {chance: !!vv.gol.chance} : null;
      if (era == null || (!na && (acabou || chave !== vista))) for (const {q, corte} of quadrosDaCena(G, T, m, era, !!acabou && !acabou.chance, !!acabou && acabou.chance)) { campo.jogada(q, corte || era == null); cortou ||= corte; era = q.lance; } vista = chave;
      if (d && c && levou !== d) { levou = d; campo.levaAte(d.inicio, d.dur / 1000 * R, c.rot, c.escreve); ouve.deixa?.(x, d.inicio, c.rot); }
      campo.passo(R / 60); const l = campo.lance; if (na && l?.s != null && l.rot !== c.rot) A.mudaJogada(G, vv, l.rot); if (na && l && !l.acabou) A.acertarLance(vv, c, l.s == null ? null : l.s * 1000 / R, t); ouve.quadro?.(x, cortou);
    }
    campo.livrar(); vv.gol = null;  // (o gol do último minuto não passa para a partida seguinte)
  }
}
