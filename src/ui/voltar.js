// Botão voltar (Android): fecha a ficha do jogador ou o painel de trocas, pausa o jogo ao vivo e volta para a aba
// principal. Devolve false quando não há nada a fazer (o app vai para segundo plano).
import {G, S} from "../estado.js";
import {desenharFicha, fv} from "./ficha.js";
import {atualizarVivo, pausar, vv} from "./vivo.js";
import {abaPadrao, abasVisiveis, render} from "./render.js";

export function voltar() {
  if (fv.id != null) { fv.id = null; fv.cmp = null; desenharFicha(); return true; }
  if (!G) return false;
  if (G.partida) {
    if (vv.painel && vv.pausa !== "lesao") { vv.painel = false; atualizarVivo(); return true; }
    if (!vv.pausa) { pausar("manual"); atualizarVivo(); return true; }
    return false;
  }
  const padrao = abaPadrao();
  if (S.aba !== padrao && abasVisiveis().includes(padrao)) { S.aba = padrao; render(); scrollTo(0, 0); return true; }
  return false;
}
