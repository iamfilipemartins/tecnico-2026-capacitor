// Prévia do próximo jogo: o placar do estádio com as estratégias dos dois times e, embaixo, a barra das chances do seu
// time (vitória, empate, derrota). Versão web: previa() em render.js e .prob em 03-partida.css
import {StyleSheet, View} from "react-native";
import {nomeC} from "@jogo/motor/texto";
import type {ProximoJogo} from "@jogo/motor/engine/temporada";
import type {Jogo} from "@jogo/motor/tipos";
import {Placar, T} from "../../componentes";
import {useCores} from "../../tema";
import {previaJogo} from "./logica";

export function Previa({G, px}: {G: Jogo; px: ProximoJogo}) {
  const c = useCores(), {est, q} = previaJogo(G, px);
  const parte = (v: number, cor: string) => <View style={{width: `${v}%` as const, backgroundColor: cor}} />;
  return (
    <Placar testID="esc-previa" h={px.h} a={px.a} rot={px.rot + (px.cl ? ` · ${px.cl}` : "")} est={est}>
      <View style={estilos.prob}>
        <View style={[estilos.bar, {backgroundColor: c.line}]} accessible accessibilityRole="image"
          accessibilityLabel={`Chances do ${nomeC(G.clube)}: vitória ${q[0]}%, empate ${q[1]}%, derrota ${q[2]}%`}>
          {parte(q[0], c.win)}{parte(q[1], c.draw)}{parte(q[2], c.loss)}
        </View>
        <View style={estilos.lg} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
          <T v="peq" tam={14} num>Vitória {q[0]}%</T>
          <T v="peq" tam={14} num>Empate {q[1]}%</T>
          <T v="peq" tam={14} num>Derrota {q[2]}%</T>
        </View>
      </View>
    </Placar>
  );
}
const estilos = StyleSheet.create({
  prob: {paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14},
  bar: {flexDirection: "row", height: 16, borderRadius: 8, overflow: "hidden"},
  lg: {flexDirection: "row", justifyContent: "space-between", gap: 8, marginTop: 6}
});
