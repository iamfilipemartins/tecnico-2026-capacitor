// Rolagem da tela do jogo: as telas pedem para levar um elemento ao meio da tela (o próximo jogo no Calendário, o
// jogador aberto no Mercado) ou voltar ao topo, sem conhecer a ScrollView.
// Uso: const r = useRef<ViewInstance>(null); <View ref={r} collapsable={false}>; useRolagem().rolarAte(r)
import {createContext, useContext, type RefObject} from "react";
import type {ViewInstance} from "react-native";

export interface Rolagem {
  /** leva o elemento para o meio da área visível */
  rolarAte(ref: RefObject<ViewInstance | null>, onde?: "meio" | "topo"): void;
  topo(): void;
}
export const RolagemCtx = createContext<Rolagem>({rolarAte() {}, topo() {}});
export const useRolagem = () => useContext(RolagemCtx);
