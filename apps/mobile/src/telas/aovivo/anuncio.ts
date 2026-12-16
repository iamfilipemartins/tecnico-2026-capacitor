// Avisos para o leitor de tela no jogo ao vivo: o gol do seu jogo, na hora, com o placar; e, no iPhone, o card novo do
// narrador (no Android ele é uma região viva, accessibilityLiveRegion). Na web não há o que fazer (o card é aria-live).
import {AccessibilityInfo, Platform} from "react-native";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {nomeC} from "@jogo/motor/texto";
import type {Jogo, Lado} from "@jogo/motor/tipos";

/** fala o texto sem cortar o que o leitor de tela está lendo (no iPhone entra na fila) */
export function anunciar(texto: string) {
  if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(texto, {queue: true});
  else if (Platform.OS === "android") AccessibilityInfo.announceForAccessibility(texto);
}
/** gol do seu jogo: quem marcou e o placar */
export function anunciarGol(G: Jogo, l: Lado) {
  const P = minhaPartida(G); if (!P) return;
  anunciar(`Gol do ${nomeC(P[l])}! ${nomeC(P.h)} ${P.gh}, ${nomeC(P.a)} ${P.ga}`);
}
